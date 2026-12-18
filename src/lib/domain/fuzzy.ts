// Typo-tolerant matching for site search. The catalogue is small, so this runs in the app.

/**
 * How well `query` matches `text`, from 0 (no match) to 1 (every word found exactly).
 * Each query word scores its best text word: exact 1, start of a word 0.9, or a near-miss
 * (one wrong letter from 4 letters up, two from 8) scored by how much of the word was right.
 */
export function fuzzyScore(query: string, text: string): number {
  const queryWords = words(query)
  if (queryWords.length === 0) return 0
  const textWords = words(text)
  const total = queryWords.reduce((sum, q) => sum + bestMatch(q, textWords), 0)
  return total / queryWords.length
}

function bestMatch(q: string, textWords: string[]): number {
  let best = 0
  for (const t of textWords) {
    if (t === q) return 1
    if (q.length >= 3 && t.startsWith(q)) best = Math.max(best, 0.9)
    const allowed = q.length >= 8 ? 2 : q.length >= 4 ? 1 : 0
    if (allowed > 0 && Math.abs(t.length - q.length) <= allowed) {
      const distance = levenshtein(q, t)
      if (distance <= allowed) best = Math.max(best, 1 - distance / Math.max(q.length, t.length))
    }
  }
  return best
}

function words(s: string): string[] {
  return s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
}

function levenshtein(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      row[j] = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + cost)
    }
    prev = row
  }
  return prev[b.length]!
}
