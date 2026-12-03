import type { Segment, Session } from "./types.ts"

// A made-up call, written to show what the extractor picks up. No real patient.
const lines: [number, string][] = [
  [0, "Medical one, respond to section 112, row 20, female who passed out in the stands."],
  [4, "Copy, medical one en route."],
  [95, "Medical one on scene."],
  [102, "Hi, my name is Sam, I'm an EMT with event medical. Can you hear me?"],
  [108, "Yeah. I just got really dizzy and then I was on the ground."],
  [114, "Okay. What happened right before that?"],
  [118, "I was standing for the whole quarter and it's so hot. I didn't really eat today."],
  [127, "Did you hit your head when you went down?"],
  [131, "No, my friend caught me."],
  [136, "How old are you?"],
  [139, "I'm 19."],
  [145, "Patient is a 19 year old female, alert and oriented times four, skin is hot and flushed."],
  [158, "Any allergies to medications?"],
  [161, "I'm allergic to penicillin."],
  [166, "Do you take any medications or have any medical history?"],
  [171, "No meds. History of asthma but I haven't needed my inhaler in years."],
  [190, "First set. Heart rate 118, blood pressure 102 over 64, resps 20."],
  [198, "Sats 97 on room air."],
  [205, "Can we check a sugar?"],
  [214, "Blood sugar is 88."],
  [225, "Let's get her into the shade and lay her down with her legs up."],
  [240, "Starting cooling, cold towels on the neck and armpits."],
  [252, "Here, small sips of water."],
  [270, "On a scale of zero to ten, how bad is the headache? About a 4 out of 10."],
  [420, "Second set. Pulse 96, pressure 112 over 70, respirations 16, sats 99."],
  [432, "How are you feeling now?"],
  [436, "I feel a lot better. I just want to go back to my seat."],
  [450, "We'd recommend going to the hospital to get checked out."],
  [458, "No, I don't want to go. I feel fine now."],
  [470, "Okay. I need you to understand the risks of refusing, including that this could happen again or be something more serious."],
  [495, "Third set. Heart rate 88, BP 116 over 74, resps 16, sats 99."],
  [520, "If you start feeling dizzy again, find any staff member or come to the first aid station. Sign here for the refusal."],
  [560, "Medical one, we're clear, back in service."],
]

export const SAMPLE_SEGMENTS: Segment[] = lines.map(([start, text], i) => ({
  start,
  end: i + 1 < lines.length ? lines[i + 1][0] : start + 6,
  text,
}))

export function sampleSession(now: number): Session {
  return {
    id: `sample-${now.toString(36)}`,
    title: "Sample call: fainting in the stands",
    startedAt: now - 10 * 60 * 1000,
    duration: 566,
    segments: SAMPLE_SEGMENTS,
    markers: [],
    removed: [],
    hasAudio: false,
    sample: true,
  }
}
