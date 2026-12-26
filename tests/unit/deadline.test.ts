import { describe, expect, it } from 'vitest'
import { checkDeadline } from '@/lib/domain/deadline'
import { SettingsSchema } from '@/lib/settings-schema'

const { deadline, shipping } = SettingsSchema.parse({})
const heavySherwani = [{ garmentType: 'SHERWANI' as const, embroideryLevel: 'HEAVY' as const }]
const base = {
  today: '2026-12-01', eventDate: '2027-01-15', items: heavySherwani,
  courier: 'NONE' as const, rush: false, activeLoad: 46,
}

describe('checkDeadline', () => {
  it('is safe with plenty of time, counting the backlog over capacity', () => {
    // making 18 + 7 = 25 days; backlog ceil((46 − 40) / 3) = 2; trial buffer 2
    expect(checkDeadline(base, deadline, shipping)).toEqual({
      status: 'SAFE', readyDate: '2026-12-30', neededBy: '2027-01-12', makingDays: 25, backlogDays: 2,
    })
  })

  it('is tight when ready less than 3 days before it is needed', () => {
    const r = checkDeadline({ ...base, eventDate: '2027-01-03' }, deadline, shipping)
    expect(r).toMatchObject({ status: 'TIGHT', neededBy: '2026-12-31', readyDate: '2026-12-30' })
  })

  it('becomes safe again with rush (30% fewer making days, rounded up)', () => {
    const r = checkDeadline({ ...base, eventDate: '2027-01-03', rush: true }, deadline, shipping)
    // 25 × 0.7 = 17.5 → 18 days
    expect(r).toMatchObject({ status: 'SAFE', makingDays: 18, readyDate: '2026-12-23' })
  })

  it('rounds rush days without floating-point surprises', () => {
    const kurta = [{ garmentType: 'KURTA_SET' as const, embroideryLevel: 'ALL_OVER' as const }]
    // 10 + 10 = 20 days × 0.7 = 14 exactly
    expect(checkDeadline({ ...base, items: kurta, rush: true }, deadline, shipping).makingDays).toBe(14)
  })

  it('adds the extra days of the chosen options (e.g. an add-on that takes longer)', () => {
    const items = [{ garmentType: 'SHERWANI' as const, embroideryLevel: 'HEAVY' as const, extraDays: 3 }]
    // 18 + 7 + 3 = 28
    expect(checkDeadline({ ...base, items }, deadline, shipping).makingDays).toBe(28)
  })

  it("uses a style's own base days instead of the garment's, and never less than a day", () => {
    const items = [{ garmentType: 'SHERWANI' as const, embroideryLevel: 'HEAVY' as const, baseDays: 30 }]
    // 30 + 7 = 37
    expect(checkDeadline({ ...base, items }, deadline, shipping).makingDays).toBe(37)
    expect(checkDeadline({ ...base, items: [{ garmentType: 'SHERWANI' as const, embroideryLevel: 'NONE' as const, baseDays: -3 }] }, deadline, shipping).makingDays).toBe(1)
  })

  it("uses a quote's own making days as they are, rush or not, and the slowest item sets the pace", () => {
    const items = [{ makingDays: 40 }, ...heavySherwani]
    expect(checkDeadline({ ...base, items }, deadline, shipping).makingDays).toBe(40)
    // Rush shortens the designed sherwani (25 → 18), never the quoted outfit.
    expect(checkDeadline({ ...base, items, rush: true }, deadline, shipping).makingDays).toBe(40)
    expect(checkDeadline({ ...base, items: [{ makingDays: 10 }, ...heavySherwani], rush: true }, deadline, shipping).makingDays).toBe(18)
  })

  it('is not possible when the event is too soon', () => {
    expect(checkDeadline({ ...base, eventDate: '2026-12-20' }, deadline, shipping).status).toBe('NOT_POSSIBLE')
  })

  it('leaves time for an international courier', () => {
    const r = checkDeadline({ ...base, courier: 'INTL' }, deadline, shipping)
    // 15 Jan − 3 safety − 8 courier days
    expect(r.neededBy).toBe('2027-01-04')
  })

  it('uses the slowest item and no backlog under capacity', () => {
    const items = [
      { garmentType: 'NEHRU_JACKET' as const, embroideryLevel: 'NONE' as const },
      { garmentType: 'SUIT' as const, embroideryLevel: 'MINIMAL' as const },
    ]
    const r = checkDeadline({ ...base, items, activeLoad: 12 }, deadline, shipping)
    expect(r).toMatchObject({ makingDays: 16, backlogDays: 0, readyDate: '2026-12-19' })
  })
})
