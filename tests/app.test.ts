import { test } from "node:test"
import assert from "node:assert/strict"
import { DEFAULT_SETTINGS, newCall, upgradeCall } from "../lib/defaults.ts"
import { buildTimeline, extractEvents, findVitals, parseOffset, summarize, voiceCommand } from "../lib/extract.ts"
import { timelineCsv, vitalsCsv } from "../lib/exports.ts"
import { buildNarrative, gaps, MISSING } from "../lib/narrative.ts"
import { normalizeNumbers, parseRun } from "../lib/numbers.ts"
import { sampleCall } from "../lib/sample.ts"
import { parseTranscript, transcriptText } from "../lib/transcript.ts"
import type { Segment } from "../lib/types.ts"

const seg = (start: number, text: string, speaker?: Segment["speaker"]): Segment => ({ start, end: start + 5, text, ...(speaker ? { speaker } : {}) })

test("turns spoken numbers into digits", () => {
  assert.equal(normalizeNumbers("Pulse ninety six, pressure one twenty over eighty."), "Pulse 96, pressure 120 over 80.")
  assert.equal(normalizeNumbers("heart rate one eighteen"), "heart rate 118")
  assert.equal(normalizeNumbers("a hundred and two degrees"), "102 degrees")
  assert.equal(normalizeNumbers("sats ninety-eight"), "sats 98")
  assert.equal(normalizeNumbers("a lot better"), "a lot better")
  assert.deepEqual(parseRun(["one", "hundred", "twelve"]), [112])
})

test("reads vitals said as words", () => {
  assert.deepEqual(findVitals("Pulse ninety six, pressure one twelve over seventy, respirations sixteen"), { sbp: 112, dbp: 70, hr: 96, rr: 16 })
  assert.deepEqual(findVitals("sats ninety seven on room air"), { spo2: 97 })
})

test("an Emzi voice command becomes a mark and isn't read twice", () => {
  assert.deepEqual(voiceCommand("Emzi, mark oxygen on."), { label: "Oxygen on", rest: "" })
  const ev = extractEvents([seg(10, "Emzi mark oxygen on", "Crew")])
  assert.equal(ev.length, 1)
  assert.equal(ev[0].kind, "marker")
  assert.equal(ev[0].voice, true)
})

test("speaker tags keep the patient's words and drop the crew's questions", () => {
  const ev = extractEvents([seg(0, "Any chest pain?", "Crew"), seg(5, "My chest hurts when I breathe.", "Patient"), seg(10, "I have an inhaler at home.", "Patient")])
  assert.deepEqual(
    ev.filter((e) => e.kind === "patient").map((e) => e.value),
    ["Chest pain"],
  )
  assert.equal(ev.filter((e) => e.kind === "quote").length, 2)
  assert.equal(ev.filter((e) => e.kind === "care").length, 0, "a patient's own inhaler isn't care given")
})

test("edits, removals and hand-added events all land on the timeline", () => {
  const c = sampleCall(Date.UTC(2026, 5, 1, 18, 0, 0))
  const first = buildTimeline(c)
  const target = first.find((e) => e.kind === "care")!
  const added = { id: "ev-1", at: 300, kind: "care" as const, label: "Aspirin 324 mg" }
  const t = buildTimeline({ ...c, removed: [first[0].id], edits: { [target.id]: { label: "Cooling, ice packs" } }, manual: [added] })
  assert.ok(!t.some((e) => e.id === first[0].id))
  assert.equal(t.find((e) => e.id === target.id)?.label, "Cooling, ice packs")
  assert.ok(t.some((e) => e.label === "Aspirin 324 mg" && e.manual))
})

test("typed patient info wins over what was heard", () => {
  const ev = extractEvents([seg(0, "Patient is a 45 year old male.")])
  const s = summarize(ev, { age: "46" })
  assert.equal(s.patient.age, "46")
  assert.deepEqual(s.heard.age, ["45"])
  assert.equal(s.patient.sex, "male")
})

