"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { buildTimeline, offset, summarize } from "@/lib/extract"
import type { Call } from "@/lib/types"

type Props = {
  calls: Call[]
  h24: boolean
  onRecord: () => void
  onOpen: (id: string) => void
  onAudio: (f: File) => void
  onText: (text: string, title: string) => void
  onSample: () => void
  onDelete: (ids: string[]) => void
  onStatus: (ids: string[], status: Call["status"]) => void
}

type Filter = "all" | "draft" | "done"

const PASTE_HINT = `[0:00] Dispatch: Medical one, respond to section 112
[1:35] Crew: Medical one on scene
[2:19] Patient: I'm nineteen
[3:10] Crew: Heart rate one eighteen, BP 102 over 64`

export function Library({ calls, h24, onRecord, onOpen, onAudio, onText, onSample, onDelete, onStatus }: Props) {
  const [q, setQ] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [paste, setPaste] = useState(false)
  const [text, setText] = useState("")
  const [title, setTitle] = useState("")
  const [drag, setDrag] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const search = useRef<HTMLInputElement>(null)

  // Built once per change to the list, so search can look at complaints and patient info too.
  const rows = useMemo(
    () =>
      calls.map((c) => {
        const events = buildTimeline(c)
        const s = summarize(events, c.patient)
        const haystack = [c.title, c.report.incidentNumber, c.report.location, c.report.unit, s.patient.complaint, s.patient.age, ...c.segments.map((x) => x.text)].join(" ").toLowerCase()
        return { c, n: events.length, complaint: s.patient.complaint, haystack }
      }),
    [calls],
  )

  const shown = rows.filter((r) => (filter === "all" || r.c.status === filter) && (!q.trim() || q.toLowerCase().split(/\s+/).every((w) => r.haystack.includes(w))))
  const ids = [...picked].filter((id) => calls.some((c) => c.id === id))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea, select")) return
      if (e.key === "/") {
        e.preventDefault()
        search.current?.focus()
      } else if (e.key.toLowerCase() === "r" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        onRecord()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onRecord])

  const take = (f: File | undefined) => {
    if (!f) return
    if (/^text\/|\.txt$|\.vtt$|\.srt$/i.test(f.type || f.name)) f.text().then((t) => onText(t, f.name.replace(/\.[^.]+$/, "")))
    else onAudio(f)
  }

  return (
    <div
      className={`library ${drag ? "dragging" : ""}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDrag(true)
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        take(e.dataTransfer.files?.[0])
      }}
    >
      <div className="start">
        <button className="primary big" onClick={onRecord}>
          Start recording a call <kbd>R</kbd>
        </button>
        <div className="row">
          <button className="ghost" onClick={() => file.current?.click()}>Import a recording</button>
          <button className="ghost" onClick={() => setPaste((p) => !p)} aria-expanded={paste}>Type or paste a transcript</button>
          <button className="ghost" onClick={onSample}>Try a sample call</button>
          <input
            ref={file}
            type="file"
            accept="audio/*,video/webm,video/mp4,.txt,text/plain"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ""
              take(f)
            }}
          />
        </div>
        <p className="muted small">You can also drop an audio file or a .txt transcript anywhere on this page.</p>
      </div>

      {paste && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault()
            if (!text.trim()) return
            onText(text, title.trim() || "Typed call")
            setText("")
            setTitle("")
            setPaste(false)
          }}
        >
          <h2>Type or paste a transcript</h2>
          <p className="muted small">One line per thing said. A time and a speaker at the start of a line are optional. Lines without a time are placed 5 seconds apart.</p>
          <label className="field">
            <span>Title</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Typed call" />
          </label>
          <label className="field">
            <span>Transcript</span>
            <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={PASTE_HINT} />
          </label>
          <div className="row">
            <button className="primary" type="submit" disabled={!text.trim()}>Build the timeline</button>
            <button className="ghost" type="button" onClick={() => setPaste(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="listhead">
        <h2>Your calls</h2>
        <input ref={search} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles, incident numbers, what was said (press /)" aria-label="Search calls" />
        <div className="seg" role="group" aria-label="Show">
          {(["all", "draft", "done"] as Filter[]).map((f) => (
            <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f === "all" ? `All ${calls.length}` : f === "draft" ? `Drafts ${calls.filter((c) => c.status === "draft").length}` : `Done ${calls.filter((c) => c.status === "done").length}`}
            </button>
          ))}
        </div>
      </div>

      {ids.length > 0 && (
        <div className="row bulk">
          <span>{ids.length} picked</span>
          <button className="ghost" onClick={() => onStatus(ids, "done")}>Mark done</button>
          <button className="ghost" onClick={() => onStatus(ids, "draft")}>Mark draft</button>
          <button
            className="ghost danger"
            onClick={() => {
              if (window.confirm(`Delete ${ids.length} call${ids.length > 1 ? "s" : ""} with their transcripts and recordings? This can't be undone.`)) {
                onDelete(ids)
                setPicked(new Set())
              }
            }}
          >
            Delete
          </button>
          <button className="link" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}

      {calls.length === 0 && <p className="muted">No calls yet. Calls you record stay on this device.</p>}
      {calls.length > 0 && shown.length === 0 && <p className="muted">Nothing matches that.</p>}

      <ul className="calls">
        {shown.map(({ c, n, complaint }) => (
          <li key={c.id} className="callrow">
            <input
              type="checkbox"
              aria-label={`Pick ${c.title}`}
              checked={picked.has(c.id)}
              onChange={(e) => {
                const next = new Set(picked)
                if (e.target.checked) next.add(c.id)
                else next.delete(c.id)
                setPicked(next)
              }}
            />
            <button className="open" onClick={() => onOpen(c.id)}>
              <span>
                <strong>{c.title}</strong>
                <span className="muted small">
                  {" "}
                  · {new Date(c.startedAt).toLocaleString(h24 ? "en-GB" : "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: !h24 })} · {offset(c.duration).slice(1)} · {n} events
                  {complaint ? ` · ${complaint}` : ""}
                  {c.report.incidentNumber ? ` · #${c.report.incidentNumber}` : ""}
                </span>
              </span>
              <span className="tags">
                {c.sample && <span className="tag">Sample</span>}
                {!c.hasAudio && !c.sample && <span className="tag">No audio</span>}
                <span className={`tag ${c.status === "done" ? "done" : ""}`}>{c.status === "done" ? "Done" : "Draft"}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
