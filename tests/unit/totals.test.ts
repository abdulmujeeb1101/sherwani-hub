import { describe, expect, it } from 'vitest'
import { computeOrderTotals } from '@/lib/domain/totals'
import type { ItemPrice } from '@/lib/domain/pricing'
import { SettingsSchema } from '@/lib/settings-schema'

const settings = SettingsSchema.parse({})
const pickup = { deliveryStateCode: null, international: false }

const sherwani: ItemPrice = {
  lines: [{ kind: 'OUTFIT', label: 'Sherwani', amount: 2857500, taxClass: 'APPAREL' }],
  total: 2857500,
  parts: { stitching: 1400000, fabric: 927500, options: 530000, addOns: 0, rush: 0 },
}
const sherwaniWithMojari: ItemPrice = {
  lines: [
    { kind: 'OUTFIT', label: 'Sherwani', amount: 2857500, taxClass: 'APPAREL' },
    { kind: 'ADDON', label: 'Mojari', amount: 250000, taxClass: 'FOOTWEAR' },
  ],
  total: 3107500,
  parts: { stitching: 1400000, fabric: 927500, options: 530000, addOns: 250000, rush: 0 },
}

describe('computeOrderTotals', () => {
  it('asks for a 50% advance, rounded up to the rupee', () => {
    const t = computeOrderTotals({ items: [sherwani], discounts: [], shipping: 0, ctx: pickup, settings })
    expect(t.subtotal).toBe(2857500)
    expect(t.total).toBe(2857500)
    // 50% = 1428750 → ₹14,288
    expect(t.advanceDue).toBe(1428800)
    expect(t.lines).toHaveLength(1)
  })

  it('reports tax that adds back up to every line', () => {
    const t = computeOrderTotals({
      items: [sherwaniWithMojari], discounts: [], shipping: 25000,
      ctx: { deliveryStateCode: '27', international: false }, settings,
    })
    for (const l of t.lines) expect(l.taxable + l.cgst + l.sgst + l.igst).toBe(l.amount)
    expect(t.taxTotal).toBe(t.lines.reduce((s, l) => s + l.cgst + l.sgst + l.igst, 0))
  })

  it('spreads discounts across the outfit lines before tax, not over shipping', () => {
    const t = computeOrderTotals({
      items: [sherwaniWithMojari],
      discounts: [{ kind: 'COUPON', label: 'WED2000', amount: 200000 }],
      shipping: 25000,
      ctx: { deliveryStateCode: '27', international: false },
      settings,
    })
    expect(t.discountTotal).toBe(200000)
    expect(t.lines.map((l) => [l.label, l.amount])).toEqual([
      ['Sherwani', 2673600],
      ['Mojari', 233900],
      ['Delivery', 25000],
    ])
    expect(t.total).toBe(2932500)
    // 50% of ₹29,325 = ₹14,662.50 → ₹14,663
    expect(t.advanceDue).toBe(1466300)
  })

  it('asks for at least the minimum advance, but never more than the total', () => {
    const small = (amount: number): ItemPrice => ({
      lines: [{ kind: 'OUTFIT', label: 'Nehru jacket', amount, taxClass: 'APPAREL' }],
      total: amount,
      parts: { stitching: amount, fabric: 0, options: 0, addOns: 0, rush: 0 },
    })
    const base = { discounts: [], shipping: 0, ctx: pickup, settings }
    expect(computeOrderTotals({ ...base, items: [small(150000)] }).advanceDue).toBe(100000)
    expect(computeOrderTotals({ ...base, items: [small(80000)] }).advanceDue).toBe(80000)
  })

  it('takes the full amount when the advance is set to 100%', () => {
    const t = computeOrderTotals({
      items: [sherwani], discounts: [], shipping: 0, ctx: pickup, settings, advancePercent: 100,
    })
    expect(t.advanceDue).toBe(2857500)
  })
})
