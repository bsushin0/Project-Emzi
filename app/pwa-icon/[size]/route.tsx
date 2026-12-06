import { ImageResponse } from "next/og"

export const dynamic = "force-static"

const SIZES = ["192", "512"]

export function generateStaticParams() {
  return SIZES.map((size) => ({ size }))
}

// PNG icons for installing Emzi as a desktop app. Drawn full-bleed so they also work as maskable icons.
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params
  const n = SIZES.includes(size) ? Number(size) : 192
  return new ImageResponse(
    (
      <div style={{ width: n, height: n, background: "#0b6e4f", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width={n * 0.6} height={n * 0.6} viewBox="0 0 32 32">
          <path d="M10 9h9l4 4v10H10z" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M13.5 17h6M16.5 14v6" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </div>
    ),
    { width: n, height: n },
  )
}
