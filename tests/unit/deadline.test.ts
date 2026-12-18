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
