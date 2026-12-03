import type { Metadata } from "next"
import { App } from "@/mvp/components/App"
import { CASE_STUDY_URL, REPO_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "The idea | Emzi",
  description: "The first version of Emzi, kept as is: the idea, why it matters, and the original demo.",
}

export default function Idea() {
  return (
    <main>
      <header className="top no-print">
        <div>
          <h1>Emzi: the idea</h1>
          <p>Record the call. Get back a timeline of what happened, when.</p>
        </div>
        <nav className="links">
          <a href="/">Open the full app</a>
          <a href="/mobile">Mobile plan</a>
          <a href={CASE_STUDY_URL}>Case study</a>
          {REPO_URL && <a href={REPO_URL}>Code</a>}
        </nav>
      </header>

      <p className="notice no-print">
        This is the first version of Emzi, kept here to show the idea. The full app, with a call library, speaker tags, editing,
        a report builder and backups, is at <a href="/">the main page</a>. Practice tool, not a certified patient care report. Recording, transcription and the timeline all happen on this
        device and stay in this browser. Only the speech model is downloaded, once. Follow your agency's rules before
        recording anyone.
      </p>

      <App />

      <section className="about no-print">
        <h2>Why I built this</h2>
        <p>
          After a call you have to write up what happened: when you got there, what you did and when, every set of vitals,
          what the patient told you. Professional ePCR software is built for someone sitting at a desk. You're doing it
          standing up, with adrenaline still going and the next call coming, and that's when details get lost.
        </p>
        <p>
          So the app does the remembering. Start recording when you get the call and talk like you normally would. When
          you stop, it transcribes the audio with Whisper running in your browser, then picks out the times, the care you
          gave, each set of vitals you said out loud, the patient's age, complaint, allergies, meds and history, and the
          key things the patient said. It all lands on one timeline with the clock time for each event. Tap a time to hear
          that moment again, fix a misheard word and the timeline updates, and throw out anything it got wrong.
        </p>
        <p>
          It only reports what was said. It doesn't guess at a value nobody said out loud. It comes from writing these
          reports myself as an EMT at events.
        </p>
      </section>

      <section className="about no-print">
        <h2>What changed in the full app</h2>
        <ul>
          <li>A library of calls with search, drafts and done, and bulk actions.</li>
          <li>Import a recording, drop in a file, or type or paste a transcript with times and speakers.</li>
          <li>Speaker tags, so the patient's own words are kept and the crew's questions aren't read as complaints.</li>
          <li>Numbers said as words are understood, like "one eighteen" for 118 or "one twenty over eighty".</li>
          <li>Say "Emzi, mark" and what happened to drop a mark hands-free.</li>
          <li>Edit, add and remove events and vitals, and type over any patient info.</li>
          <li>A report builder that drafts a CHART or SOAP narrative and marks every gap as not documented.</li>
          <li>Pause while recording, a choice of speech models, exports to CSV, JSON and PDF, backups, and keyboard shortcuts.</li>
          <li>Installs as a desktop app and works offline once loaded.</li>
        </ul>
      </section>

      <footer className="foot no-print">Built by Sushin Bandha · first version</footer>
    </main>
  )
}
