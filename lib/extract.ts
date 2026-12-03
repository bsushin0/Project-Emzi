import { normalizeNumbers } from "./numbers.ts"
import type { Call, PatientField, Segment, Speaker, TimelineEvent, Vitals } from "./types.ts"

// Plain pattern matching on the transcript, run in the browser.
// It only reports what was said. It never fills in a value nobody said out loud.

const N = "(\\d{1,3}(?:\\.\\d)?)"

const VITAL_PATTERNS: { key: keyof Vitals; re: RegExp; min: number; max: number }[] = [
  { key: "hr", re: new RegExp(`\\b(?:heart rate|pulse(?: rate)?|hr)\\b(?:\\s+(?:is|of|at|was|now))?[\\s:,]*${N}`, "i"), min: 20, max: 250 },
  { key: "rr", re: new RegExp(`\\b(?:resp(?:s|irations?|iratory rate)?|rr|breathing at)\\b(?:\\s+(?:is|of|at|are|was|now))?[\\s:,]*${N}`, "i"), min: 4, max: 70 },
  { key: "spo2", re: new RegExp(`\\b(?:sats?|saturation|spo2|o2 sat|pulse ox|oxygen(?: level)?)\\b(?:\\s+(?:is|of|at|are|was|now))?[\\s:,]*${N}`, "i"), min: 50, max: 100 },
  { key: "bgl", re: new RegExp(`\\b(?:blood sugar|sugar|glucose|bgl|blood glucose)\\b(?:\\s+(?:is|of|at|was|now))?[\\s:,]*${N}`, "i"), min: 10, max: 900 },
  { key: "gcs", re: new RegExp(`\\bgcs\\b(?:\\s+(?:is|of|at|was|now))?[\\s:,]*${N}`, "i"), min: 3, max: 15 },
  { key: "temp", re: new RegExp(`\\b(?:temp|temperature)\\b(?:\\s+(?:is|of|at|was|now))?[\\s:,]*${N}`, "i"), min: 85, max: 110 },
]

const BP = /\b(?:bp|blood pressure|pressure)\b(?:\s+(?:is|of|at|was|now))?[\s:,]*(\d{2,3})\s*(?:\/|over)\s*(\d{2,3})/i
const BARE_BP = /\b(\d{2,3})\s+over\s+(\d{2,3})\b/i
const PAIN = /\b(\d{1,2})\s*(?:out of|\/)\s*10\b/i

