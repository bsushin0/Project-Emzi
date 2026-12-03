import type { PatientField, Segment, Session, TimelineEvent, Vitals } from "./types.ts"

// Everything here is plain pattern matching on the transcript, run in the browser.
// It only reports what was said. It never fills in a value nobody said out loud.

const N = "(\\d{1,3}(?:\\.\\d)?)"

const VITAL_PATTERNS: { key: keyof Vitals; re: RegExp; min: number; max: number }[] = [
  { key: "hr", re: new RegExp(`\\b(?:heart rate|pulse(?: rate)?|hr)\\b(?:\\s+(?:is|of|at|was))?[\\s:,]*${N}`, "i"), min: 20, max: 250 },
  { key: "rr", re: new RegExp(`\\b(?:resp(?:s|irations?|iratory rate)?|rr|breathing at)\\b(?:\\s+(?:is|of|at|are|was))?[\\s:,]*${N}`, "i"), min: 4, max: 70 },
  { key: "spo2", re: new RegExp(`\\b(?:sats?|saturation|spo2|o2 sat|pulse ox|oxygen(?: level)?)\\b(?:\\s+(?:is|of|at|are|was))?[\\s:,]*${N}`, "i"), min: 50, max: 100 },
  { key: "bgl", re: new RegExp(`\\b(?:blood sugar|sugar|glucose|bgl|blood glucose)\\b(?:\\s+(?:is|of|at|was))?[\\s:,]*${N}`, "i"), min: 10, max: 900 },
  { key: "gcs", re: new RegExp(`\\bgcs\\b(?:\\s+(?:is|of|at|was))?[\\s:,]*${N}`, "i"), min: 3, max: 15 },
  { key: "temp", re: new RegExp(`\\b(?:temp|temperature)\\b(?:\\s+(?:is|of|at|was))?[\\s:,]*${N}`, "i"), min: 85, max: 110 },
]

const BP = /\b(?:bp|blood pressure|pressure)\b(?:\s+(?:is|of|at|was))?[\s:,]*(\d{2,3})\s*(?:\/|over)\s*(\d{2,3})/i
const BARE_BP = /\b(\d{2,3})\s+over\s+(\d{2,3})\b/i
const PAIN = /\b(\d{1,2})\s*(?:out of|\/)\s*10\b/i

export function findVitals(text: string): Vitals {
  const v: Vitals = {}
  const bp = text.match(BP) ?? text.match(BARE_BP)
  if (bp) {
    const s = Number(bp[1])
    const d = Number(bp[2])
    if (s >= 50 && s <= 300 && d >= 20 && d <= 200 && s > d) {
      v.sbp = s
      v.dbp = d
    }
  }
  for (const p of VITAL_PATTERNS) {
    const m = text.match(p.re)
    if (!m) continue
    const n = Number(m[1])
    if (n >= p.min && n <= p.max) v[p.key] = n
  }
  const pain = text.match(PAIN)
  if (pain && /pain|hurt|scale/i.test(text)) {
    const n = Number(pain[1])
    if (n <= 10) v.pain = n
  }
  return v
}

export function vitalsText(v: Vitals) {
  const parts: string[] = []
  if (v.hr !== undefined) parts.push(`HR ${v.hr}`)
  if (v.sbp !== undefined) parts.push(`BP ${v.sbp}/${v.dbp}`)
  if (v.rr !== undefined) parts.push(`RR ${v.rr}`)
  if (v.spo2 !== undefined) parts.push(`SpO2 ${v.spo2}%`)
  if (v.bgl !== undefined) parts.push(`BGL ${v.bgl}`)
  if (v.gcs !== undefined) parts.push(`GCS ${v.gcs}`)
  if (v.pain !== undefined) parts.push(`pain ${v.pain}/10`)
  if (v.temp !== undefined) parts.push(`temp ${v.temp}`)
  return parts.join(", ")
}

