"use client"

import { useEffect, useRef, useState } from "react"
import { DEFAULT_QUICK_MARKS, MODELS, upgradeCall } from "@/lib/defaults"
import { blobToDataUrl, bytes, clearAudio, download, loadAudio, saveAudio, storageUse, uid } from "@/lib/persist"
import type { Call, ModelId, Settings } from "@/lib/types"

type Props = { settings: Settings; calls: Call[]; onSettings: (s: Settings) => void; onImport: (c: Call[]) => void; onDeleteAll: () => void }

type Backup = { app: "emzi"; version: 1; exportedAt: string; calls: Call[]; audio?: Record<string, string> }

export function SettingsView({ settings: s, calls, onSettings, onImport, onDeleteAll }: Props) {
  const [use, setUse] = useState<{ used: number; quota: number } | null>(null)
  const [withAudio, setWithAudio] = useState(false)
  const [mark, setMark] = useState("")
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const set = (patch: Partial<Settings>) => onSettings({ ...s, ...patch })

  useEffect(() => {
    storageUse().then(setUse)
  }, [calls])

  const backup = async () => {
    setBusy(true)
    const b: Backup = { app: "emzi", version: 1, exportedAt: new Date().toISOString(), calls }
    if (withAudio) {
      b.audio = {}
      for (const c of calls)
        if (c.hasAudio) {
          const blob = await loadAudio(c.id)
          if (blob) b.audio[c.id] = await blobToDataUrl(blob)
        }
    }
    download(`emzi-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(b), "application/json")
    setBusy(false)
  }

  const restore = async (f: File) => {
    setMsg(null)
    setBusy(true)
    try {
      const b = JSON.parse(await f.text()) as Backup
      if (b.app !== "emzi" || !Array.isArray(b.calls)) throw new Error("not an Emzi backup")
      const have = new Set(calls.map((c) => c.id))
      const out: Call[] = []
      for (const raw of b.calls) {
        const c = upgradeCall(raw)
        // A call that's already here comes in as a copy, so a restore never overwrites anything.
        const id = have.has(c.id) ? uid("call") : c.id
        let hasAudio = false
        const data = b.audio?.[c.id]
        if (data) hasAudio = await saveAudio(id, await (await fetch(data)).blob())
        out.push({ ...c, id, hasAudio, title: id === c.id ? c.title : `${c.title} (restored)` })
      }
      onImport(out)
      setMsg(`Restored ${out.length} call${out.length === 1 ? "" : "s"}.`)
    } catch (e) {
      setMsg(`That file didn't load (${e instanceof Error ? e.message : "unknown error"}).`)
    }
    setBusy(false)
  }

  return (
    <div className="settings">
      <div className="grid2">
        <section className="card">
          <h2>Your defaults</h2>
          <p className="muted small">These fill in new reports. You can still change them on each call.</p>
          <label className="field">
            <span>Agency or team</span>
            <input value={s.agency} onChange={(e) => set({ agency: e.target.value })} placeholder="Event medical" />
          </label>
          <label className="field">
            <span>Unit</span>
            <input value={s.unit} onChange={(e) => set({ unit: e.target.value })} placeholder="Medical 1" />
          </label>
          <label className="field">
            <span>Crew</span>
            <input value={s.crew} onChange={(e) => set({ crew: e.target.value })} placeholder="Names or IDs" />
          </label>
          <label className="check">
            <input type="checkbox" checked={s.clock24} onChange={(e) => set({ clock24: e.target.checked })} /> Show times on a 24-hour clock
          </label>
        </section>

        <section className="card">
          <h2>Speech model</h2>
          <p className="muted small">Runs on this computer. Each model downloads once, then works offline. Bigger models hear better and take longer.</p>
          <div className="models">
            {(Object.keys(MODELS) as ModelId[]).map((m) => (
              <label key={m} className={`model ${s.model === m ? "on" : ""}`}>
                <input type="radio" name="model" checked={s.model === m} onChange={() => set({ model: m })} />
                <strong>{MODELS[m].label}</strong>
                <span className="muted small">Whisper {m}, {MODELS[m].size}</span>
              </label>
            ))}
          </div>
        </section>
      </div>

      <section className="card">
        <h2>Quick marks</h2>
        <p className="muted small">The buttons on the recording screen. The first nine get number keys.</p>
        <ol className="marklist">
          {s.quickMarks.map((m, i) => (
            <li key={`${m}-${i}`}>
              <span className="grow">{m}</span>
              <button className="link small" disabled={i === 0} onClick={() => set({ quickMarks: s.quickMarks.map((x, j) => (j === i - 1 ? m : j === i ? s.quickMarks[i - 1] : x)) })} aria-label={`Move ${m} up`}>
                Up
              </button>
              <button className="x" aria-label={`Remove ${m}`} onClick={() => set({ quickMarks: s.quickMarks.filter((_, j) => j !== i) })}>×</button>
            </li>
          ))}
        </ol>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            const m = mark.trim()
            if (m && !s.quickMarks.includes(m)) set({ quickMarks: [...s.quickMarks, m] })
            setMark("")
          }}
        >
          <input value={mark} onChange={(e) => setMark(e.target.value)} placeholder="Add a mark, like Narcan given" maxLength={40} />
          <button className="ghost" type="submit">Add</button>
          <button className="link small" type="button" onClick={() => set({ quickMarks: DEFAULT_QUICK_MARKS })}>Reset to the defaults</button>
        </form>
      </section>

      <section className="card">
        <h2>Data on this computer</h2>
        <p className="muted small">
          {calls.length} call{calls.length === 1 ? "" : "s"} saved in this browser
          {use ? `, using ${bytes(use.used)} of the ${bytes(use.quota)} the browser allows this site` : ""}. Nothing is sent to a server. Clearing your browser data deletes it, so back
          up anything you need to keep.
        </p>
        <div className="row wrap">
          <label className="check">
            <input type="checkbox" checked={withAudio} onChange={(e) => setWithAudio(e.target.checked)} /> Include recordings (much bigger file)
          </label>
          <button className="ghost" onClick={backup} disabled={busy || !calls.length}>Back up all calls</button>
          <button className="ghost" onClick={() => file.current?.click()} disabled={busy}>Restore from a backup</button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ""
              if (f) restore(f)
            }}
          />
          <button
            className="ghost danger"
            disabled={!calls.length}
            onClick={() => {
              if (window.confirm(`Delete all ${calls.length} calls and recordings from this browser? This can't be undone.`)) {
                onDeleteAll()
                clearAudio()
              }
            }}
          >
            Delete everything
          </button>
        </div>
        {msg && <p className="notice">{msg}</p>}
      </section>

      <section className="card">
        <h2>Keyboard</h2>
        <table className="keys">
          <tbody>
            <tr><td><kbd>R</kbd></td><td>Start recording (from your calls)</td></tr>
            <tr><td><kbd>/</kbd></td><td>Search your calls</td></tr>
            <tr><td><kbd>1</kbd> to <kbd>9</kbd></td><td>While recording, drop a quick mark</td></tr>
            <tr><td><kbd>M</kbd> / <kbd>P</kbd></td><td>While recording, type a mark / pause</td></tr>
            <tr><td><kbd>1</kbd> to <kbd>4</kbd></td><td>On a call, switch tabs</td></tr>
            <tr><td><kbd>K</kbd></td><td>On a call, play or pause the recording</td></tr>
            <tr><td><kbd>Esc</kbd></td><td>Back to your calls</td></tr>
          </tbody>
        </table>
      </section>
    </div>
  )
}
