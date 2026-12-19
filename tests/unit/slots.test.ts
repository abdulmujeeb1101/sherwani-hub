import { describe, expect, it } from 'vitest'
import { daySlots, istDateTime, istTimeOf } from '@/lib/domain/slots'
import { SettingsSchema } from '@/lib/settings-schema'

const hours = SettingsSchema.parse({}).hours

describe('daySlots', () => {
  it('gives 18 half-hour slots on a Monday from 11:00 to 20:00', () => {
    const slots = daySlots('2026-12-07', hours, [], {})
    expect(slots).toHaveLength(18)
    expect(slots[0]).toEqual({ start: '11:00', available: true })
    expect(slots.at(-1)).toEqual({ start: '19:30', available: true })
  })

  it('gives nothing on a Sunday (closed) or a blocked date', () => {
    expect(daySlots('2026-12-06', hours, [], {})).toEqual([])
    expect(daySlots('2026-12-07', hours, ['2026-12-07'], {})).toEqual([])
  })

  it('marks a slot full once it has as many bookings as people per slot', () => {
    const slots = daySlots('2026-12-07', hours, [], { '11:00': 2, '11:30': 1 })
    expect(slots[0]).toEqual({ start: '11:00', available: false })
    expect(slots[1]).toEqual({ start: '11:30', available: true })
  })
})

describe('India time', () => {
  it('takes a date and time as India time (Review Focus 4)', () => {
    expect(istDateTime('2026-12-07', '11:00').toISOString()).toBe('2026-12-07T05:30:00.000Z')
    expect(istTimeOf(new Date('2026-12-07T05:30:00.000Z'))).toBe('11:00')
  })
})
