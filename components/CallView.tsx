"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { MODELS } from "@/lib/defaults"
import { buildTimeline, clockAt, FIELDS, findVitals, flagged, markerId, offset, parseOffset, shortClock, summarize, vitalsText } from "@/lib/extract"
import { callJson, fileSlug, timelineCsv, timelineText, vitalsCsv } from "@/lib/exports"
import { buildNarrative, gaps } from "@/lib/narrative"
import { download, loadAudio, uid } from "@/lib/persist"
import { SPEAKERS, transcriptText } from "@/lib/transcript"
import { DISPOSITIONS, type Call, type EventKind, type PatientField, type Settings, type Speaker, type TimelineEvent } from "@/lib/types"

type Props = { call: Call; settings: Settings; onChange: (c: Call) => void; onBack: () => void; onDelete: () => void; onRetranscribe: () => void }

const KIND_LABEL: Record<EventKind, string> = { milestone: "Call", vitals: "Vitals", care: "Care", patient: "Patient", quote: "Said", marker: "Marked" }
const ADDABLE: EventKind[] = ["care", "milestone", "marker", "quote"]
type Tab = "timeline" | "transcript" | "patient" | "report"
const TABS: [Tab, string][] = [
  ["timeline", "Timeline"],
  ["transcript", "Transcript"],
  ["patient", "Patient and vitals"],
  ["report", "Report"],
]

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export function CallView({ call: c, settings, onChange, onBack, onDelete, onRetranscribe }: Props) {
  const [tab, setTab] = useState<Tab>("timeline")
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const audio = useRef<HTMLAudioElement>(null)
  const h24 = settings.clock24

  const events = useMemo(() => buildTimeline(c), [c])
  const summary = useMemo(() => summarize(events, c.patient), [events, c.patient])
  const set = (patch: Partial<Call>) => onChange({ ...c, ...patch })
  const name = fileSlug(c.title)

  useEffect(() => {
    if (!c.hasAudio) return
    let url: string | null = null
    loadAudio(c.id).then((b) => {
      if (b) {
        url = URL.createObjectURL(b)
        setAudioUrl(url)
      }
    })
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [c.id, c.hasAudio])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey) return
      const n = Number(e.key)
      if (n >= 1 && n <= TABS.length) {
        e.preventDefault()
        setTab(TABS[n - 1][0])
      } else if (e.key === "Escape") onBack()
      else if (e.key === "k" && audio.current) {
        e.preventDefault()
        if (audio.current.paused) audio.current.play().catch(() => {})
        else audio.current.pause()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onBack])

  const play = (at: number) => {
    const el = audio.current
    if (!el) return
    el.currentTime = Math.max(0, at - 1)
    el.play().catch(() => {})
  }
  const now = () => audio.current?.currentTime ?? 0

  return (
    <div className="session">
      <div className="bar no-print">
        <button className="link" onClick={onBack}>← All calls <kbd>Esc</kbd></button>
      </div>

      <header className="card callhead">
        <input className="title" value={c.title} onChange={(e) => set({ title: e.target.value })} aria-label="Call title" />
        <div className="row small muted">
          <label>
            Started at{" "}
            <input
              type="time"
              step={1}
              value={clockAt(c.startedAt, 0, true)}
              onChange={(e) => {
                const [h, m, sec] = e.target.value.split(":").map(Number)
                const d = new Date(c.startedAt)
                d.setHours(h, m, sec || 0, 0)
                set({ startedAt: d.getTime() })
              }}
            />
          </label>
          <label>
            on{" "}
            <input
              type="date"
              value={new Date(c.startedAt - new Date(c.startedAt).getTimezoneOffset() * 60000).toISOString().slice(0, 10)}
              onChange={(e) => {
                const [y, mo, da] = e.target.value.split("-").map(Number)
                if (!y) return
                const d = new Date(c.startedAt)
                d.setFullYear(y, mo - 1, da)
                set({ startedAt: d.getTime() })
              }}
            />
          </label>
          <span>· {offset(c.duration).slice(1)} long</span>
          <span>· {events.length} events</span>
          {c.sample && <span className="tag">Sample</span>}
          <span className="grow" />
          <button className={`tag ${c.status === "done" ? "done" : ""} clicky`} onClick={() => set({ status: c.status === "done" ? "draft" : "done" })} title="Switch between draft and done">
            {c.status === "done" ? "Done" : "Draft"}
          </button>
        </div>
        {audioUrl && <audio ref={audio} src={audioUrl} controls className="player no-print" />}
        {c.hasAudio && !audioUrl && <p className="muted small">Loading the recording...</p>}
      </header>

      <nav className="tabs no-print" role="tablist">
        {TABS.map(([t, label], i) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
            {label} <kbd>{i + 1}</kbd>
          </button>
        ))}
      </nav>

      {tab === "timeline" && <TimelineTab c={c} events={events} h24={h24} hasAudio={!!audioUrl} play={play} now={now} set={set} />}
      {tab === "transcript" && <TranscriptTab c={c} hasAudio={c.hasAudio} model={settings.model} play={play} playable={!!audioUrl} now={now} set={set} onRetranscribe={onRetranscribe} />}
      {tab === "patient" && <PatientTab c={c} summary={summary} h24={h24} now={now} set={set} />}
      {tab === "report" && <ReportTab c={c} events={events} settings={settings} set={set} />}

      <div className="row no-print actions">
        <span className="muted small">Download:</span>
        <button className="ghost" onClick={() => download(`${name}-timeline.txt`, timelineText(c, events, h24))}>Timeline (text)</button>
        <button className="ghost" onClick={() => download(`${name}-timeline.csv`, timelineCsv(c, events, h24), "text/csv")}>Timeline (CSV)</button>
        <button className="ghost" onClick={() => download(`${name}-vitals.csv`, vitalsCsv(c, events, h24), "text/csv")} disabled={!summary.vitals.length}>Vitals (CSV)</button>
        <button className="ghost" onClick={() => download(`${name}-transcript.txt`, transcriptText(c.segments))} disabled={!c.segments.length}>Transcript</button>
        <button className="ghost" onClick={() => download(`${name}.json`, callJson(c, events), "application/json")}>Everything (JSON)</button>
        {audioUrl && <a className="ghost" href={audioUrl} download={`${name}-audio.webm`}>Audio</a>}
        <span className="grow" />
        <button
          className="ghost danger"
          onClick={() => {
            if (window.confirm("Delete this call, its transcript and its recording? This can't be undone.")) onDelete()
          }}
        >
          Delete call
        </button>
      </div>
    </div>
  )
}

