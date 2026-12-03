import { Fragment, type ReactNode } from "react"

// A small Markdown renderer for the docs pages: headings, paragraphs, lists, tables, quotes,
// code blocks, bold, italics, inline code and links. It builds React elements, never raw HTML.

function inline(text: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*([^*]+)\*|_([^_]+)_)/g
  let last = 0
  let m: RegExpExecArray | null
  let n = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const k = `${key}-${n++}`
    if (m[2]) out.push(<strong key={k}>{inline(m[2], k)}</strong>)
    else if (m[3]) out.push(<code key={k}>{m[3]}</code>)
    else if (m[4]) {
      const href = m[5]
      const safe = /^(https?:\/\/|\/|#|mailto:)/.test(href) ? href : "#"
      out.push(
        <a key={k} href={safe} {...(safe.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})}>
          {inline(m[4], k)}
        </a>,
      )
    } else if (m[6] || m[7]) out.push(<em key={k}>{m[6] ?? m[7]}</em>)
    last = re.lastIndex
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n")
  const blocks: ReactNode[] = []
  let i = 0
  let k = 0
  const isTableRow = (l: string) => /^\s*\|.*\|\s*$/.test(l)
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim())

  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/)
    if (h) {
      const level = h[1].length
      const Tag = (["h1", "h2", "h3", "h4"] as const)[level - 1]
      blocks.push(<Tag key={k++} id={slugify(h[2])}>{inline(h[2], `h${k}`)}</Tag>)
      i++
      continue
    }
    if (line.startsWith("```")) {
      const body: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith("```")) body.push(lines[i++])
      i++
      blocks.push(
        <pre key={k++}>
          <code>{body.join("\n")}</code>
        </pre>,
      )
      continue
    }
    if (isTableRow(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = cells(line)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && isTableRow(lines[i])) rows.push(cells(lines[i++]))
      blocks.push(
        <div className="mdtable" key={k++}>
          <table>
            <thead>
              <tr>{head.map((c, j) => <th key={j}>{inline(c, `th${k}${j}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c, `td${k}${ri}${j}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }
    if (/^\s*>/.test(line)) {
      const body: string[] = []
      while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ""))
      blocks.push(<blockquote key={k++}>{inline(body.join(" "), `q${k}`)}</blockquote>)
      continue
    }
    const ul = /^\s*[-*]\s+/
    const ol = /^\s*\d+\.\s+/
    if (ul.test(line) || ol.test(line)) {
      const ordered = ol.test(line)
      const re = ordered ? ol : ul
      const items: string[] = []
      while (i < lines.length && (re.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (re.test(lines[i])) items.push(lines[i].replace(re, ""))
        else items[items.length - 1] += ` ${lines[i].trim()}`
        i++
      }
      const List = ordered ? "ol" : "ul"
      blocks.push(
        <List key={k++}>
          {items.map((t, j) => (
            <li key={j}>{inline(t, `li${k}${j}`)}</li>
          ))}
        </List>,
      )
      continue
    }
    const para: string[] = []
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|\s*[-*]\s|\s*\d+\.\s|\s*>)/.test(lines[i]) && !isTableRow(lines[i])) para.push(lines[i++].trim())
    blocks.push(<p key={k++}>{inline(para.join(" "), `p${k}`)}</p>)
  }
  return <Fragment>{blocks}</Fragment>
}
