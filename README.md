# Emzi

Emzi turns a recording of an EMS or event medical call into a timeline of what happened and when.

After a call you have to write up when you got there, what you did and when, every set of vitals and what the patient told you. Professional ePCR software is built for someone sitting at a desk. You're writing it standing up, with adrenaline still going and the next call coming. Emzi does the remembering: record the call, and it pulls the key information into one timeline.

This is an MVP and a practice tool, not a certified patient care report.

## What it does

- Records the call in the browser. You can tap to mark moments while recording (CPR started, medication given, care transferred, or your own label).
- Transcribes the recording on the device with Whisper (`Xenova/whisper-base.en` through transformers.js). The model downloads once and the browser caches it. The audio never leaves the device.
- Picks out from the transcript:
  - call times: dispatched, on scene, patient contact, transport discussed, refusal, care transferred, clear
  - care given, like cooling, oxygen, oral glucose, splinting or CPR, and skips ones that were only mentioned as not done
  - each set of vitals said out loud, like "heart rate 118, blood pressure 102 over 64", with out-of-range values flagged
  - patient info: age, sex, complaint, mental status, allergies, medications, history
  - key lines the patient said and questions asked
- Shows it all on one timeline with the clock time and offset for each event. Tap a time to hear that moment again.
- Fix a misheard word in the transcript and the timeline updates. Throw out anything it got wrong.
- Copy, download or print the timeline and transcript, and download the audio.
- "Try a sample call" loads a made-up call so you can see the timeline without recording anything.

It only reports what was said. Extraction is plain pattern matching in `lib/extract.ts`, so it doesn't guess at a value nobody said out loud.

Recordings live in the browser's IndexedDB and transcripts in localStorage. Nothing is sent to a server.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # extraction tests (Node 22's built-in test runner)
npm run build
```

Built with Next.js, React and TypeScript. No database or API keys, so it deploys to Vercel as a static site. Recording needs HTTPS or localhost.

## Code

- `lib/extract.ts` finds vitals, care, patient info and call times, and builds the timeline and summary.
- `components/transcribe.worker.ts` runs Whisper in a web worker.
- `components/Recorder.tsx` records and takes marks.
- `components/SessionView.tsx` shows the summary, timeline and editable transcript.
- `lib/sample.ts` is the made-up sample call.

## What's next

- Live transcription during the call instead of after.
- Telling speakers apart, so a patient's words and the EMT's are labeled.
- Numbers said as words ("one eighteen") as well as digits.
- Voice commands that start with the word "Emzi", picked because it won't come up on a call or match a name.
- Export to the fields of a standard patient care report.
