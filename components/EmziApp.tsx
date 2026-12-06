"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { MODELS, newCall } from "@/lib/defaults"
import { buildTimeline } from "@/lib/extract"
import { deleteAudio, loadAudio, readCalls, readSettings, saveAudio, uid, writeCalls, writeSettings } from "@/lib/persist"
import { sampleCall } from "@/lib/sample"
import { parseTranscript } from "@/lib/transcript"
import type { Call, Settings } from "@/lib/types"
import { CallView } from "./CallView"
import { Library } from "./Library"
import { Recorder } from "./Recorder"
import { SettingsView } from "./SettingsView"
import { transcribe, type Progress } from "./transcribe"

type View = { name: "library" } | { name: "recording" } | { name: "working"; progress: Progress; title: string } | { name: "call"; id: string } | { name: "settings" }

export const stamp = (t: number) => new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

export function EmziApp() {
  const [calls, setCalls] = useState<Call[]>([])
  const [settings, setSettings] = useState<Settings | null>(null)
  const [view, setView] = useState<View>({ name: "library" })
  const [notice, setNotice] = useState<string | null>(null)
  const [saveError, setSaveError] = useState(false)
  const loaded = useRef(false)

  useEffect(() => {
    setCalls(readCalls())
    setSettings(readSettings())
    loaded.current = true
  }, [])

  useEffect(() => {
    if (!loaded.current) return
    setSaveError(!writeCalls(calls))
  }, [calls])

  useEffect(() => {
    if (settings && loaded.current) writeSettings(settings)
  }, [settings])

  const open = (id: string) => {
    setView({ name: "call", id })
    window.scrollTo({ top: 0 })
  }

  const add = useCallback((c: Call) => {
    setCalls((list) => [c, ...list])
    open(c.id)
  }, [])

  const update = useCallback((c: Call) => setCalls((list) => list.map((x) => (x.id === c.id ? { ...c, updatedAt: Date.now() } : x))), [])

  const remove = (ids: string[]) => {
    setCalls((list) => list.filter((c) => !ids.includes(c.id)))
    ids.forEach((id) => deleteAudio(id))
    setView({ name: "library" })
  }

  // Transcribes a recording. The recording and any marks are saved first, so a failure loses nothing.
  const process = async (blob: Blob, startedAt: number, markers: Call["markers"], title: string, duration = 0) => {
    if (!settings) return
    setNotice(null)
    setView({ name: "working", progress: { stage: "decoding" }, title })
    const id = uid("call")
    const stored = await saveAudio(id, blob)
    const base = newCall({ id, title, startedAt, duration, markers, hasAudio: stored, model: settings.model }, settings)
    try {
      const r = await transcribe(blob, MODELS[settings.model].id, (progress) => setView({ name: "working", progress, title }))
      add({ ...base, segments: r.segments, duration: r.duration || duration })
      if (!r.segments.length) setNotice("The transcription came back empty. The recording is saved, and you can type or paste the transcript on the Transcript tab.")
    } catch (e) {
      add(base)
      setNotice(`Transcription didn't finish (${e instanceof Error ? e.message : "unknown error"}). The recording and your marks are saved, and you can try again from the Transcript tab.`)
    }
    if (!stored) setNotice((n) => `${n ? `${n} ` : ""}This browser wouldn't store the audio, so only the transcript is kept.`)
  }

  const retranscribe = async (c: Call) => {
    if (!settings) return
    const blob = await loadAudio(c.id)
    if (!blob) {
      setNotice("The recording for this call isn't in this browser anymore.")
      return
    }
    setNotice(null)
    setView({ name: "working", progress: { stage: "decoding" }, title: c.title })
    try {
      const r = await transcribe(blob, MODELS[settings.model].id, (progress) => setView({ name: "working", progress, title: c.title }))
      // Found events are rebuilt from the new text, so edits and removals tied to the old text are dropped.
      update({ ...c, segments: r.segments, duration: r.duration || c.duration, removed: [], edits: {}, model: settings.model })
    } catch (e) {
      setNotice(`Transcription didn't finish (${e instanceof Error ? e.message : "unknown error"}). The old transcript is still there.`)
    }
    open(c.id)
  }

  const fromText = (text: string, title: string) => {
    if (!settings) return
    const segments = parseTranscript(text)
    if (!segments.length) return
    const duration = segments[segments.length - 1].end
    add(newCall({ id: uid("call"), title, startedAt: Date.now() - duration * 1000, duration, segments }, settings))
  }

  if (!settings) return <div className="card working"><div className="spinner" aria-hidden /></div>

  const current = view.name === "call" ? calls.find((c) => c.id === view.id) : undefined

  return (
    <div className="emzi">
      <nav className="appbar no-print" aria-label="Emzi">
        <button className={view.name === "library" || view.name === "call" ? "on" : ""} onClick={() => setView({ name: "library" })}>Calls</button>
        <button className={view.name === "settings" ? "on" : ""} onClick={() => setView({ name: "settings" })}>Settings</button>
        <span className="grow" />
        {saveError && <span className="flag small">This browser is full, so changes aren't saving. Back up and delete old calls in Settings.</span>}
      </nav>

      {notice && (
        <p className="notice warn no-print">
          {notice} <button className="link" onClick={() => setNotice(null)}>Dismiss</button>
        </p>
      )}

      {view.name === "recording" && (
        <Recorder
          quickMarks={settings.quickMarks}
          onCancel={() => setView({ name: "library" })}
          onDone={({ blob, startedAt, duration, markers }) => process(blob, startedAt, markers, `Call at ${stamp(startedAt)}`, duration)}
        />
      )}

      {view.name === "working" && (
        <div className="card working">
          <div className="spinner" aria-hidden />
          <strong>{view.title}</strong>
          <p>
            {view.progress.stage === "decoding" && "Reading the recording..."}
            {view.progress.stage === "downloading" && `Getting the ${MODELS[settings.model].label.toLowerCase()} speech model ready on this device (${view.progress.percent ?? 0}%). This happens once per model.`}
            {view.progress.stage === "transcribing" && "Transcribing on this device. Longer calls take longer, and the most accurate model is the slowest."}
          </p>
          {view.progress.stage === "downloading" && <progress max={100} value={view.progress.percent ?? 0} />}
        </div>
      )}

      {view.name === "library" && (
        <Library
          calls={calls}
          h24={settings.clock24}
          onRecord={() => setView({ name: "recording" })}
          onOpen={open}
          onAudio={(f) => process(f, f.lastModified || Date.now(), [], f.name.replace(/\.[^.]+$/, ""))}
          onText={fromText}
          onSample={() => add(sampleCall(Date.now()))}
          onDelete={remove}
          onStatus={(ids, status) => setCalls((list) => list.map((c) => (ids.includes(c.id) ? { ...c, status, updatedAt: Date.now() } : c)))}
        />
      )}

      {view.name === "call" && current && (
        <CallView key={current.id} call={current} settings={settings} onChange={update} onBack={() => setView({ name: "library" })} onDelete={() => remove([current.id])} onRetranscribe={() => retranscribe(current)} />
      )}
      {view.name === "call" && !current && (
        <div className="card">
          <p>That call isn't here anymore.</p>
          <button className="ghost" onClick={() => setView({ name: "library" })}>Back to calls</button>
        </div>
      )}

      {view.name === "settings" && (
        <SettingsView
          settings={settings}
          calls={calls}
          onSettings={setSettings}
          onImport={(incoming) => setCalls((list) => [...incoming, ...list])}
          onDeleteAll={() => remove(calls.map((c) => c.id))}
        />
      )}
    </div>
  )
}

export const eventCount = (c: Call) => buildTimeline(c).length
