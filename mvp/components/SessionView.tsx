"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { buildTimeline, clockAt, flagged, offset, summarize, timelineText, vitalsText } from "@/mvp/lib/extract"
import { loadAudio } from "@/mvp/lib/audio-store"
import type { EventKind, PatientField, Session } from "@/mvp/lib/types"

type Props = { session: Session; onChange: (s: Session) => void; onBack: () => void; onDelete: () => void }

const KIND_LABEL: Record<EventKind, string> = {
  milestone: "Call",
  vitals: "Vitals",
  care: "Care",
  patient: "Patient",
  quote: "Said",
  marker: "Marked",
}

const FIELDS: PatientField[] = ["age", "sex", "complaint", "mental status", "allergies", "medications", "history"]

type Tab = "timeline" | "transcript"

function download(name: string, text: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function SessionView({ session: s, onChange, onBack, onDelete }: Props) {
  const [tab, setTab] = useState<Tab>("timeline")
  const [show, setShow] = useState<Record<EventKind, boolean>>({ milestone: true, vitals: true, care: true, patient: true, quote: true, marker: true })
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const audio = useRef<HTMLAudioElement>(null)

  const events = useMemo(() => buildTimeline(s), [s])
  const summary = useMemo(() => summarize(events), [events])
  const visible = events.filter((e) => show[e.kind])

  useEffect(() => {
    if (!s.hasAudio) return
    let url: string | null = null
    loadAudio(s.id).then((b) => {
      if (b) {
        url = URL.createObjectURL(b)
        setAudioUrl(url)
      }
    })
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [s.id, s.hasAudio])

  const play = (at: number) => {
    const el = audio.current
    if (!el) return
    el.currentTime = Math.max(0, at - 1)
    el.play().catch(() => {})
  }

  const set = (patch: Partial<Session>) => onChange({ ...s, ...patch })
  const name = s.title.replace(/[^\w-]+/g, "-").toLowerCase()

  return (
    <div className="session">
      <div className="bar no-print">
        <button className="link" onClick={onBack}>← All calls</button>
      </div>

      <header className="card">
        <input className="title" value={s.title} onChange={(e) => set({ title: e.target.value })} aria-label="Call title" />
        <div className="row small muted">
          <label>
            Started at{" "}
            <input
              type="time"
              step={1}
              value={clockAt(s.startedAt, 0)}
              onChange={(e) => {
                const [h, m, sec] = e.target.value.split(":").map(Number)
                const d = new Date(s.startedAt)
                d.setHours(h, m, sec || 0, 0)
                set({ startedAt: d.getTime() })
              }}
            />
          </label>
          <span>· {offset(s.duration).slice(1)} long</span>
          <span>· {events.length} events</span>
          {s.sample && <span className="tag">Sample</span>}
        </div>
        {audioUrl && <audio ref={audio} src={audioUrl} controls className="player no-print" />}
      </header>

      <section className="grid2">
        <div className="card">
          <h2>Patient</h2>
          <dl className="facts">
            {FIELDS.map((f) => (
              <div key={f}>
                <dt>{f[0].toUpperCase() + f.slice(1)}</dt>
                <dd>{summary.patient[f]?.join(", ") ?? <span className="muted">Not heard</span>}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="card">
          <h2>Vitals</h2>
          {summary.vitals.length === 0 ? (
            <p className="muted">No vitals heard.</p>
          ) : (
            <table className="vt">
              <thead>
                <tr><th>Time</th><th>HR</th><th>BP</th><th>RR</th><th>SpO2</th><th>Other</th></tr>
              </thead>
              <tbody>
                {summary.vitals.map(({ at, v }) => {
                  const f = flagged(v)
                  const c = (k: string) => (f.includes(k) ? "hi" : "")
                  const other = [v.bgl !== undefined && `BGL ${v.bgl}`, v.gcs !== undefined && `GCS ${v.gcs}`, v.pain !== undefined && `Pain ${v.pain}/10`, v.temp !== undefined && `Temp ${v.temp}`].filter(Boolean).join(", ")
                  return (
                    <tr key={at}>
                      <td>{clockAt(s.startedAt, at).slice(0, 5)}</td>
                      <td className={c("HR")}>{v.hr ?? ""}</td>
                      <td className={c("BP")}>{v.sbp ? `${v.sbp}/${v.dbp}` : ""}</td>
                      <td className={c("RR")}>{v.rr ?? ""}</td>
                      <td className={c("SpO2")}>{v.spo2 ?? ""}</td>
                      <td className={f.some((k) => ["BGL", "GCS", "Temp"].includes(k)) ? "hi" : ""}>{other}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          {summary.care.length > 0 && (
            <>
              <h3>Care</h3>
              <p className="small">{summary.care.map((c) => `${c.label} ${clockAt(s.startedAt, c.at).slice(0, 5)}`).join(" · ")}</p>
            </>
          )}
        </div>
      </section>

      <nav className="tabs no-print" role="tablist">
        <button role="tab" aria-selected={tab === "timeline"} onClick={() => setTab("timeline")}>Timeline</button>
        <button role="tab" aria-selected={tab === "transcript"} onClick={() => setTab("transcript")}>Transcript</button>
      </nav>

      {tab === "timeline" && (
        <section className="card">
          <div className="chips no-print">
            {(Object.keys(KIND_LABEL) as EventKind[]).map((k) => (
              <button key={k} className={show[k] ? `chip on k-${k}` : "chip"} aria-pressed={show[k]} onClick={() => setShow({ ...show, [k]: !show[k] })}>
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
          {visible.length === 0 && <p className="muted">Nothing to show.</p>}
          <ol className="timeline">
            {visible.map((e) => (
              <li key={e.id} className={`k-${e.kind}`}>
                <button className="when" onClick={() => play(e.at)} disabled={!audioUrl} title={audioUrl ? "Play from here" : undefined}>
                  {clockAt(s.startedAt, e.at)}
                  <small>{offset(e.at)}</small>
                </button>
                <div className="what">
                  <span className="kind">{KIND_LABEL[e.kind]}</span>{" "}
                  <strong>{e.kind === "quote" ? "" : e.label}</strong>
                  {e.kind === "vitals" && e.vitals ? ` ${vitalsText(e.vitals)}` : e.kind === "quote" ? <q>{e.detail}</q> : e.detail ? `: ${e.detail}` : ""}
                  {e.source && e.kind !== "quote" && <div className="src">“{e.source}”</div>}
                </div>
                <button
                  className="x no-print"
                  aria-label="Remove from timeline"
                  title="Remove from timeline"
                  onClick={() => (e.kind === "marker" ? set({ markers: s.markers.filter((m, i) => `marker|${i}|${m.at}` !== e.id) }) : set({ removed: [...s.removed, e.id] }))}
                >
                  ×
                </button>
              </li>
            ))}
          </ol>
          {s.removed.length > 0 && (
            <button className="link small no-print" onClick={() => set({ removed: [] })}>Bring back {s.removed.length} removed</button>
          )}
        </section>
      )}

      {tab === "transcript" && (
        <section className="card">
          <p className="muted small no-print">Fix a word the transcription got wrong and the timeline updates.</p>
          <ol className="transcript">
            {s.segments.map((seg, i) => (
              <li key={i}>
                <button className="when" onClick={() => play(seg.start)} disabled={!audioUrl}>{offset(seg.start)}</button>
                <textarea
                  value={seg.text}
                  rows={Math.max(1, Math.ceil(seg.text.length / 70))}
                  onChange={(e) => set({ segments: s.segments.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })}
                />
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="row no-print actions">
        <button
          className="ghost"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(timelineText(s, events))
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            } catch {}
          }}
        >
          {copied ? "Copied" : "Copy timeline"}
        </button>
        <button className="ghost" onClick={() => download(`${name}-timeline.txt`, timelineText(s, events))}>Download timeline</button>
        <button className="ghost" onClick={() => download(`${name}-transcript.txt`, s.segments.map((x) => `${offset(x.start)}  ${x.text}`).join("\n"))}>Download transcript</button>
        {audioUrl && <a className="ghost" href={audioUrl} download={`${name}-audio.webm`}>Download audio</a>}
        <button className="ghost" onClick={() => window.print()}>Print</button>
        <button className="ghost danger" onClick={onDelete}>Delete</button>
      </div>
    </div>
  )
}
