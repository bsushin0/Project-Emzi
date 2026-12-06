/// <reference lib="webworker" />
// Speech to text with Whisper, running in the browser through transformers.js.
// The model downloads once from Hugging Face and is cached by the browser. The audio never leaves the device.
import { env, pipeline } from "@huggingface/transformers"

env.allowLocalModels = false

const MODEL = "Xenova/whisper-base.en"

type Asr = (audio: Float32Array, opts: Record<string, unknown>) => Promise<{ text: string; chunks?: { timestamp: [number, number | null]; text: string }[] }>

let asr: Promise<Asr> | null = null

function load() {
  if (!asr) {
    const gpu = "gpu" in navigator
    asr = pipeline("automatic-speech-recognition", MODEL, {
      device: gpu ? "webgpu" : "wasm",
      dtype: gpu ? "fp32" : "q8",
      progress_callback: (p: { status: string; file?: string; progress?: number }) => {
        if (p.status === "progress") postMessage({ type: "download", file: p.file, progress: p.progress ?? 0 })
      },
    }) as unknown as Promise<Asr>
    asr.catch(() => {
      asr = null
    })
  }
  return asr
}

self.onmessage = async (e: MessageEvent<{ audio: Float32Array }>) => {
  try {
    const run = await load()
    postMessage({ type: "transcribing" })
    const out = await run(e.data.audio, { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 })
    postMessage({ type: "done", chunks: out.chunks ?? [{ timestamp: [0, null], text: out.text }] })
  } catch (err) {
    postMessage({ type: "error", message: err instanceof Error ? err.message : String(err) })
  }
}
