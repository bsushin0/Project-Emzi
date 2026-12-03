import { clockAt, offset, summarize } from "./extract.ts"
import type { Call, TimelineEvent } from "./types.ts"

const cell = (v: unknown) => {
  const s = v === undefined || v === null ? "" : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const row = (cells: unknown[]) => cells.map(cell).join(",")

export function vitalsCsv(c: Call, events: TimelineEvent[], h24 = true) {
  const s = summarize(events, c.patient)
  const lines = [row(["time", "offset", "hr", "bp", "rr", "spo2", "bgl", "gcs", "pain", "temp"])]
  for (const { at, v } of s.vitals)
    lines.push(row([clockAt(c.startedAt, at, h24), offset(at), v.hr, v.sbp !== undefined ? `${v.sbp}/${v.dbp}` : "", v.rr, v.spo2, v.bgl, v.gcs, v.pain, v.temp]))
  return lines.join("\n")
}

export function timelineCsv(c: Call, events: TimelineEvent[], h24 = true) {
  const lines = [row(["time", "offset", "kind", "label", "detail", "speaker", "added_by_hand", "source"])]
  for (const e of events) lines.push(row([clockAt(c.startedAt, e.at, h24), offset(e.at), e.kind, e.label, e.detail, e.speaker, e.manual ? "yes" : "", e.source]))
  return lines.join("\n")
}

export function timelineText(c: Call, events: TimelineEvent[], h24 = true) {
  const lines = [c.title, `Recording started ${new Date(c.startedAt).toLocaleString()}`, ""]
  for (const e of events) lines.push(`${clockAt(c.startedAt, e.at, h24)}  ${e.label}${e.detail && e.kind !== "vitals" ? `: ${e.detail}` : e.detail ? ` ${e.detail}` : ""}`)
  return lines.join("\n")
}

export const callJson = (c: Call, events: TimelineEvent[]) => JSON.stringify({ app: "emzi", version: 1, call: c, timeline: events }, null, 2)

export const fileSlug = (s: string) => s.replace(/[^\w-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "call"