// Plain adult ranges, only to flag a number for a second look. Not clinical guidance.
export function flagged(v: Vitals): string[] {
  const out: string[] = []
  if (v.hr !== undefined && (v.hr < 50 || v.hr > 120)) out.push("HR")
  if (v.sbp !== undefined && (v.sbp < 90 || v.sbp > 180)) out.push("BP")
  if (v.rr !== undefined && (v.rr < 10 || v.rr > 24)) out.push("RR")
  if (v.spo2 !== undefined && v.spo2 < 94) out.push("SpO2")
  if (v.bgl !== undefined && (v.bgl < 70 || v.bgl > 300)) out.push("BGL")
  if (v.gcs !== undefined && v.gcs < 15) out.push("GCS")
  if (v.temp !== undefined && (v.temp < 95 || v.temp > 103)) out.push("Temp")
  return out
}

const CARE: { label: string; re: RegExp }[] = [
  { label: "CPR", re: /\b(?:cpr|compressions)\b/i },
  { label: "AED", re: /\b(?:aed|pads? (?:on|placed)|shock (?:advised|delivered))\b/i },
  { label: "Oxygen", re: /\b(?:oxygen on|on oxygen|nasal cannula|non-?rebreather|nrb|liters? (?:by|via|on))\b/i },
  { label: "Oral glucose", re: /\b(?:oral glucose|glucose gel|tube of glucose)\b/i },
  { label: "EpiPen", re: /\b(?:epi-?pen|epinephrine|auto-?injector)\b/i },
  { label: "Inhaler", re: /\b(?:inhaler|albuterol)\b/i },
  { label: "Ice pack", re: /\b(?:ice pack|cold pack|icing|ice on)\b/i },
  { label: "Cooling", re: /\b(?:cooling|cold towels?|wet towels?|fan(?:ning)? (?:her|him|them)|into the shade|ac tent)\b/i },
  { label: "Oral fluids", re: /\b(?:water|gatorade|fluids|sips)\b/i },
  { label: "Bandage", re: /\b(?:bandage|gauze|dressing|direct pressure|band-?aid)\b/i },
  { label: "Splint", re: /\b(?:splint|sling)\b/i },
  { label: "Spinal motion restriction", re: /\b(?:c-?collar|cervical collar|backboard|spinal motion|hold c-?spine|manual stabilization)\b/i },
  { label: "Position of comfort", re: /\b(?:position of comfort|lay (?:her|him|them) down|sit (?:her|him|them) up|recovery position|legs up)\b/i },
]

