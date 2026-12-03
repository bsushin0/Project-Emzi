"use client"

import { useEffect, useRef, useState } from "react"
import { deleteAudio, saveAudio } from "@/mvp/lib/audio-store"
import { buildTimeline } from "@/mvp/lib/extract"
import { sampleSession } from "@/mvp/lib/sample"
import type { Session } from "@/mvp/lib/types"
import { Recorder } from "./Recorder"
import { SessionView } from "./SessionView"
import { transcribe, type Progress } from "./transcribe"

const KEY = "emzi-sessions-v1"

type View = { name: "home" } | { name: "recording" } | { name: "working"; progress: Progress } | { name: "session"; id: string }

const stamp = (t: number) => new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

export function App() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [loaded, setLoaded] = useState(false)
  const [view, setView] = useState<View>({ name: "home" })
  const [error, setError] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)

  // Transcripts and timelines stay in this browser. Nothing is sent to a server.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) setSessions(JSON.parse(raw) as Session[])
    } catch {}
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!loaded) return
    try {
      localStorage.setItem(KEY, JSON.stringify(sessions))
    } catch {}
  }, [sessions, loaded])

  const add = (s: Session) => {
    setSessions((list) => [s, ...list])
    setView({ name: "session", id: s.id })
    window.scrollTo({ top: 0 })
  }

  const process = async (blob: Blob, startedAt: number, markers: Session["markers"], title: string) => {
    setError(null)
    setView({ name: "working", progress: { stage: "decoding" } })
    const id = `call-${Date.now().toString(36)}`
    await saveAudio(id, blob)
    try {
      const { segments, duration } = await transcribe(blob, (progress) => setView({ name: "working", progress }))
      add({ id, title, startedAt, duration, segments, markers, removed: [], hasAudio: true })
    } catch (e) {
      // Keep the recording and the marks even when transcription fails, so nothing is lost.
      add({ id, title, startedAt, duration: 0, segments: [], markers, removed: [], hasAudio: true })
      setError(`Transcription didn't finish (${e instanceof Error ? e.message : "unknown error"}). The recording and your marks are saved.`)
    }
  }

  const remove = (id: string) => {
    if (!window.confirm("Delete this call, its transcript and its recording? This can't be undone.")) return
    setSessions((list) => list.filter((s) => s.id !== id))
    deleteAudio(id)
    setView({ name: "home" })
  }

  if (view.name === "recording")
    return (
      <Recorder
        onCancel={() => setView({ name: "home" })}
        onDone={({ blob, startedAt, markers }) => process(blob, startedAt, markers, `Call at ${stamp(startedAt)}`)}
      />
    )

  if (view.name === "working") {
    const p = view.progress
    return (
      <div className="card working">
        <div className="spinner" aria-hidden />
        <p>
          {p.stage === "decoding" && "Reading the recording..."}
          {p.stage === "downloading" && `Getting the speech model ready on this device (${p.percent ?? 0}%). This happens once.`}
          {p.stage === "transcribing" && "Transcribing on this device. A ten-minute call takes a minute or two."}
        </p>
        {p.stage === "downloading" && <progress max={100} value={p.percent ?? 0} />}
      </div>
    )
  }

  if (view.name === "session") {
    const s = sessions.find((x) => x.id === view.id)
    if (s)
      return (
        <>
          {error && <p className="flag card">{error}</p>}
          <SessionView session={s} onChange={(n) => setSessions((list) => list.map((x) => (x.id === n.id ? n : x)))} onBack={() => { setError(null); setView({ name: "home" }) }} onDelete={() => remove(s.id)} />
        </>
      )
  }

  return (
    <div className="home">
      <button className="primary big" onClick={() => setView({ name: "recording" })} disabled={!loaded}>
        Start recording a call
      </button>
      <div className="row">
        <button className="ghost" onClick={() => file.current?.click()}>Use a recording I already have</button>
        <button className="ghost" onClick={() => add(sampleSession(Date.now()))}>Try a sample call</button>
        <input
          ref={file}
          type="file"
          accept="audio/*,video/webm,video/mp4"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ""
            if (f) process(f, f.lastModified || Date.now(), [], f.name.replace(/\.[^.]+$/, ""))
          }}
        />
      </div>

      <h2>Your calls</h2>
      {loaded && sessions.length === 0 && <p className="muted">None yet. Calls you record stay on this device.</p>}
      <ul className="calls">
        {sessions.map((s) => {
          const n = buildTimeline(s).length
          return (
            <li key={s.id}>
              <button className="open" onClick={() => setView({ name: "session", id: s.id })}>
                <span>
                  <strong>{s.title}</strong>
                  <span className="muted"> · {stamp(s.startedAt)} · {n} events</span>
                </span>
                {s.sample && <span className="tag">Sample</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
