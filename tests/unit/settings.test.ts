import { describe, expect, it } from 'vitest'
import { SettingsSchema } from '@/lib/settings-schema'

describe('settings defaults', () => {
  it('fills every default when nothing is stored', () => {
    const s = SettingsSchema.parse({})

    expect(s.payments).toEqual({ advancePercent: 50, minAdvance: 100000 })
    expect(s.gst.classes.JEWELLERY).toEqual({ hsn: '7117', rule: { kind: 'FLAT', rate: 300 } })
    expect(s.gst.classes.APPAREL.rule).toEqual({
      kind: 'THRESHOLD', low: 500, high: 1800, threshold: 250000,
    })
    expect(s.deadline.baseDays.SHERWANI).toBe(18)
    expect(s.deadline.embroideryExtraDays.HEAVY).toBe(7)
    expect(s.fabric.metresCm.BANDHGALA).toBe(325)
    expect(s.hours.week.sun).toBeNull()
    expect(s.hours.week.mon).toEqual({ open: '11:00', close: '20:00' })
    expect(s.groupTiers).toEqual([
      { minMembers: 4, percent: 5 },
      { minMembers: 8, percent: 10 },
    ])
    expect(s.shop.invoicePrefix).toBe('SH')
  })

  it('keeps the invoice prefix to 2 capital letters, so GST numbers stay within 16 characters', () => {
    // "SHR/2026-27/0001" (a receipt) is 16 characters.
    expect(SettingsSchema.safeParse({ shop: { invoicePrefix: 'AB' } }).success).toBe(true)
    expect(SettingsSchema.safeParse({ shop: { invoicePrefix: 'ABC' } }).success).toBe(false)
    expect(SettingsSchema.safeParse({ shop: { invoicePrefix: 'ab' } }).success).toBe(false)
  })

  it('keeps defaults for the fields a stored value leaves out', () => {
    const s = SettingsSchema.parse({ payments: { advancePercent: 40 } })

    expect(s.payments).toEqual({ advancePercent: 40, minAdvance: 100000 })
  })

  it('rejects an advance above 100%', () => {
    expect(() => SettingsSchema.parse({ payments: { advancePercent: 150 } })).toThrow()
  })

  it('rejects a closing time before the opening time', () => {
    expect(() =>
      SettingsSchema.parse({ hours: { week: { mon: { open: '20:00', close: '11:00' } } } }),
    ).toThrow()
  })
})