type Setter = (p: Partial<Call>) => void

function TimelineTab({ c, events, h24, hasAudio, play, now, set }: { c: Call; events: TimelineEvent[]; h24: boolean; hasAudio: boolean; play: (at: number) => void; now: () => number; set: Setter }) {
  const [show, setShow] = useState<Record<EventKind, boolean>>({ milestone: true, vitals: true, care: true, patient: true, quote: true, marker: true })
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState({ at: "", label: "", detail: "" })
  const [adding, setAdding] = useState(false)
  const [add, setAdd] = useState<{ kind: EventKind; at: string; label: string; detail: string }>({ kind: "care", at: "", label: "", detail: "" })
  const [err, setErr] = useState<string | null>(null)
  const visible = events.filter((e) => show[e.kind])

  const startEdit = (e: TimelineEvent) => {
    setEditing(e.id)
    setDraft({ at: offset(e.at), label: e.label, detail: e.detail ?? "" })
    setErr(null)
  }

  const saveEdit = (e: TimelineEvent) => {
    const at = parseOffset(draft.at)
    if (at === null || !draft.label.trim()) {
      setErr("Use a time like +2:05 and give it a label.")
      return
    }
    const patch = { at, label: draft.label.trim(), detail: draft.detail.trim() || undefined }
    if (c.manual.some((m) => m.id === e.id)) set({ manual: c.manual.map((m) => (m.id === e.id ? { ...m, ...patch } : m)) })
    else set({ edits: { ...c.edits, [e.id]: patch } })
    setEditing(null)
  }

  const removeEvent = (e: TimelineEvent) => {
    if (c.manual.some((m) => m.id === e.id)) set({ manual: c.manual.filter((m) => m.id !== e.id) })
    else if (e.kind === "marker" && !e.voice && c.markers.some((m, i) => markerId(i, m.at) === e.id)) set({ markers: c.markers.filter((m, i) => markerId(i, m.at) !== e.id) })
    else set({ removed: [...c.removed, e.id] })
  }

  return (
    <section className="card">
      <div className="row no-print between">
        <div className="chips">
          {(Object.keys(KIND_LABEL) as EventKind[]).map((k) => (
            <button key={k} className={show[k] ? `chip on k-${k}` : "chip"} aria-pressed={show[k]} onClick={() => setShow({ ...show, [k]: !show[k] })}>
              {KIND_LABEL[k]} {events.filter((e) => e.kind === k).length}
            </button>
          ))}
        </div>
        <button
          className="ghost"
          onClick={() => {
            setAdding((a) => !a)
            setAdd((x) => ({ ...x, at: offset(now()) }))
          }}
          aria-expanded={adding}
        >
          Add an event
        </button>
      </div>

      {adding && (
        <form
          className="addform no-print"
          onSubmit={(e) => {
            e.preventDefault()
            const at = parseOffset(add.at)
            if (at === null || !add.label.trim()) {
              setErr("Use a time like +2:05 and give it a label.")
              return
            }
            const ev: TimelineEvent = { id: uid("ev"), at, kind: add.kind, label: add.label.trim(), detail: add.detail.trim() || undefined, manual: true }
            set({ manual: [...c.manual, ev] })
            setAdd({ kind: add.kind, at: offset(now()), label: "", detail: "" })
            setErr(null)
          }}
        >
          <select value={add.kind} onChange={(e) => setAdd({ ...add, kind: e.target.value as EventKind })} aria-label="Kind">
            {ADDABLE.map((k) => (
              <option key={k} value={k}>{KIND_LABEL[k]}</option>
            ))}
          </select>
          <input value={add.at} onChange={(e) => setAdd({ ...add, at: e.target.value })} placeholder="+2:05" aria-label="Time from start" className="at" />
          <input value={add.label} onChange={(e) => setAdd({ ...add, label: e.target.value })} placeholder={add.kind === "care" ? "What was done, like Aspirin 324 mg" : "What happened"} aria-label="Label" />
          <input value={add.detail} onChange={(e) => setAdd({ ...add, detail: e.target.value })} placeholder="Details (optional)" aria-label="Details" />
          <button className="primary" type="submit">Add</button>
        </form>
      )}
      {err && <p className="flag small">{err}</p>}
      <p className="muted small no-print">Vitals and patient info are added on the Patient and vitals tab. Hand-added and edited events are marked “edited”.</p>

      {visible.length === 0 && <p className="muted">Nothing to show.</p>}
      <ol className="timeline">
        {visible.map((e) => (
          <li key={e.id} className={`k-${e.kind}`}>
            <button className="when" onClick={() => play(e.at)} disabled={!hasAudio} title={hasAudio ? "Play from here" : undefined}>
              {clockAt(c.startedAt, e.at, h24)}
              <small>{offset(e.at)}</small>
            </button>
            {editing === e.id ? (
              <form
                className="editrow"
                onSubmit={(ev) => {
                  ev.preventDefault()
                  saveEdit(e)
                }}
              >
                <input className="at" value={draft.at} onChange={(x) => setDraft({ ...draft, at: x.target.value })} aria-label="Time from start" />
                <input value={draft.label} onChange={(x) => setDraft({ ...draft, label: x.target.value })} aria-label="Label" autoFocus />
                <input value={draft.detail} onChange={(x) => setDraft({ ...draft, detail: x.target.value })} aria-label="Details" placeholder="Details" />
                <button className="primary" type="submit">Save</button>
                <button className="ghost" type="button" onClick={() => setEditing(null)}>Cancel</button>
              </form>
            ) : (
              <div className="what">
                <span className="kind">{KIND_LABEL[e.kind]}</span> <strong>{e.kind === "quote" ? (e.speaker ? `${e.speaker}:` : "") : e.label}</strong>
                {e.kind === "vitals" && e.vitals ? ` ${vitalsText(e.vitals)}` : e.kind === "quote" ? <> <q>{e.detail}</q></> : e.detail ? `: ${e.detail}` : ""}
                {e.voice && <span className="tag mini">voice</span>}
                {e.manual && <span className="tag mini">edited</span>}
                {e.source && e.kind !== "quote" && <div className="src">“{e.source}”</div>}
              </div>
            )}
            {editing !== e.id && (
              <span className="rowacts no-print">
                {e.kind !== "vitals" && e.kind !== "patient" && (
                  <button className="link small" onClick={() => startEdit(e)}>Edit</button>
                )}
                <button className="x" aria-label="Remove from timeline" title="Remove from timeline" onClick={() => removeEvent(e)}>×</button>
              </span>
            )}
          </li>
        ))}
      </ol>
      {(c.removed.length > 0 || Object.keys(c.edits).length > 0) && (
        <div className="row no-print">
          {c.removed.length > 0 && <button className="link small" onClick={() => set({ removed: [] })}>Bring back {c.removed.length} removed</button>}
          {Object.keys(c.edits).length > 0 && <button className="link small" onClick={() => set({ edits: {} })}>Undo {Object.keys(c.edits).length} edits</button>}
        </div>
      )}
    </section>
  )
}

