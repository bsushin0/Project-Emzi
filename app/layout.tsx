import type { Metadata, Viewport } from "next"
import { InstallHelper } from "@/components/InstallHelper"
import "./globals.css"

export const metadata: Metadata = {
  title: "Emzi | Turn a call recording into a timeline and a report",
  description:
    "For EMS and event medical staff: record the call, transcribe it on your own device, and get a timeline of times, care, vitals and patient info, plus a draft narrative.",
  authors: [{ name: "Sushin Bandha", url: "https://www.sushinbandha.com" }],
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Emzi", statusBarStyle: "default" },
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b6e4f" }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <InstallHelper />
      </body>
    </html>
  )
}
