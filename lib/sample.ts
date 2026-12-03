import { DEFAULT_REPORT } from "./defaults.ts"
import type { Call, Segment, Speaker } from "./types.ts"

// A made-up call, written to show what the app picks up. No real patient.
// Some numbers are said as words on purpose, the way people talk on a call.
const lines: [number, Speaker, string][] = [
  [0, "Dispatch", "Medical one, respond to section 112, row 20, female who passed out in the stands."],
  [4, "Crew", "Copy, medical one en route."],
  [95, "Crew", "Medical one on scene."],
  [102, "Crew", "Hi, my name is Sam, I'm an EMT with event medical. Can you hear me?"],
  [108, "Patient", "Yeah. I just got really dizzy and then I was on the ground."],
  [114, "Crew", "Okay. What happened right before that?"],
  [118, "Patient", "I was standing for the whole quarter and it's so hot. I didn't really eat today."],
  [127, "Crew", "Did you hit your head when you went down?"],
  [131, "Bystander", "No, I caught her before she hit anything."],
  [136, "Crew", "How old are you?"],
  [139, "Patient", "I'm nineteen."],
  [145, "Crew", "Patient is a 19 year old female, alert and oriented times four, skin is hot and flushed."],
  [158, "Crew", "Any allergies to medications?"],
  [161, "Patient", "I'm allergic to penicillin."],
  [166, "Crew", "Do you take any medications or have any medical history?"],
  [171, "Patient", "No meds. History of asthma but I haven't needed my inhaler in years."],
  [190, "Crew", "First set. Heart rate one eighteen, blood pressure 102 over 64, resps 20."],
  [198, "Crew", "Sats ninety seven on room air."],
  [205, "Crew", "Can we check a sugar?"],
  [214, "Crew", "Blood sugar is 88."],
  [225, "Crew", "Let's get her into the shade and lay her down with her legs up."],
  [240, "Crew", "Starting cooling, cold towels on the neck and armpits. Emzi, mark cooling started."],
  [252, "Crew", "Here, small sips of water."],
  [270, "Crew", "On a scale of zero to ten, how bad is the headache?"],
  [274, "Patient", "About a 4 out of 10 headache."],
  [420, "Crew", "Second set. Pulse ninety six, pressure one twelve over seventy, respirations 16, sats 99."],
  [432, "Crew", "How are you feeling now?"],
  [436, "Patient", "I feel a lot better. I just want to go back to my seat."],
  [450, "Crew", "We'd recommend going to the hospital to get checked out."],
  [458, "Patient", "No, I don't want to go. I feel fine now."],
  [470, "Crew", "Okay. I need you to understand the risks of refusing, including that this could happen again or be something more serious."],
  [495, "Crew", "Third set. Heart rate 88, BP 116 over 74, resps 16, sats 99."],
  [520, "Crew", "If you start feeling dizzy again, find any staff member or come to the first aid station. Sign here for the refusal."],
  [560, "Crew", "Medical one, we're clear, back in service."],
]

export const SAMPLE_SEGMENTS: Segment[] = lines.map(([start, speaker, text], i) => ({
  start,
  end: i + 1 < lines.length ? lines[i + 1][0] : start + 6,
  text,
  speaker,
}))

export function sampleCall(now: number): Call {
  return {
    id: `sample-${now.toString(36)}`,
    title: "Sample call: fainting in the stands",
    startedAt: now - 10 * 60 * 1000,
    duration: 566,
    segments: SAMPLE_SEGMENTS.map((s) => ({ ...s })),
    markers: [{ at: 102, label: "Patient contact" }],
    removed: [],
    manual: [],
    edits: {},
    patient: {},
    report: { ...DEFAULT_REPORT, incidentNumber: "SAMPLE-0001", unit: "Medical 1", location: "Section 112, row 20" },
    status: "draft",
    hasAudio: false,
    sample: true,
    createdAt: now,
    updatedAt: now,
  }
}
