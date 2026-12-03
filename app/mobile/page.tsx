import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { Metadata } from "next"
import { Markdown } from "@/lib/markdown"
import { REPO_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "Mobile plan | Emzi",
  description: "Design proposal for Emzi's Android and iPhone apps: what they need, the resources it takes, and a first budget.",
}

export const dynamic = "force-static"

// The proposal lives in docs/ so it reads the same on GitHub and here.
export default function MobilePlan() {
  const source = readFileSync(join(process.cwd(), "docs", "mobile-proposal.md"), "utf8")
  return (
    <main className="doc">
      <nav className="docnav">
        <a href="/">← Emzi</a>
        <a href="/idea">The idea</a>
        <a href={`${REPO_URL}/tree/main/mobile`}>Mobile code on GitHub</a>
      </nav>
      <article className="md">
        <Markdown source={source} />
      </article>
    </main>
  )
}
