// Turns spoken numbers into digits so the extractor can read them.
// Handles the ways crews say numbers on a call:
//   "ninety six"          -> 96
//   "one eighteen"        -> 118   (hundreds said as a digit then the rest)
//   "one twenty over eighty" -> "120 over 80"
//   "a hundred and two"   -> 102
//   "one hundred twelve"  -> 112
// Only runs of number words change. Everything else in the text stays as it is.

const UNITS: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 }
const TEENS: Record<string, number> = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 }
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }

const isUnit = (w: string) => w in UNITS
const isTeen = (w: string) => w in TEENS
const isTen = (w: string) => w in TENS
const isNum = (w: string) => isUnit(w) || isTeen(w) || isTen(w) || w === "hundred"

// Reads a two-digit part starting at i: "ninety six", "eighteen", "seven". Returns [value, next index].
function under100(t: string[], i: number): [number, number] | null {
  const w = t[i]
  if (w === undefined) return null
  if (isTen(w)) {
    const u = t[i + 1]
    if (u !== undefined && isUnit(u) && UNITS[u] > 0) return [TENS[w] + UNITS[u], i + 2]
    return [TENS[w], i + 1]
  }
  if (isTeen(w)) return [TEENS[w], i + 1]
  if (isUnit(w)) return [UNITS[w], i + 1]
  return null
}

// Splits a run of number words into the numbers it holds.
export function parseRun(t: string[]): number[] {
  const out: number[] = []
  let i = 0
  while (i < t.length) {
    const w = t[i]
    // "a hundred", "one hundred", "two hundred and five"
    if ((w === "a" || (isUnit(w) && UNITS[w] > 0)) && t[i + 1] === "hundred") {
      let v = (w === "a" ? 1 : UNITS[w]) * 100
      i += 2
      if (t[i] === "and") i++
      const rest = under100(t, i)
      if (rest) {
        v += rest[0]
        i = rest[1]
      }
      out.push(v)
      continue
    }
    // "one eighteen", "one twenty", "two ten": a digit, then a teen or a ten, is hundreds.
    if (isUnit(w) && UNITS[w] > 0 && t[i + 1] !== undefined && (isTeen(t[i + 1]) || isTen(t[i + 1]))) {
      const rest = under100(t, i + 1)!
      out.push(UNITS[w] * 100 + rest[0])
      i = rest[1]
      continue
    }
    const p = under100(t, i)
    if (p) {
      out.push(p[0])
      i = p[1]
      continue
    }
    i++ // a lone "hundred" or "and"; skip it
  }
  return out
}

export function normalizeNumbers(text: string): string {
  // Tokens keep their original spelling so non-number words come back unchanged.
  const parts = text.split(/(\s+|-)/)
  const out: string[] = []
  let i = 0
  while (i < parts.length) {
    const lw = parts[i].toLowerCase().replace(/[.,!?;:]$/, "")
    const startsRun = isNum(lw) || (lw === "a" && parts[i + 2]?.toLowerCase().replace(/[.,!?;:]$/, "") === "hundred")
    if (!startsRun) {
      out.push(parts[i])
      i++
      continue
    }
    // Collect the run: number words joined by spaces or hyphens, with "and" allowed after "hundred".
    const words: string[] = []
    let j = i
    let trail = ""
    while (j < parts.length) {
      const raw = parts[j]
      const clean = raw.toLowerCase().replace(/[.,!?;:]$/, "")
      const punct = raw.slice(clean.length)
      const prev = words[words.length - 1]
      const ok = isNum(clean) || (clean === "a" && words.length === 0) || (clean === "and" && prev === "hundred")
      if (!ok) break
      words.push(clean)
      j++
      if (punct) {
        trail = punct
        break
      }
      // step over the separator if another number word follows
      const next = parts[j + 1]?.toLowerCase().replace(/[.,!?;:]$/, "")
      if (j < parts.length && /^(\s+|-)$/.test(parts[j]) && next !== undefined && (isNum(next) || (next === "and" && words[words.length - 1] === "hundred"))) j++
      else break
    }
    // A lone "a" is just the word "a".
    if (words.length === 1 && words[0] === "a") {
      out.push(parts[i])
      i++
      continue
    }
    while (words[words.length - 1] === "and") words.pop()
    const nums = parseRun(words)
    out.push(nums.join(" ") + trail)
    i = j
  }
  return out.join("")
}
