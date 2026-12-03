import { parseOffset } from "./extract.ts"
import type { Segment, Speaker } from "./types.ts"

export const SPEAKERS: Speaker[] = ["Crew", "Patient", "Bystander", "Dispatch", "Other"]

const SPEAKER_WORDS: Record<string, Speaker> = {
  crew: "Crew",
  emt: "Crew",
  medic: "Crew",
  me: "Crew",
  partner: "Crew",
  patient: "Patient",
  pt: "Patient",
  bystander: "Bystander",
  friend: "Bystander",
  family: "Bystander",
  dispatch: "Dispatch",
  radio: "Dispatch",
  other: "Other",
}

// Reads a typed or pasted transcript. Each line can start with a time and a speaker:
//   [00:12] Crew: Heart rate 110
//   1:05 Patient: I feel dizzy
//   Patient: my chest hurts
// Lines without a time are placed 5 seconds after the one before.
export function parseTranscript(text: string): Segment[] {
  const out: Segment[] = []
  let last = -5
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    let line = raw.trim()
    if (!line) continue
    let at: number | null = null
    const t = line.match(/^\[?\s*(\+?\d{1,2}:\d{2}(?::\d{2})?|\+?\d+(?:\.\d+)?s?)\s*\]?\s*[-–:]?\s*/)
    if (t && /[:s\]]/.test(t[0])) {
      at = parseOffset(t[1].replace(/s$/, ""))
      line = line.slice(t[0].length)
    }
    let speaker: Speaker | undefined
    const sp = line.match(/^([A-Za-z]{2,12})\s*:\s+/)
    if (sp && SPEAKER_WORDS[sp[1].toLowerCase()]) {
      speaker = SPEAKER_WORDS[sp[1].toLowerCase()]
      line = line.slice(sp[0].length)
    }
    if (!line) continue
    const start = at ?? last + 5
    last = start
    out.push({ start, end: start + 5, text: line, ...(speaker ? { speaker } : {}) })
  }
  out.sort((a, b) => a.start - b.start)
  for (let i = 0; i < out.length; i++) out[i].end = i + 1 < out.length ? Math.max(out[i].start, out[i + 1].start) : out[i].start + 5
  return out
}

export function transcriptText(segments: Segment[]) {
  return segments
    .map((s) => {
      const m = Math.floor(s.start / 60)
      const sec = String(Math.floor(s.start % 60)).padStart(2, "0")
      return `[${m}:${sec}] ${s.speaker ? `${s.speaker}: ` : ""}${s.text}`
    })
    .join("\n")
}
