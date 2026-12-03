"use client"

import { useEffect, useState } from "react"

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

// Registers the offline worker and, where the browser supports it, offers to install the app
// so it opens in its own window like a desktop program.
export function InstallHelper() {
  const [evt, setEvt] = useState<InstallEvent | null>(null)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {})
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setEvt(e as InstallEvent)
    }
    const onInstalled = () => setEvt(null)
    window.addEventListener("beforeinstallprompt", onPrompt)
    window.addEventListener("appinstalled", onInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [])

  if (!evt || hidden) return null
  return (
    <div className="install no-print" role="status">
      <span>Install Emzi as a desktop app so it opens in its own window and works offline.</span>
      <button
        className="ghost"
        onClick={async () => {
          await evt.prompt()
          setEvt(null)
        }}
      >
        Install
      </button>
      <button className="link" onClick={() => setHidden(true)}>Not now</button>
    </div>
  )
}