const MILESTONES: { label: string; re: RegExp }[] = [
  { label: "Dispatched", re: /\b(?:respond to|responding to|en route)\b/i },
  { label: "On scene", re: /\b(?:on scene|we'?re here|arriving)\b/i },
  { label: "Patient contact", re: /\b(?:my name is \w+.{0,40}(?:emt|medic|first aid|with)|i'?m (?:an? )?(?:emt|medic|paramedic)\b|can you hear me)/i },
  { label: "Transport discussed", re: /\b(?:transport(?:ing)?|take (?:you|her|him|them) to|go(?:ing)? to the hospital|loading)\b/i },
  { label: "Care transferred", re: /\b(?:medics? (?:is|are) here|als (?:is )?(?:here|on scene)|giving report|hand(?:ing)? (?:you |her |him |them )?off|transfer(?:ring)? care)\b/i },
  { label: "Refusal", re: /\b(?:refus(?:e|es|ed|al|ing)|doesn'?t want to go|don'?t want to go|sign (?:here|this))\b/i },
  { label: "Clear", re: /\b(?:we'?re clear|back in service|clearing (?:the )?scene|available for calls)\b/i },
]

const COMPLAINTS: { label: string; re: RegExp }[] = [
  { label: "Chest pain", re: /\bchest (?:pain|hurts|pressure|tight)/i },
  { label: "Shortness of breath", re: /\b(?:short(?:ness)? of breath|can'?t breathe|trouble breathing|hard to breathe)\b/i },
  { label: "Fainting", re: /\b(?:passed out|fainted|syncop\w*|blacked out|lost consciousness)\b/i },
  { label: "Dizziness", re: /\b(?:dizzy|dizziness|lightheaded|light-headed)\b/i },
  { label: "Fall", re: /\b(?:fell|fall|tripped|slipped)\b/i },
  { label: "Head injury", re: /\b(?:hit (?:my|her|his|their) head|head strike|struck (?:her|his|their) head)\b/i },
  { label: "Heat illness", re: /\b(?:heat (?:exhaustion|stroke|illness)|overheated|too hot)\b/i },
  { label: "Allergic reaction", re: /\b(?:allergic reaction|hives|throat (?:is )?(?:closing|tight)|swelling up)\b/i },
  { label: "Seizure", re: /\b(?:seizure|seizing|convuls\w*)\b/i },
  { label: "Nausea or vomiting", re: /\b(?:nause\w*|threw up|vomit\w*|sick to (?:my|her|his) stomach)\b/i },
  { label: "Laceration", re: /\b(?:cut (?:my|her|his|their)|laceration|bleeding)\b/i },
  { label: "Intoxication", re: /\b(?:drunk|intoxicated|been drinking|how much (?:have you|did you) drink)\b/i },
  { label: "Diabetic problem", re: /\b(?:diabetic|diabetes|insulin)\b/i },
]

const WORD_NUM: Record<string, string> = { one: "1", two: "2", three: "3", four: "4" }

function patientInfo(text: string): { field: PatientField; value: string }[] {
  const out: { field: PatientField; value: string }[] = []
  const age = text.match(/\b(\d{1,3})[- ]?(?:years?[- ]old|yrs? old|y\/o|year-old)\b/i) ?? text.match(/\bage (?:is )?(\d{1,3})\b/i) ?? text.match(/\bi'?m (\d{1,2})\b(?!\s*(?:minutes|hours|feet|percent))/i)
  if (age && Number(age[1]) < 120) out.push({ field: "age", value: age[1] })

  const sex = text.match(/\b(male|female)\b/i)
  if (sex) out.push({ field: "sex", value: sex[1].toLowerCase() })

  const aox = text.match(/\b(?:alert and oriented|a and o|a ?& ?o|aox?)\s*(?:times|x)?\s*(\d|one|two|three|four)\b/i)
  if (aox) out.push({ field: "mental status", value: `A&Ox${WORD_NUM[aox[1].toLowerCase()] ?? aox[1]}` })
  else if (/\bunresponsive\b/i.test(text) && !/\bnot unresponsive\b/i.test(text)) out.push({ field: "mental status", value: "Unresponsive" })

  if (/\bno (?:known )?(?:drug )?allergies\b|\bnkda\b/i.test(text)) out.push({ field: "allergies", value: "No known allergies" })
  else {
    const al = text.match(/\ballergic to ([a-z][a-z ,]*?)(?=[.?!;]|\band\b|$)/i)
    if (al) out.push({ field: "allergies", value: al[1].trim() })
  }

  if (/\b(?:no (?:meds|medications)|doesn'?t take any|don'?t take any)\b/i.test(text)) out.push({ field: "medications", value: "None" })
  else {
    const med = text.match(/\b(?:i take|she takes|he takes|they take|takes|on) ([a-z]+(?:in|ol|ide|ine|one|pril|tan|statin|formin|zole|pam|done))\b/i)
    if (med) out.push({ field: "medications", value: med[1] })
  }

  const hx = text.match(/\bhistory of ([a-z]+(?: [a-z]+){0,2}?)(?=\s+(?:but|and|so|that)\b|[.?!,;]|$)/i)
  if (hx) out.push({ field: "history", value: hx[1].trim() })

  for (const c of COMPLAINTS) if (c.re.test(text)) out.push({ field: "complaint", value: c.label })
  return out
}

// Lines worth keeping word for word: what the patient said about how they feel, and questions asked.
const QUOTE = /\b(?:i feel|i felt|i was|i didn'?t|i haven'?t|i just|my (?:head|chest|stomach|leg|arm|ankle|back|wrist) |it hurts|what happened|do you know where you are)\b/i

const round = (n: number) => Math.round(n * 10) / 10

// "I haven't needed my inhaler" is not an inhaler given. Skip a match with a negation just before it.
const NEGATION = /\b(?:no|not|never|haven'?t|hasn'?t|didn'?t|don'?t|doesn'?t|without|hold off)\b[^.?!]{0,30}$/i

function said(re: RegExp, text: string) {
  const m = re.exec(text)
  if (!m) return false
  return !NEGATION.test(text.slice(0, m.index))
}

export function extractEvents(segments: Segment[]): TimelineEvent[] {
  const events: TimelineEvent[] = []
  const seen = new Set<string>()
  const lastCare = new Map<string, number>()
  const add = (e: Omit<TimelineEvent, "id">, dedupeKey?: string) => {
    if (dedupeKey) {
      if (seen.has(dedupeKey)) return
      seen.add(dedupeKey)
    }
    // Built from the event itself, so it stays the same when the timeline is rebuilt.
    events.push({ ...e, id: `${e.kind}|${e.label}|${e.at}|${e.detail ?? ""}` })
  }

  for (const seg of segments) {
    const text = seg.text.trim()
    if (!text) continue
    const at = round(seg.start)

    for (const m of MILESTONES)
      if (m.re.test(text)) add({ at, kind: "milestone", label: m.label, source: text }, `m:${m.label}`)

    const v = findVitals(text)
    if (Object.keys(v).length) add({ at, kind: "vitals", label: "Vitals", detail: vitalsText(v), source: text, vitals: v })

    // The same treatment mentioned again within 90 seconds is the same treatment.
    for (const c of CARE) {
      if (!said(c.re, text)) continue
      const prev = lastCare.get(c.label)
      lastCare.set(c.label, at)
      if (prev !== undefined && at - prev <= 90) continue
      add({ at, kind: "care", label: c.label, source: text })
    }

    for (const p of patientInfo(text))
      add({ at, kind: "patient", label: p.field[0].toUpperCase() + p.field.slice(1), detail: p.value, source: text, field: p.field, value: p.value }, `p:${p.field}:${p.value.toLowerCase()}`)

    if (QUOTE.test(text) || /\?\s*$/.test(text)) add({ at, kind: "quote", label: "Said", detail: text, source: text })
  }
  return events.sort((a, b) => a.at - b.at)
}

export function buildTimeline(s: Session): TimelineEvent[] {
  const auto = extractEvents(s.segments)
  const marks: TimelineEvent[] = s.markers.map((m, i) => ({ id: `marker|${i}|${m.at}`, at: round(m.at), kind: "marker", label: m.label }))
  const removed = new Set(s.removed)
  return [...auto, ...marks].filter((e) => !removed.has(e.id)).sort((a, b) => a.at - b.at)
}

export type Summary = {
  patient: Partial<Record<PatientField, string[]>>
  vitals: { at: number; v: Vitals }[]
  care: { at: number; label: string }[]
  milestones: { at: number; label: string }[]
}

// Vitals said within a minute of each other count as one set.
export function summarize(events: TimelineEvent[]): Summary {
  const patient: Summary["patient"] = {}
  const vitals: Summary["vitals"] = []
  for (const e of events) {
    if (e.kind === "patient" && e.field && e.value) {
      const list = (patient[e.field] ??= [])
      if (!list.includes(e.value)) list.push(e.value)
    }
    if (e.kind === "vitals" && e.vitals) {
      const last = vitals[vitals.length - 1]
      const clash = last && Object.keys(e.vitals).some((k) => k in last.v)
      if (last && e.at - last.at <= 60 && !clash) last.v = { ...last.v, ...e.vitals }
      else vitals.push({ at: e.at, v: { ...e.vitals } })
    }
  }
  return {
    patient,
    vitals,
    care: events.filter((e) => e.kind === "care" || e.kind === "marker").map((e) => ({ at: e.at, label: e.label })),
    milestones: events.filter((e) => e.kind === "milestone").map((e) => ({ at: e.at, label: e.label })),
  }
}

export const clockAt = (startedAt: number, at: number) =>
  new Date(startedAt + at * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })

export const offset = (at: number) => {
  const s = Math.max(0, Math.floor(at))
  return `+${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

export function timelineText(s: Session, events: TimelineEvent[]) {
  const lines = [`${s.title}`, `Recording started ${new Date(s.startedAt).toLocaleString()}`, ""]
  for (const e of events) lines.push(`${clockAt(s.startedAt, e.at)}  ${e.label}${e.detail ? `: ${e.detail}` : ""}`)
  return lines.join("\n")
}
