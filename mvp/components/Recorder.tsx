"use client"

import { useEffect, useRef, useState } from "react"
import { offset } from "@/mvp/lib/extract"

const QUICK_MARKS = ["Patient contact", "CPR started", "AED shock", "Medication given", "Patient moved", "Care transferred"]

type Props = {
  onDone: (r: { blob: Blob; startedAt: number; duration: number; markers: { at: number; label: string }[] }) => void
  onCancel: () => void
}

export function Recorder({ onDone, onCancel }: Props) {
  const [error, setError] = useState<string | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [markers, setMarkers] = useState<{ at: number; label: string }[]>([])
  const [custom, setCustom] = useState("")
  const rec = useRef<MediaRecorder | null>(null)
  const started = useRef(0)
  const chunks = useRef<Blob[]>([])
  const lock = useRef<{ release: () => Promise<void> } | null>(null)

  useEffect(() => {
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setInterval> | undefined
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
        const r = new MediaRecorder(stream)
        r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data)
        r.start(1000)
        rec.current = r
        started.current = Date.now()
        timer = setInterval(() => setElapsed((Date.now() - started.current) / 1000), 250)
        // Keep the screen on while recording, where the browser allows it.
        try {
          lock.current = await (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock.request("screen")
        } catch {}
      } catch {
        setError("I couldn't get the microphone. Check that this site is allowed to use it.")
      }
    })()
    return () => {
      clearInterval(timer)
      if (rec.current?.state === "recording") rec.current.stop()
      stream?.getTracks().forEach((t) => t.stop())
      lock.current?.release().catch(() => {})
    }
  }, [])

  const mark = (label: string) => setMarkers((m) => [...m, { at: (Date.now() - started.current) / 1000, label }])

  const stop = () => {
    const r = rec.current
    if (!r) return
    r.onstop = () => {
      const blob = new Blob(chunks.current, { type: r.mimeType || "audio/webm" })
      r.stream.getTracks().forEach((t) => t.stop())
      onDone({ blob, startedAt: started.current, duration: (Date.now() - started.current) / 1000, markers })
    }
    r.stop()
  }

  if (error)
    return (
      <div className="card">
        <p className="flag">{error}</p>
        <button className="ghost" onClick={onCancel}>Back</button>
      </div>
    )

  return (
    <div className="recorder">
      <div className="rec-head">
        <span className="dot-live" aria-hidden /> Recording
        <span className="elapsed">{offset(elapsed).slice(1)}</span>
      </div>
      <p className="muted small">Talk as you normally would on the call. Say vitals out loud, like "heart rate 110, BP 130 over 80."</p>

      <div className="field">
        <span>Tap to mark a moment</span>
        <div className="chips">
          {QUICK_MARKS.map((m) => (
            <button key={m} className="chip" onClick={() => mark(m)}>{m}</button>
          ))}
        </div>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            if (custom.trim()) mark(custom.trim())
            setCustom("")
          }}
        >
          <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Something else" maxLength={60} />
          <button className="ghost" type="submit">Mark</button>
        </form>
      </div>

      {markers.length > 0 && (
        <ol className="list small">
          {markers.map((m, i) => (
            <li key={i}><time>{offset(m.at)}</time> {m.label}</li>
          ))}
        </ol>
      )}

      <button className="primary big stop" onClick={stop}>Stop and build the timeline</button>
    </div>
  )
}