function TranscriptTab({ c, hasAudio, playable, model, play, now, set, onRetranscribe }: { c: Call; hasAudio: boolean; playable: boolean; model: Settings["model"]; play: (at: number) => void; now: () => number; set: Setter; onRetranscribe: () => void }) {
  const [line, setLine] = useState({ at: "", speaker: "" as Speaker | "", text: "" })
  const setSeg = (i: number, patch: Partial<Call["segments"][number]>) => set({ segments: c.segments.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const untagged = c.segments.filter((s) => !s.speaker).length

  return (
    <section className="card">
      <div className="row no-print between">
        <p className="muted small">Fix a misheard word or say who's talking, and the timeline updates. Tagging speakers keeps the patient's own words and leaves the crew's questions out.</p>
        {hasAudio && (
          <button
            className="ghost"
            onClick={() => {
              if (window.confirm(`Transcribe the recording again with the ${MODELS[model].label.toLowerCase()} model? Your typed fixes, speaker tags and edits to found events are replaced. Hand-added events and patient info stay.`)) onRetranscribe()
            }}
          >
            Transcribe again ({MODELS[model].label.toLowerCase()} model)
          </button>
        )}
      </div>
      {untagged > 0 && untagged < c.segments.length && (
        <p className="small muted no-print">
          {untagged} lines have no speaker.{" "}
          <button className="link" onClick={() => set({ segments: c.segments.map((s) => (s.speaker ? s : { ...s, speaker: "Crew" })) })}>Tag them all as crew</button>
        </p>
      )}
      {c.segments.length === 0 && <p className="muted">No transcript yet. Add lines below.</p>}
      <ol className="transcript">
        {c.segments.map((seg, i) => (
          <li key={i}>
            <button className="when" onClick={() => play(seg.start)} disabled={!playable}>{offset(seg.start)}</button>
            <select value={seg.speaker ?? ""} onChange={(e) => setSeg(i, { speaker: (e.target.value || undefined) as Speaker | undefined })} aria-label="Who's talking" className="speaker">
              <option value="">Speaker?</option>
              {SPEAKERS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <textarea value={seg.text} rows={Math.max(1, Math.ceil(seg.text.length / 80))} onChange={(e) => setSeg(i, { text: e.target.value })} aria-label={`Line at ${offset(seg.start)}`} />
            <button className="x no-print" aria-label="Delete line" title="Delete line" onClick={() => set({ segments: c.segments.filter((_, j) => j !== i) })}>×</button>
          </li>
        ))}
      </ol>
      <form
        className="addform no-print"
        onSubmit={(e) => {
          e.preventDefault()
          const at = parseOffset(line.at || offset(now()))
          if (at === null || !line.text.trim()) return
          const segs = [...c.segments, { start: at, end: at + 5, text: line.text.trim(), ...(line.speaker ? { speaker: line.speaker } : {}) }].sort((a, b) => a.start - b.start)
          set({ segments: segs, duration: Math.max(c.duration, at + 5) })
          setLine({ at: "", speaker: line.speaker, text: "" })
        }}
      >
        <input className="at" value={line.at} onChange={(e) => setLine({ ...line, at: e.target.value })} placeholder={offset(now())} aria-label="Time from start" />
        <select value={line.speaker} onChange={(e) => setLine({ ...line, speaker: e.target.value as Speaker | "" })} aria-label="Speaker">
          <option value="">Speaker?</option>
          {SPEAKERS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input value={line.text} onChange={(e) => setLine({ ...line, text: e.target.value })} placeholder="Add a line that was missed" aria-label="Text" />
        <button className="ghost" type="submit">Add line</button>
      </form>
    </section>
  )
}

function PatientTab({ c, summary, h24, now, set }: { c: Call; summary: ReturnType<typeof summarize>; h24: boolean; now: () => number; set: Setter }) {
  const [vit, setVit] = useState({ at: "", text: "" })
  const [err, setErr] = useState<string | null>(null)

  return (
    <section className="grid2">
      <div className="card">
        <h2>Patient</h2>
        <p className="muted small">What was heard shows in grey. Type to correct or fill it in, and your words win.</p>
        <div className="pfields">
          {FIELDS.map((f: PatientField) => {
            const heard = summary.heard[f]?.join(", ")
            return (
              <label key={f} className="field">
                <span>{cap(f)}</span>
                <input value={c.patient[f] ?? ""} placeholder={heard ?? "Not heard"} onChange={(e) => set({ patient: { ...c.patient, [f]: e.target.value } })} />
                {c.patient[f] && heard && c.patient[f] !== heard && <small className="muted">Heard: {heard}</small>}
              </label>
            )
          })}
        </div>
      </div>
      <div className="card">
        <h2>Vitals</h2>
        {summary.vitals.length === 0 ? (
          <p className="muted">No vitals yet.</p>
        ) : (
          <table className="vt">
            <thead>
              <tr><th>Time</th><th>HR</th><th>BP</th><th>RR</th><th>SpO2</th><th>Other</th></tr>
            </thead>
            <tbody>
              {summary.vitals.map(({ at, v }) => {
                const f = flagged(v)
                const cl = (k: string) => (f.includes(k) ? "hi" : "")
                const other = [v.bgl !== undefined && `BGL ${v.bgl}`, v.gcs !== undefined && `GCS ${v.gcs}`, v.pain !== undefined && `Pain ${v.pain}/10`, v.temp !== undefined && `Temp ${v.temp}`].filter(Boolean).join(", ")
                return (
                  <tr key={at}>
                    <td>{shortClock(c.startedAt, at, h24)}</td>
                    <td className={cl("HR")}>{v.hr ?? ""}</td>
                    <td className={cl("BP")}>{v.sbp ? `${v.sbp}/${v.dbp}` : ""}</td>
                    <td className={cl("RR")}>{v.rr ?? ""}</td>
                    <td className={cl("SpO2")}>{v.spo2 ?? ""}</td>
                    <td className={f.some((k) => ["BGL", "GCS", "Temp"].includes(k)) ? "hi" : ""}>{other}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        <p className="muted small">Numbers in orange are outside plain adult ranges, flagged only for a second look. Not clinical guidance.</p>
        <form
          className="addform no-print"
          onSubmit={(e) => {
            e.preventDefault()
            const at = parseOffset(vit.at || offset(now()))
            const v = findVitals(vit.text)
            if (at === null || !Object.keys(v).length) {
              setErr('Type them the way you\'d say them, like "HR 110, BP 130/80, sats 96".')
              return
            }
            set({ manual: [...c.manual, { id: uid("ev"), at, kind: "vitals", label: "Vitals", detail: vitalsText(v), vitals: v, manual: true }] })
            setVit({ at: "", text: "" })
            setErr(null)
          }}
        >
          <input className="at" value={vit.at} onChange={(e) => setVit({ ...vit, at: e.target.value })} placeholder={offset(now())} aria-label="Time from start" />
          <input value={vit.text} onChange={(e) => setVit({ ...vit, text: e.target.value })} placeholder="Add a set: HR 110, BP 130/80, RR 18, sats 96" aria-label="Vitals" />
          <button className="ghost" type="submit">Add set</button>
        </form>
        {err && <p className="flag small">{err}</p>}
        {summary.care.length > 0 && (
          <>
            <h3>Care and marks</h3>
            <p className="small">{summary.care.map((x) => `${x.label} ${shortClock(c.startedAt, x.at, h24)}`).join(" · ")}</p>
          </>
        )}
      </div>
    </section>
  )
}

function ReportTab({ c, events, settings, set }: { c: Call; events: TimelineEvent[]; settings: Settings; set: Setter }) {
  const [copied, setCopied] = useState(false)
  const generated = useMemo(() => buildNarrative(c, events, settings), [c, events, settings])
  const text = c.narrative ?? generated
  const r = c.report
  const field = (k: keyof typeof r, label: string, placeholder = "") => (
    <label className="field">
      <span>{label}</span>
      <input value={r[k]} placeholder={placeholder} onChange={(e) => set({ report: { ...r, [k]: e.target.value } })} />
    </label>
  )

  return (
    <section className="report">
      <div className="card no-print">
        <h2>Report details</h2>
        <div className="formgrid">
          {field("incidentNumber", "Incident number")}
          {field("unit", "Unit", settings.unit || "Medical 1")}
          {field("crew", "Crew", settings.crew)}
          {field("location", "Location")}
          <label className="field">
            <span>Disposition</span>
            <select value={r.disposition} onChange={(e) => set({ report: { ...r, disposition: e.target.value as typeof r.disposition } })}>
              {DISPOSITIONS.map((d) => (
                <option key={d} value={d}>{d || "Pick one"}</option>
              ))}
            </select>
          </label>
          {field("destination", "Destination", "If transported")}
          <div className="field">
            <span id="format-label">Format</span>
            <div className="seg" role="group" aria-labelledby="format-label">
              {(["CHART", "SOAP"] as const).map((f) => (
                <button key={f} type="button" aria-pressed={r.format === f} onClick={() => set({ report: { ...r, format: f }, narrative: undefined })}>{f}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="row between no-print">
          <h2>Narrative</h2>
          <span className={gaps(text) ? "flag small" : "ok small"}>{gaps(text) ? `${gaps(text)} gaps marked ${"[not documented]"}` : "No gaps marked"}</span>
        </div>
        <p className="muted small no-print">
          A draft built from the timeline. It only uses what was said or typed. Edit it here, then copy it into your agency's report system. Changes to the call after you edit
          won't show until you rebuild.
        </p>
        <textarea className="narrative no-print" value={text} rows={Math.min(40, text.split("\n").length + 2)} onChange={(e) => set({ narrative: e.target.value })} aria-label="Narrative" />
        <pre className="print-only">{text}</pre>
        <div className="row no-print">
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text)
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              } catch {}
            }}
          >
            {copied ? "Copied" : "Copy narrative"}
          </button>
          <button className="ghost" onClick={() => download(`${fileSlug(c.title)}-narrative.txt`, text)}>Download</button>
          <button className="ghost" onClick={() => window.print()}>Print or save as PDF</button>
          {c.narrative !== undefined && (
            <button className="ghost" onClick={() => window.confirm("Rebuild the narrative from the timeline? Your edits to the text are replaced.") && set({ narrative: undefined })}>
              Rebuild from the timeline
            </button>
          )}
          <span className="grow" />
          <button className={c.status === "done" ? "ghost" : "primary"} onClick={() => set({ status: c.status === "done" ? "draft" : "done" })}>
            {c.status === "done" ? "Move back to draft" : "Mark done"}
          </button>
        </div>
      </div>
    </section>
  )
}
