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

export function checkDeadline(
  i: {
    /** India-time calendar dates, "YYYY-MM-DD". */
    today: string
    eventDate: string
    items: { garmentType: GarmentType; embroideryLevel: EmbroideryLevel }[]
    courier: 'NONE' | 'IN' | 'INTL'
    rush: boolean
    /** Items in production now (alteration jobs count as a fraction). */
    activeLoad: number
  },
  d: Settings['deadline'],
  ship: Settings['shipping'],
): DeadlineResult {
  const slowest = Math.max(0, ...i.items.map((it) => d.baseDays[it.garmentType] + d.embroideryExtraDays[it.embroideryLevel]))
  // The tiny epsilon stops float noise (20 × 0.7 = 14.000000000000002) adding a day.
  const makingDays = i.rush ? Math.ceil(slowest * (1 - d.rushReduction) - 1e-9) : slowest
  const backlogDays = Math.max(0, Math.ceil((i.activeLoad - d.capacityItems) / d.itemsPerDay - 1e-9))

  const readyDate = addDays(i.today, backlogDays + makingDays + d.trialBufferDays)
  const courierDays = i.courier === 'IN' ? ship.courierDays.in : i.courier === 'INTL' ? ship.courierDays.intl : 0
  const neededBy = addDays(i.eventDate, -(d.safetyDays + courierDays))

  const spare = diffDays(readyDate, neededBy)
  const status: DeadlineStatus = spare >= 3 ? 'SAFE' : spare >= 0 ? 'TIGHT' : 'NOT_POSSIBLE'
  return { status, readyDate, neededBy, makingDays, backlogDays }
}
