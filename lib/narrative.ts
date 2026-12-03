import { flagged, shortClock, summarize, vitalsText, type Summary } from "./extract.ts"
import type { Call, Settings, TimelineEvent } from "./types.ts"

// Writes a draft narrative from what's on the timeline. Anything nobody said or typed reads
// "[not documented]" so it's obvious what still needs filling in. It never makes up a finding.

export const MISSING = "[not documented]"

const or = (v: string | undefined) => (v && v.trim() ? v.trim() : MISSING)

function firstAt(s: Summary, label: string) {
  return s.milestones.find((m) => m.label === label)?.at
}

function header(c: Call, s: Summary, settings: Pick<Settings, "agency" | "clock24">) {
  const t = (at: number | undefined) => (at === undefined ? MISSING : shortClock(c.startedAt, at, settings.clock24))
  const date = new Date(c.startedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
  const r = c.report
  return [
    `${settings.agency ? `${settings.agency} · ` : ""}Patient care narrative (draft)`,
    `Date: ${date}    Incident #: ${or(r.incidentNumber)}    Unit: ${or(r.unit)}`,
    `Crew: ${or(r.crew)}`,
    `Location: ${or(r.location)}`,
    `Times: dispatched ${t(firstAt(s, "Dispatched"))}, on scene ${t(firstAt(s, "On scene"))}, patient contact ${t(firstAt(s, "Patient contact") ?? c.markers.find((m) => /patient contact/i.test(m.label))?.at)}, clear ${t(firstAt(s, "Clear"))}`,
  ]
}

function vitalsLines(c: Call, s: Summary, h24: boolean) {
  if (!s.vitals.length) return [`Vitals: ${MISSING}`]
  return s.vitals.map(({ at, v }, i) => {
    const f = flagged(v)
    return `Vitals set ${i + 1} at ${shortClock(c.startedAt, at, h24)}: ${vitalsText(v)}${f.length ? ` (outside usual range: ${f.join(", ")})` : ""}`
  })
}

function careLines(c: Call, s: Summary, h24: boolean) {
  if (!s.care.length) return [`Treatment: ${MISSING}`]
  return s.care.map((x) => `${shortClock(c.startedAt, x.at, h24)} ${x.label}`)
}

function quoteLines(c: Call, s: Summary, h24: boolean, max = 6) {
  const patientFirst = [...s.quotes].sort((a, b) => Number(b.speaker === "Patient") - Number(a.speaker === "Patient") || a.at - b.at).slice(0, max)
  return patientFirst.sort((a, b) => a.at - b.at).map((q) => `${shortClock(c.startedAt, q.at, h24)} ${q.speaker ?? "Someone"} said: "${q.text}"`)
}

function outcome(c: Call, s: Summary) {
  const r = c.report
  const lines = [`Disposition: ${or(r.disposition)}`]
  if (r.disposition === "Transported" || r.destination) lines.push(`Destination: ${or(r.destination)}`)
  if (s.milestones.some((m) => m.label === "Refusal") && r.disposition !== "Refused care (AMA)") lines.push("A refusal was discussed on the recording. Check the disposition.")
  if (s.milestones.some((m) => m.label === "Care transferred")) lines.push("Care transfer was discussed on the recording.")
  return lines
}

function ageSex(p: Summary["patient"]) {
  if (!p.age && !p.sex) return MISSING
  return [p.age ? `${p.age} year old` : "", p.sex ?? ""].filter(Boolean).join(" ")
}

export function buildNarrative(c: Call, events: TimelineEvent[], settings: Pick<Settings, "agency" | "clock24">): string {
  const s = summarize(events, c.patient)
  const p = s.patient
  const h24 = settings.clock24
  const head = header(c, s, settings)

  if (c.report.format === "SOAP") {
    return [
      ...head,
      "",
      "S (subjective)",
      `Chief complaint: ${or(p.complaint)}`,
      ...(s.quotes.length ? quoteLines(c, s, h24) : [`Patient statements: ${MISSING}`]),
      `Allergies: ${or(p.allergies)}`,
      `Medications: ${or(p.medications)}`,
      `Medical history: ${or(p.history)}`,
      "",
      "O (objective)",
      `Patient: ${ageSex(p)}`,
      `Mental status: ${or(p["mental status"])}`,
      ...vitalsLines(c, s, h24),
      "",
      "A (assessment)",
      `Field impression: ${MISSING}`,
      "",
      "P (plan)",
      ...careLines(c, s, h24),
      ...outcome(c, s),
    ].join("\n")
  }

  return [
    ...head,
    "",
    `C (chief complaint): ${ageSex(p)}, ${or(p.complaint)}.`,
    "",
    "H (history)",
    ...(s.quotes.length ? quoteLines(c, s, h24) : [`Patient statements: ${MISSING}`]),
    `Allergies: ${or(p.allergies)}. Medications: ${or(p.medications)}. Medical history: ${or(p.history)}.`,
    "",
    "A (assessment)",
    `Mental status: ${or(p["mental status"])}`,
    ...vitalsLines(c, s, h24),
    "",
    "R (treatment)",
    ...careLines(c, s, h24),
    "",
    "T (transport)",
    ...outcome(c, s),
  ].join("\n")
}

// How many "[not documented]" gaps are left, for the report screen.
export const gaps = (narrative: string) => narrative.split(MISSING).length - 1
