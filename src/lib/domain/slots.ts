// Appointment slots (design §5.5): the shop's weekly hours cut into slots, minus blocked dates
// and slots that are already full. Times are India time "HH:mm"; dates are "YYYY-MM-DD".
import type { Settings } from '@/lib/settings-schema'

export type Slot = { start: string; available: boolean }

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const
const IST_OFFSET_MS = 330 * 60 * 1000

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** The day's slots, in order. Nothing when the shop is closed or the date is blocked. */
export function daySlots(dateStr: string, hours: Settings['hours'], blocked: string[], bookedCounts: Record<string, number>): Slot[] {
  if (blocked.includes(dateStr)) return []
  const weekday = WEEKDAYS[new Date(`${dateStr}T00:00:00Z`).getUTCDay()]
  const day = weekday ? hours.week[weekday] : null
  if (!day) return []
  const slots: Slot[] = []
  // A slot must end by closing time.
  for (let m = minutes(day.open); m + hours.slotMinutes <= minutes(day.close); m += hours.slotMinutes) {
    const start = hhmm(m)
    slots.push({ start, available: (bookedCounts[start] ?? 0) < hours.perSlot })
  }
  return slots
}

/** The instant of an India date and time: "2026-12-07", "11:00" → 2026-12-07T05:30:00Z. */
export function istDateTime(dateStr: string, time: string): Date {
  return new Date(Date.parse(`${dateStr}T${time}:00Z`) - IST_OFFSET_MS)
}

/** The India "HH:mm" of an instant. */
export function istTimeOf(instant: Date): string {
  return new Date(instant.getTime() + IST_OFFSET_MS).toISOString().slice(11, 16)
}
