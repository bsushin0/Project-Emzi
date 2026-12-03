"use client"

import { useEffect, useRef, useState } from "react"
import { offset } from "@/lib/extract"

type Result = { blob: Blob; startedAt: number; duration: number; markers: { at: number; label: string }[] }
type Props = { quickMarks: string[]; onDone: (r: Result) => void; onCancel: () => void }

// Records from the microphone. Pausing leaves the paused time out of the recording, so marks stay lined
// up with the audio. Keys 1 to 9 drop the quick marks, M marks something typed, P pauses.
export function Recorder({ quickMarks, onDone, onCancel }: Props) {
  const [error, setError] = useState<string | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [paused, setPaused] = useState(false)
  const [level, setLevel] = useState(0)
  const [markers, setMarkers] = useState<{ at: number; label: string }[]>([])
  const [custom, setCustom] = useState("")
  const rec = useRef<MediaRecorder | null>(null)
  const started = useRef(0)
  const pausedAt = useRef<number | null>(null)
  const pausedTotal = useRef(0)
  const chunks = useRef<Blob[]>([])
  const lock = useRef<{ release: () => Promise<void> } | null>(null)
  const customRef = useRef<HTMLInputElement>(null)

  const audioTime = () => (Date.now() - started.current - pausedTotal.current - (pausedAt.current ? Date.now() - pausedAt.current : 0)) / 1000

  useEffect(() => {
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setInterval> | undefined
    let raf = 0
    let ctx: AudioContext | null = null
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
        const r = new MediaRecorder(stream)
        r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data)
        r.start(1000)
        rec.current = r
        started.current = Date.now()
        timer = setInterval(() => setElapsed(audioTime()), 250)
        // A small input meter, so you can tell the mic is picking you up.
        ctx = new AudioContext()
        const an = ctx.createAnalyser()
        an.fftSize = 512
        ctx.createMediaStreamSource(stream).connect(an)
        const data = new Uint8Array(an.fftSize)
        const tick = () => {
          an.getByteTimeDomainData(data)
          let peak = 0
          for (const x of data) peak = Math.max(peak, Math.abs(x - 128))
          setLevel(Math.min(1, peak / 90))
          raf = requestAnimationFrame(tick)
        }
        tick()
        // Keep the screen on while recording, where the browser allows it.
        try {
          lock.current = await (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock.request("screen")
        } catch {}
      } catch {
        setError("I couldn't get the microphone. Check that this site is allowed to use it, then try again.")
      }
    })()
    return () => {
      clearInterval(timer)
      cancelAnimationFrame(raf)
      ctx?.close().catch(() => {})
      if (rec.current && rec.current.state !== "inactive") rec.current.stop()
      stream?.getTracks().forEach((t) => t.stop())
      lock.current?.release().catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const mark = (label: string) => setMarkers((m) => [...m, { at: audioTime(), label }])

  const togglePause = () => {
    const r = rec.current
    if (!r) return
    if (r.state === "recording") {
      r.pause()
      pausedAt.current = Date.now()
      setPaused(true)
    } else if (r.state === "paused") {
      r.resume()
      if (pausedAt.current) pausedTotal.current += Date.now() - pausedAt.current
      pausedAt.current = null
      setPaused(false)
    }
  }

  const stop = () => {
    const r = rec.current
    if (!r) return
    const duration = audioTime()
    r.onstop = () => {
      const blob = new Blob(chunks.current, { type: r.mimeType || "audio/webm" })
      r.stream.getTracks().forEach((t) => t.stop())
      onDone({ blob, startedAt: started.current, duration, markers })
    }
    r.stop()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea, select")) return
      const n = Number(e.key)
      if (n >= 1 && n <= 9 && quickMarks[n - 1]) {
        e.preventDefault()
        mark(quickMarks[n - 1])
      } else if (e.key.toLowerCase() === "m") {
        e.preventDefault()
        customRef.current?.focus()
      } else if (e.key.toLowerCase() === "p") {
        e.preventDefault()
        togglePause()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  if (error)
    return (
      <div className="card">
        <p className="flag">{error}</p>
        <button className="ghost" onClick={onCancel}>Back to calls</button>
      </div>
    )

  return (
    <div className="recorder">
      <div className="rec-head">
        <span className={paused ? "dot-paused" : "dot-live"} aria-hidden /> {paused ? "Paused" : "Recording"}
        <span className="meter" aria-hidden>
          <span style={{ width: `${Math.round((paused ? 0 : level) * 100)}%` }} />
        </span>
        <span className="elapsed">{offset(elapsed).slice(1)}</span>
      </div>
      <p className="muted small">
        Talk as you normally would. Say vitals out loud, like "heart rate one ten, BP one thirty over eighty." To drop a mark hands-free, say "Emzi, mark" and what
        happened.
      </p>

      <div className="field">
        <span>Tap or press a number to mark a moment</span>
        <div className="chips">
          {quickMarks.slice(0, 9).map((m, i) => (
            <button key={m} className="chip" onClick={() => mark(m)}>
              <kbd>{i + 1}</kbd> {m}
            </button>
          ))}
        </div>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            if (custom.trim()) mark(custom.trim())
            setCustom("")
            customRef.current?.blur()
          }}
        >
          <input ref={customRef} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Something else (press M)" maxLength={60} />
          <button className="ghost" type="submit">Mark</button>
        </form>
      </div>

      {markers.length > 0 && (
        <ol className="list small">
          {markers.map((m, i) => (
            <li key={i}>
              <time>{offset(m.at)}</time> {m.label}{" "}
              <button className="x" aria-label={`Remove mark ${m.label}`} onClick={() => setMarkers((all) => all.filter((_, j) => j !== i))}>×</button>
            </li>
          ))}
        </ol>
      )}

      <div className="row">
        <button className="ghost" onClick={togglePause}>{paused ? "Resume (P)" : "Pause (P)"}</button>
        <button className="primary big stop grow" onClick={stop}>Stop and build the timeline</button>
      </div>
    </div>
  )
}