test("the sample call finds the right things", () => {
  const c = sampleCall(Date.UTC(2026, 5, 1, 18, 0, 0))
  const s = summarize(buildTimeline(c), c.patient)
  assert.equal(s.patient.age, "19")
  assert.equal(s.patient.allergies, "penicillin")
  assert.equal(s.vitals.length, 3)
  assert.deepEqual(s.vitals[0].v, { hr: 118, sbp: 102, dbp: 64, rr: 20, spo2: 97, bgl: 88 })
  assert.deepEqual(s.vitals[1].v, { hr: 96, sbp: 112, dbp: 70, rr: 16, spo2: 99 })
  assert.ok(buildTimeline(c).some((e) => e.voice && e.label === "Cooling started"))
  assert.ok(!s.care.some((x) => x.label === "Inhaler"))
})

test("reads a pasted transcript with times and speakers", () => {
  const segs = parseTranscript("[0:00] Dispatch: respond to gate 4\n1:35 Crew: on scene\nPatient: I feel dizzy\n\n[2:10] heart rate 110")
  assert.equal(segs.length, 4)
  assert.deepEqual(segs.map((s) => s.start), [0, 95, 100, 130])
  assert.deepEqual(segs.map((s) => s.speaker), ["Dispatch", "Crew", "Patient", undefined])
  assert.equal(parseTranscript(transcriptText(segs)).map((s) => s.text).join("|"), segs.map((s) => s.text).join("|"))
})

test("parses offsets", () => {
  assert.equal(parseOffset("+2:05"), 125)
  assert.equal(parseOffset("125"), 125)
  assert.equal(parseOffset("1:02:05"), 3725)
  assert.equal(parseOffset("soon"), null)
})

test("the narrative marks gaps instead of guessing", () => {
  const c = newCall({ id: "c1", title: "Empty", startedAt: Date.UTC(2026, 0, 1) }, DEFAULT_SETTINGS)
  const text = buildNarrative(c, [], { agency: "", clock24: true })
  assert.ok(text.includes(`Chief complaint`) || text.includes("C (chief complaint)"))
  assert.ok(gaps(text) >= 8)
  const sample = sampleCall(Date.UTC(2026, 5, 1, 18, 0, 0))
  const full = buildNarrative({ ...sample, report: { ...sample.report, disposition: "Refused care (AMA)" } }, buildTimeline(sample), { agency: "Event medical", clock24: true })
  assert.ok(full.includes("penicillin"))
  assert.ok(full.includes("Vitals set 1"))
  assert.ok(full.includes("Field impression") === false)
  const soap = buildNarrative({ ...sample, report: { ...sample.report, format: "SOAP" } }, buildTimeline(sample), { agency: "", clock24: true })
  assert.ok(soap.includes(`Field impression: ${MISSING}`))
})

test("exports CSV with a header and one row per set", () => {
  const c = sampleCall(Date.UTC(2026, 5, 1, 18, 0, 0))
  const ev = buildTimeline(c)
  const v = vitalsCsv(c, ev).split("\n")
  assert.equal(v[0], "time,offset,hr,bp,rr,spo2,bgl,gcs,pain,temp")
  assert.equal(v.length, 4)
  assert.ok(timelineCsv(c, ev).split("\n").length === ev.length + 1)
})

test("older saves get the new fields", () => {
  const c = upgradeCall({ id: "x", title: "Old", startedAt: 1, segments: [], markers: [], removed: [], hasAudio: false } as never)
  assert.deepEqual(c.manual, [])
  assert.deepEqual(c.edits, {})
  assert.equal(c.report.format, "CHART")
  assert.equal(c.status, "draft")
})

test("a mark named like a call time isn't listed as treatment", () => {
  const c = sampleCall(0)
  const s = summarize(buildTimeline(c), c.patient)
  assert.ok(!s.care.some((x) => x.label === "Patient contact"))
  assert.ok(s.care.some((x) => x.label === "Cooling started"))
})
