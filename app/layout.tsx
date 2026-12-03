import type { Metadata, Viewport } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Emzi | Turn a call recording into a timeline",
  description:
    "An MVP for EMS and event medical staff: record the call, transcribe it on your own device, and get a timeline of times, care, vitals and patient info.",
  authors: [{ name: "Sushin Bandha", url: "https://www.sushinbandha.com" }],
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b6e4f" }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