export function findVitals(raw: string): Vitals {
  const text = normalizeNumbers(raw)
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
  if (pain && /pain|hurt|scale|headache/i.test(text)) {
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

export const CARE: { label: string; re: RegExp }[] = [
  { label: "CPR", re: /\b(?:cpr|compressions)\b/i },
  { label: "AED", re: /\b(?:aed|pads? (?:on|placed)|shock (?:advised|delivered))\b/i },
  { label: "Oxygen", re: /\b(?:oxygen on|on oxygen|nasal cannula|non-?rebreather|nrb|liters? (?:by|via|on))\b/i },
  { label: "Oral glucose", re: /\b(?:oral glucose|glucose gel|tube of glucose)\b/i },
  { label: "EpiPen", re: /\b(?:epi-?pen|epinephrine|auto-?injector)\b/i },
  { label: "Naloxone", re: /\b(?:narcan|naloxone)\b/i },
  { label: "Aspirin", re: /\b(?:aspirin|baby asa|chewable asa)\b/i },
  { label: "Inhaler", re: /\b(?:inhaler|albuterol)\b/i },
  { label: "Ice pack", re: /\b(?:ice pack|cold pack|icing|ice on)\b/i },
  { label: "Cooling", re: /\b(?:cooling|cold towels?|wet towels?|fan(?:ning)? (?:her|him|them)|into the shade|ac tent)\b/i },
  { label: "Oral fluids", re: /\b(?:water|gatorade|fluids|sips)\b/i },
  { label: "Bandage", re: /\b(?:bandage|gauze|dressing|direct pressure|band-?aid)\b/i },
  { label: "Tourniquet", re: /\b(?:tourniquet|cat applied)\b/i },
  { label: "Splint", re: /\b(?:splint|sling)\b/i },
  { label: "Spinal motion restriction", re: /\b(?:c-?collar|cervical collar|backboard|spinal motion|hold c-?spine|manual stabilization)\b/i },
  { label: "Position of comfort", re: /\b(?:position of comfort|lay (?:her|him|them) down|sit (?:her|him|them) up|recovery position|legs up)\b/i },
]

export const MILESTONES: { label: string; re: RegExp }[] = [
  { label: "Dispatched", re: /\b(?:respond to|responding to|en route)\b/i },
  { label: "On scene", re: /\b(?:on scene|we'?re here|arriving)\b/i },
  { label: "Patient contact", re: /\b(?:my name is \w+.{0,40}(?:emt|medic|first aid|with)|i'?m (?:an? )?(?:emt|medic|paramedic)\b|can you hear me)/i },
  { label: "Transport discussed", re: /\b(?:transport(?:ing)?|take (?:you|her|him|them) to|go(?:ing)? to the hospital|loading)\b/i },
  { label: "Care transferred", re: /\b(?:medics? (?:is|are) here|als (?:is )?(?:here|on scene)|giving report|hand(?:ing)? (?:you |her |him |them )?off|transfer(?:ring)? care)\b/i },
  { label: "Refusal", re: /\b(?:refus(?:e|es|ed|al|ing)|doesn'?t want to go|don'?t want to go|sign (?:here|this))\b/i },
  { label: "Clear", re: /\b(?:we'?re clear|back in service|clearing (?:the )?scene|available for calls)\b/i },
]

export const COMPLAINTS: { label: string; re: RegExp }[] = [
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
  { label: "Overdose", re: /\b(?:overdos\w*|took too many|od'?d)\b/i },
  { label: "Diabetic problem", re: /\b(?:diabetic|diabetes|insulin)\b/i },
]

const WORD_NUM: Record<string, string> = { one: "1", two: "2", three: "3", four: "4" }

function patientInfo(text: string, speaker?: Speaker): { field: PatientField; value: string }[] {
  const out: { field: PatientField; value: string }[] = []
  // "I'm 19" only counts as an age when the patient (or an untagged line) says it.
  const selfAge = speaker === undefined || speaker === "Patient" ? text.match(/\bi'?m (\d{1,2})\b(?!\s*(?:minutes|hours|feet|percent|of|out))/i) : null
  const age = text.match(/\b(\d{1,3})[- ]?(?:years?[- ]old|yrs? old|y\/o|year-old)\b/i) ?? text.match(/\bage (?:is )?(\d{1,3})\b/i) ?? selfAge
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

  // A crew member asking "any chest pain?" is not a complaint.
  const asking = /\?\s*$/.test(text) && speaker === "Crew"
  if (!asking) for (const c of COMPLAINTS) if (said(c.re, text)) out.push({ field: "complaint", value: c.label })
  return out
}

// Lines worth keeping word for word on an untagged transcript.
const QUOTE = /\b(?:i feel|i felt|i was|i didn'?t|i haven'?t|i just|my (?:head|chest|stomach|leg|arm|ankle|back|wrist) |it hurts|what happened|do you know where you are)\b/i

// "Emzi, mark CPR started". Whisper sometimes hears the name a little differently, so a few spellings count.
export const WAKE = "(?:emzi|emzy|emzee|emsy|em zee|m\\.? ?z\\.?)"
const COMMAND = new RegExp(`\\b${WAKE}[,.]?\\s+(?:mark|note|log)\\s+(.+?)(?:[.?!]|$)`, "i")

export function voiceCommand(text: string): { label: string; rest: string } | null {
  const m = text.match(COMMAND)
  if (!m) return null
  const label = m[1].trim().replace(/^(?:that|the)\s+/i, "")
  if (!label) return null
  return { label: label[0].toUpperCase() + label.slice(1), rest: (text.slice(0, m.index) + text.slice(m.index! + m[0].length)).trim() }
}

const round = (n: number) => Math.round(n * 10) / 10

// "I haven't needed my inhaler" is not an inhaler given. Skip a match with a negation just before it.
const NEGATION = /\b(?:no|not|never|haven'?t|hasn'?t|didn'?t|don'?t|doesn'?t|without|hold off|denies)\b[^.?!]{0,30}$/i

function said(re: RegExp, text: string) {
  const m = re.exec(text)
  if (!m) return false
  return !NEGATION.test(text.slice(0, m.index))
}

const isFiller = (t: string) => t.replace(/[^a-z]/gi, "").length < 4 || /^(?:yeah|yes|no|okay|ok|uh|um|mm-?hmm|thanks?|thank you)[.!?]?$/i.test(t.trim())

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
    let text = seg.text.trim()
    if (!text) continue
    const at = round(seg.start)
    const who = seg.speaker

    const cmd = voiceCommand(text)
    if (cmd) {
      add({ at, kind: "marker", label: cmd.label, source: text, voice: true, speaker: who })
      text = cmd.rest
      if (!text) continue
    }

    if (who !== "Patient" && who !== "Bystander")
      for (const m of MILESTONES) if (m.re.test(text)) add({ at, kind: "milestone", label: m.label, source: text, speaker: who }, `m:${m.label}`)

    const v = findVitals(text)
    if (Object.keys(v).length && who !== "Patient") add({ at, kind: "vitals", label: "Vitals", detail: vitalsText(v), source: text, vitals: v, speaker: who })

    // The same treatment mentioned again within 90 seconds is the same treatment. Patients talking about
    // their own inhaler at home isn't care given, so only crew or untagged lines count.
    if (who === undefined || who === "Crew")
      for (const c of CARE) {
        if (!said(c.re, text)) continue
        const prev = lastCare.get(c.label)
        lastCare.set(c.label, at)
        if (prev !== undefined && at - prev <= 90) continue
        add({ at, kind: "care", label: c.label, source: text, speaker: who })
      }

    for (const p of patientInfo(normalizeNumbers(text), who))
      add({ at, kind: "patient", label: p.field[0].toUpperCase() + p.field.slice(1), detail: p.value, source: text, field: p.field, value: p.value, speaker: who }, `p:${p.field}:${p.value.toLowerCase()}`)

    // With speakers tagged, keep what the patient and bystanders said. Without, fall back to the phrase list.
    if (who === "Patient" || who === "Bystander") {
      if (!isFiller(text)) add({ at, kind: "quote", label: `${who} said`, detail: text, source: text, speaker: who })
    } else if (who === undefined && (QUOTE.test(text) || /\?\s*$/.test(text))) {
      add({ at, kind: "quote", label: "Said", detail: text, source: text })
    }
  }
  return events.sort((a, b) => a.at - b.at)
}

export const markerId = (i: number, at: number) => `marker|${i}|${at}`

// Everything on the call's timeline: what was found, what was marked, what was added by hand, with edits applied.
export function buildTimeline(c: Pick<Call, "segments" | "markers" | "removed" | "manual" | "edits">): TimelineEvent[] {
  const auto = extractEvents(c.segments)
  const marks: TimelineEvent[] = c.markers.map((m, i) => ({ id: markerId(i, m.at), at: round(m.at), kind: "marker", label: m.label }))
  const removed = new Set(c.removed)
  return [...auto, ...marks]
    .filter((e) => !removed.has(e.id))
    .map((e) => {
      const ed = c.edits[e.id]
      return ed ? { ...e, ...ed, manual: true } : e
    })
    .concat(c.manual.map((e) => ({ ...e, manual: true })))
    .sort((a, b) => a.at - b.at)
}

export type Summary = {
  heard: Partial<Record<PatientField, string[]>>
  patient: Partial<Record<PatientField, string>>
  vitals: { at: number; v: Vitals }[]
  care: { at: number; label: string }[]
  milestones: { at: number; label: string }[]
  quotes: { at: number; text: string; speaker?: Speaker }[]
}

export const FIELDS: PatientField[] = ["age", "sex", "complaint", "mental status", "allergies", "medications", "history"]

// Vitals said within a minute of each other count as one set. Typed patient info wins over what was heard.
export function summarize(events: TimelineEvent[], typed: Partial<Record<PatientField, string>> = {}): Summary {
  const heard: Summary["heard"] = {}
  const vitals: Summary["vitals"] = []
  for (const e of events) {
    if (e.kind === "patient" && e.field && e.value) {
      const list = (heard[e.field] ??= [])
      if (!list.includes(e.value)) list.push(e.value)
    }
    if (e.kind === "vitals" && e.vitals) {
      const last = vitals[vitals.length - 1]
      const clash = last && Object.keys(e.vitals).some((k) => k in last.v)
      if (last && e.at - last.at <= 60 && !clash) last.v = { ...last.v, ...e.vitals }
      else vitals.push({ at: e.at, v: { ...e.vitals } })
    }
  }
  const patient: Summary["patient"] = {}
  for (const f of FIELDS) {
    const t = typed[f]?.trim()
    if (t) patient[f] = t
    else if (heard[f]?.length) patient[f] = heard[f]!.join(", ")
  }
  return {
    heard,
    patient,
    vitals,
    // A mark named like a call time (like "Patient contact") is a time, not a treatment.
    care: events
      .filter((e) => e.kind === "care" || (e.kind === "marker" && !MILESTONES.some((m) => m.label.toLowerCase() === e.label.trim().toLowerCase())))
      .map((e) => ({ at: e.at, label: e.label })),
    milestones: events.filter((e) => e.kind === "milestone").map((e) => ({ at: e.at, label: e.label })),
    quotes: events.filter((e) => e.kind === "quote" && e.detail).map((e) => ({ at: e.at, text: e.detail!, speaker: e.speaker })),
  }
}

export const clockAt = (startedAt: number, at: number, h24 = true) =>
  new Date(startedAt + at * 1000).toLocaleTimeString(h24 ? "en-GB" : "en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: !h24 })

export const shortClock = (startedAt: number, at: number, h24 = true) =>
  new Date(startedAt + at * 1000).toLocaleTimeString(h24 ? "en-GB" : "en-US", { hour: "2-digit", minute: "2-digit", hour12: !h24 })

export const offset = (at: number) => {
  const s = Math.max(0, Math.floor(at))
  return `+${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

// "+2:05", "2:05", "125" and "1:02:05" all read as seconds from the start.
export function parseOffset(text: string): number | null {
  const t = text.trim().replace(/^\+/, "")
  if (/^\d+(?:\.\d+)?$/.test(t)) return Number(t)
  const m = t.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.\d+)?$/)
  if (!m) return null
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])
}
