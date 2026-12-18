// Calendar helpers in India time. India has no daylight saving: it is always UTC+05:30.
// Calendar dates are plain "YYYY-MM-DD" strings, so there is no hidden time zone.

const IST_OFFSET_MS = 330 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/** The calendar date in India for an instant, e.g. 2026-12-01T19:00Z → "2026-12-02". */
export function istDate(instant: Date): string {
  return new Date(instant.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10)
}

/** The instant an India calendar day starts, e.g. "2026-12-07" → 2026-12-06T18:30:00Z. */
export function istStartOfDay(dateStr: string): Date {
  return new Date(utcMidnight(dateStr) - IST_OFFSET_MS)
}

/** The calendar date `n` days after `dateStr` (n may be negative). */
export function addDays(dateStr: string, n: number): string {
  return new Date(utcMidnight(dateStr) + n * DAY_MS).toISOString().slice(0, 10)
}

/** Whole calendar days from `a` to `b` (negative when `b` is earlier). */
export function diffDays(a: string, b: string): number {
  return Math.round((utcMidnight(b) - utcMidnight(a)) / DAY_MS)
}

/** "YYYY-MM-DD" naming a day that exists (no 30 February). Never throws. */
export function isCalendarDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const ms = Date.parse(`${s}T00:00:00Z`)
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === s
}

function utcMidnight(dateStr: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) throw new Error(`Not a YYYY-MM-DD date: ${dateStr}`)
  const ms = Date.parse(`${dateStr}T00:00:00Z`)
  if (Number.isNaN(ms)) throw new Error(`Not a real date: ${dateStr}`)
  return ms
}
