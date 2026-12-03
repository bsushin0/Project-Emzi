import { EmziApp } from "@/components/EmziApp"
import { APP_NAME } from "@/lib/site"

export default function Home() {
  return (
    <main className="wide">
      <header className="top no-print">
        <div>
          <h1>{APP_NAME}</h1>
          <p>Record the call. Get a timeline and a draft report.</p>
        </div>
        <nav className="links">
          <a href="/idea">The idea</a>
          <a href="/mobile">Mobile plan</a>
        </nav>
      </header>
      <p className="notice no-print">
        Not a certified patient care report. Recording, transcription and reports happen on this computer and stay in this browser. Only the speech model is downloaded, once.
        Follow your agency's rules before recording anyone.
      </p>
      <EmziApp />
      <footer className="foot no-print">Built by Sushin Bandha</footer>
    </main>
  )
}
