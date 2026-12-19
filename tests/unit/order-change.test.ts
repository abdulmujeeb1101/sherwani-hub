import { describe, expect, it } from 'vitest'
import { addToOutfit, adjustmentAllowed, effectiveItemPrice } from '@/lib/domain/order-change'
import type { ItemPrice } from '@/lib/domain/pricing'

const base: ItemPrice = {
  lines: [
    { kind: 'OUTFIT', label: 'Sherwani', amount: 3000000, taxClass: 'APPAREL' },
    { kind: 'ADDON', label: 'Mala', amount: 250000, taxClass: 'JEWELLERY' },
  ],
  total: 3250000,
  parts: { stitching: 1000000, fabric: 1500000, options: 500000, addOns: 250000, rush: 0 },
}

describe('effectiveItemPrice', () => {
  it('is the base price when nothing changed', () => {
    expect(effectiveItemPrice(base)).toEqual(base)
  })

  it('applies manual price changes to the outfit line and adds extras taxed like the outfit', () => {
    const p = effectiveItemPrice(base, [{ label: 'Extra border', amount: 300000 }], [{ amount: -200000, reason: 'Loyal family' }])!
    expect(p.lines[0]!.amount).toBe(2800000)
    expect(p.lines[2]).toEqual({ kind: 'ADDON', label: 'Extra border', amount: 300000, taxClass: 'APPAREL' })
    expect(p.total).toBe(3350000)
  })

  it('refuses to take the outfit line below zero', () => {
    expect(effectiveItemPrice(base, [], [{ amount: -3000100, reason: 'x' }])).toBeNull()
  })
})

describe('addToOutfit', () => {
  it('adds to the outfit line, the fabric part and the total', () => {
    const p = addToOutfit(base, 150000)
    expect(p.lines[0]!.amount).toBe(3150000)
    expect(p.total).toBe(3400000)
    expect(p.parts.fabric).toBe(1650000)
  })
})

describe('adjustmentAllowed', () => {
  it('lets sales give up to the limit off, never more and never a rise; the owner anything', () => {
    expect(adjustmentAllowed('SALES', -300000, [], 3000000, 10)).toBe(true)
    expect(adjustmentAllowed('SALES', -300100, [], 3000000, 10)).toBe(false)
    expect(adjustmentAllowed('SALES', 100000, [], 3000000, 10)).toBe(false)
    expect(adjustmentAllowed('TAILOR', -100, [], 3000000, 10)).toBe(false)
    expect(adjustmentAllowed('OWNER', -3000000, [], 3000000, 10)).toBe(true)
  })

  it('counts the discounts already given, so repeating small ones never beats the limit', () => {
    const earlier = [{ amount: -200000 }, { amount: 50000 }]
    expect(adjustmentAllowed('SALES', -100000, earlier, 3000000, 10)).toBe(true)
    expect(adjustmentAllowed('SALES', -100100, earlier, 3000000, 10)).toBe(false)
    expect(adjustmentAllowed('SALES', -300000, [{ amount: -300000 }], 3000000, 10)).toBe(false)
    expect(adjustmentAllowed('OWNER', -300000, [{ amount: -300000 }], 3000000, 10)).toBe(true)
  })
})
