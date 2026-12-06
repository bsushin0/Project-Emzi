"use client"

import type { Segment } from "@/mvp/lib/types"

export type Progress = { stage: "decoding" | "downloading" | "transcribing"; percent?: number }

// Whisper wants 16 kHz mono samples.
async function toMono16k(blob: Blob): Promise<{ audio: Float32Array; duration: number }> {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new Ctx({ sampleRate: 16000 })
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer())
    if (buf.numberOfChannels === 1) return { audio: buf.getChannelData(0), duration: buf.duration }
    const a = buf.getChannelData(0)
    const b = buf.getChannelData(1)
    const mono = new Float32Array(a.length)
    for (let i = 0; i < a.length; i++) mono[i] = (a[i] + b[i]) / 2
    return { audio: mono, duration: buf.duration }
  } finally {
    ctx.close().catch(() => {})
  }
}

let worker: Worker | null = null

export async function transcribe(blob: Blob, onProgress: (p: Progress) => void): Promise<{ segments: Segment[]; duration: number }> {
  onProgress({ stage: "decoding" })
  const { audio, duration } = await toMono16k(blob)
  worker ??= new Worker(new URL("./transcribe.worker.ts", import.meta.url), { type: "module" })
  const w = worker

  // Several model files download at once. Track each and show the overall share.
  const files = new Map<string, number>()

  return new Promise((resolve, reject) => {
    w.onmessage = (e) => {
      const m = e.data
      if (m.type === "download") {
        files.set(m.file ?? "model", m.progress)
        const all = [...files.values()]
        onProgress({ stage: "downloading", percent: Math.round(all.reduce((a, b) => a + b, 0) / all.length) })
      } else if (m.type === "transcribing") {
        onProgress({ stage: "transcribing" })
      } else if (m.type === "done") {
        const segments: Segment[] = (m.chunks as { timestamp: [number, number | null]; text: string }[])
          .map((c) => ({ start: c.timestamp[0] ?? 0, end: c.timestamp[1] ?? duration, text: c.text.trim() }))
          .filter((s) => s.text)
        resolve({ segments, duration })
      } else if (m.type === "error") {
        reject(new Error(m.message))
      }
    }
    // Copy so the buffer can be handed to the worker without touching the decoded audio.
    const copy = new Float32Array(audio)
    w.postMessage({ audio: copy }, [copy.buffer])
  })
}
