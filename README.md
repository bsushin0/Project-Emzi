# Emzi

Emzi turns a recording of an EMS or event medical call into a timeline of what happened and when, and drafts the narrative for the report.

After a call you have to write up when you got there, what you did and when, every set of vitals and what the patient told you. Professional ePCR software is built for someone sitting at a desk. You're writing it standing up, with adrenaline still going and the next call coming. Emzi does the remembering: record the call, and it pulls the key information into one timeline and a draft you can copy into your agency's system.

It's a drafting tool, not a certified patient care report.

## Pages

- `/` is the full desktop app.
- `/idea` is the first version, kept as is to show the idea.
- `/mobile` is the design proposal for the Android and iPhone apps, from `docs/mobile-proposal.md`.

## What the desktop app does

- **Calls library:** search by title, incident number or anything said, filter drafts and done, and mark or delete several at once.
- **Record:** with pause, an input level meter, and quick marks on number keys. Say "Emzi, mark" and what happened to drop a mark hands-free.
- **Import:** an audio file, a dropped file, or a typed or pasted transcript with optional times and speakers.
- **Transcribe on the device** with Whisper through transformers.js. Pick the fast, balanced or most accurate model in Settings. Each downloads once and the browser caches it. The audio never leaves the device.
- **Find** call times, care given, each set of vitals, patient info and what the patient said. Numbers said as words count ("one eighteen", "one twenty over eighty").
- **Speaker tags** keep the patient's own words and stop the crew's questions from being read as complaints.
- **Edit everything:** fix the transcript, edit, add or remove events, add vitals sets, and type over any patient info. What you type wins over what was heard.
- **Report builder:** incident number, unit, crew, location, disposition and destination, and a CHART or SOAP narrative that marks every gap as "[not documented]" instead of guessing. Edit it, copy it, or print it to PDF.
- **Exports:** timeline as text or CSV, vitals CSV, transcript, the whole call as JSON, and the audio.
- **Settings:** defaults for agency, unit and crew, 12 or 24-hour clock, quick marks, storage use, backup and restore (with or without recordings), and delete everything.
- **Keyboard shortcuts** and **desktop install**, so it opens in its own window and works offline once loaded.

Extraction is plain pattern matching in `lib/extract.ts` and `lib/numbers.ts`, so it never makes up a value nobody said or typed.

Recordings live in the browser's IndexedDB and calls in localStorage. Nothing is sent to a server.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # extraction, transcript, narrative and export tests (Node 22's built-in test runner)
npm run build
```

Built with Next.js, React and TypeScript. No database or API keys, so it deploys to Vercel as a static site. Recording needs HTTPS or localhost.

## Code

- `lib/extract.ts` finds vitals, care, patient info, call times and voice marks, and builds the timeline and summary.
- `lib/numbers.ts` turns spoken numbers into digits.
- `lib/narrative.ts` drafts the CHART or SOAP narrative.
- `lib/transcript.ts` reads typed or pasted transcripts.
- `lib/exports.ts` writes the CSV, text and JSON exports.
- `components/EmziApp.tsx` holds the library, recording, call and settings screens together.
- `components/transcribe.worker.ts` runs Whisper in a web worker.
- `mvp/` is the first version's code, used by `/idea`.
- `mobile/` holds the starting frameworks for Android (Kotlin, Compose) and iPhone (SwiftUI).

## What's next

- Live transcription during the call instead of after.
- Speaker tagging done automatically instead of by hand.
- The phone apps described in `docs/mobile-proposal.md`.
- Export to the fields of a standard patient care report.
