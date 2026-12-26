// Can the order be ready before the event? (design §5.13, "Deadline check")
import type { Settings } from '@/lib/settings-schema'
import type { EmbroideryLevel, GarmentType } from '@/lib/domain/types'
import { addDays, diffDays } from '@/lib/dates'

export type DeadlineStatus = 'SAFE' | 'TIGHT' | 'NOT_POSSIBLE'

export type DeadlineResult = {
  status: DeadlineStatus
  readyDate: string
  neededBy: string
  makingDays: number
  backlogDays: number
}

/**
 * One outfit: a designed one (garment, embroidery, and the extra days of its chosen options), or a
 * quoted one, whose making days staff set (used as they are: rush doesn't shorten them).
 */
export type DeadlineItem =
  | {
      garmentType: GarmentType
      embroideryLevel: EmbroideryLevel
      extraDays?: number
      /** A style's own base days, in place of the garment's usual ones. */
      baseDays?: number
    }
  | { makingDays: number }

export function checkDeadline(
  i: {
    /** India-time calendar dates, "YYYY-MM-DD". */
    today: string
    eventDate: string
    items: DeadlineItem[]
    courier: 'NONE' | 'IN' | 'INTL'
    rush: boolean
    /** Items in production now (alteration jobs count as a fraction). */
    activeLoad: number
  },
  d: Settings['deadline'],
  ship: Settings['shipping'],
): DeadlineResult {
  // The tiny epsilon stops float noise (20 × 0.7 = 14.000000000000002) adding a day.
  const rushed = (days: number) => (i.rush ? Math.ceil(days * (1 - d.rushReduction) - 1e-9) : days)
  const daysFor = (it: DeadlineItem) =>
    'makingDays' in it
      ? it.makingDays
      : rushed(Math.max(1, (it.baseDays ?? d.baseDays[it.garmentType]) + d.embroideryExtraDays[it.embroideryLevel] + (it.extraDays ?? 0)))
  // Outfits are made side by side, so the slowest one sets the ready date.
  const makingDays = Math.max(0, ...i.items.map(daysFor))
  const backlogDays = Math.max(0, Math.ceil((i.activeLoad - d.capacityItems) / d.itemsPerDay - 1e-9))

  const readyDate = addDays(i.today, backlogDays + makingDays + d.trialBufferDays)
  const courierDays = i.courier === 'IN' ? ship.courierDays.in : i.courier === 'INTL' ? ship.courierDays.intl : 0
  const neededBy = addDays(i.eventDate, -(d.safetyDays + courierDays))

  const spare = diffDays(readyDate, neededBy)
  const status: DeadlineStatus = spare >= 3 ? 'SAFE' : spare >= 0 ? 'TIGHT' : 'NOT_POSSIBLE'
  return { status, readyDate, neededBy, makingDays, backlogDays }
}
