import { test } from "node:test"
import assert from "node:assert/strict"
import { buildTimeline, extractEvents, findVitals, summarize } from "../mvp/lib/extract.ts"
import { SAMPLE_SEGMENTS, sampleSession } from "../mvp/lib/sample.ts"

const seg = (start: number, text: string) => ({ start, end: start + 5, text })

test("reads vitals the way people say them", () => {
  assert.deepEqual(findVitals("Heart rate 118, blood pressure 102 over 64, resps 20."), { sbp: 102, dbp: 64, hr: 118, rr: 20 })
  assert.deepEqual(findVitals("pressure is 130/85, sats 94"), { sbp: 130, dbp: 85, spo2: 94 })
  assert.deepEqual(findVitals("blood sugar is 62"), { bgl: 62 })
  assert.deepEqual(findVitals("pain is about a 6 out of 10"), { pain: 6 })
  assert.deepEqual(findVitals("GCS 14, temp 101.2"), { gcs: 14, temp: 101.2 })
})

test("ignores numbers that aren't vitals", () => {
  assert.deepEqual(findVitals("section 112, row 20"), {})
  assert.deepEqual(findVitals("we've been here 10 out of 10 games"), {})
  assert.deepEqual(findVitals("heart rate 900"), {})
})

test("pulls patient info and keeps each value once", () => {
  const ev = extractEvents([
    seg(0, "Patient is a 45 year old male, alert and oriented times three."),
    seg(10, "He's allergic to sulfa and takes metformin. History of diabetes."),
    seg(20, "45 year old male, chest pain since the second quarter."),
  ])
  const s = summarize(ev)
  assert.deepEqual(s.patient.age, ["45"])
  assert.deepEqual(s.patient.sex, ["male"])
  assert.deepEqual(s.patient["mental status"], ["A&Ox3"])
  assert.deepEqual(s.patient.allergies, ["sulfa"])
  assert.deepEqual(s.patient.medications, ["metformin"])
  assert.deepEqual(s.patient.history, ["diabetes"])
  assert.ok(s.patient.complaint?.includes("Chest pain"))
})

test("doesn't log a treatment that was only mentioned as not done", () => {
  const ev = extractEvents([seg(0, "I haven't needed my inhaler in years."), seg(30, "Let's hold off on oxygen for now.")])
  assert.equal(ev.filter((e) => e.kind === "care").length, 0)
})

test("logs a treatment once while it keeps coming up", () => {
  const ev = extractEvents([seg(0, "Cold towels on her neck."), seg(40, "More cold towels."), seg(300, "Cold towels again.")])
  assert.deepEqual(ev.filter((e) => e.kind === "care").map((e) => e.at), [0, 300])
})

test("vitals said close together become one set, a repeat starts a new one", () => {
  const s = summarize(extractEvents([seg(0, "Heart rate 100, BP 120 over 80"), seg(20, "sats 98"), seg(40, "heart rate 96")]))
  assert.equal(s.vitals.length, 2)
  assert.deepEqual(s.vitals[0].v, { sbp: 120, dbp: 80, hr: 100, spo2: 98 })
  assert.deepEqual(s.vitals[1].v, { hr: 96 })
})

test("the sample call becomes a complete timeline", () => {
  const s = summarize(extractEvents(SAMPLE_SEGMENTS))
  assert.deepEqual(s.milestones.map((m) => m.label), ["Dispatched", "On scene", "Patient contact", "Transport discussed", "Refusal", "Clear"])
  assert.equal(s.vitals.filter((v) => v.v.hr !== undefined).length, 3)
  assert.deepEqual(s.patient.age, ["19"])
  assert.deepEqual(s.patient.allergies, ["penicillin"])
  assert.deepEqual(s.care.map((c) => c.label), ["Cooling", "Position of comfort", "Oral fluids"])
})

test("removed events stay out and markers are merged in order", () => {
  const session = sampleSession(Date.UTC(2026, 9, 3, 19, 0))
  const first = buildTimeline(session)
  session.removed = [first[0].id]
  session.markers = [{ at: 300, label: "Marked: patient vomited" }]
  const next = buildTimeline(session)
  assert.ok(!next.some((e) => e.id === first[0].id))
  const mk = next.findIndex((e) => e.kind === "marker")
  assert.ok(next[mk - 1].at <= 300 && next[mk + 1].at >= 300)
})
