import { describe, expect, it } from 'vitest'
import {
  allocate,
  evaluateCoupon,
  groupDiscountPercent,
  maxPointsRedeemable,
  type CouponRule,
} from '@/lib/domain/discounts'
import { rediscount, settleChange } from '@/lib/domain/order-change'
import { SettingsSchema } from '@/lib/settings-schema'

const { loyalty, groupTiers } = SettingsSchema.parse({})
const now = new Date('2026-12-01T10:00:00Z')

const coupon = (patch: Partial<CouponRule>): CouponRule => ({
  kind: 'PERCENT', value: 10, minOrder: 0, firstOrderOnly: false, active: true, ...patch,
})
const ctx = { subtotal: 2857500, now, isFirstOrder: true, usedByCustomer: 0, usedTotal: 0 }

describe('evaluateCoupon', () => {
  it('caps a percentage coupon at its maximum', () => {
    expect(evaluateCoupon(coupon({ maxDiscount: 200000 }), ctx)).toEqual({ ok: true, amount: 200000 })
  })

  it('floors a percentage coupon to the rupee', () => {
    // 10% of ₹28,575 = ₹2,857.50 → ₹2,857
    expect(evaluateCoupon(coupon({}), ctx)).toEqual({ ok: true, amount: 285700 })
  })

  it('never gives more than the order is worth', () => {
    expect(evaluateCoupon(coupon({ kind: 'FLAT', value: 5000000 }), ctx)).toEqual({
      ok: true, amount: 2857500,
    })
  })

  it.each([
    ['INACTIVE', coupon({ active: false }), ctx],
    ['NOT_STARTED', coupon({ startsAt: new Date('2026-12-02T00:00:00Z') }), ctx],
    ['EXPIRED', coupon({ endsAt: new Date('2026-11-30T23:59:59Z') }), ctx],
    ['MIN_ORDER', coupon({ kind: 'FLAT', value: 100000, minOrder: 2000000 }), { ...ctx, subtotal: 1500000 }],
    ['FIRST_ORDER_ONLY', coupon({ firstOrderOnly: true }), { ...ctx, isFirstOrder: false }],
    ['USED_UP', coupon({ usageLimit: 5 }), { ...ctx, usedTotal: 5 }],
    ['CUSTOMER_LIMIT', coupon({ perCustomerLimit: 1 }), { ...ctx, usedByCustomer: 1 }],
  ] as const)('refuses with %s', (reason, rule, context) => {
    expect(evaluateCoupon(rule, context)).toEqual({ ok: false, reason })
  })
})

describe('groupDiscountPercent', () => {
  it.each([
    [3, 0],
    [4, 5],
    [7, 5],
    [8, 10],
    [20, 10],
  ])('%i ready members → %i%%', (members, percent) => {
    expect(groupDiscountPercent(members, groupTiers)).toBe(percent)
  })
})

describe('maxPointsRedeemable', () => {
  it('lets points cover at most 10% of the order', () => {
    // 10% of ₹28,575 = ₹2,857.50 → 2,857 points of ₹1
    expect(maxPointsRedeemable(5000, 2857500, loyalty)).toBe(2857)
  })

  it('never exceeds the points the customer has', () => {
    expect(maxPointsRedeemable(300, 2857500, loyalty)).toBe(300)
  })
})

describe('allocate', () => {
  it('spreads a discount in proportion, in whole rupees, summing exactly', () => {
    expect(allocate([100000, 200000, 300000], 10000)).toEqual([1700, 3300, 5000])
  })

  it('gives the leftover rupee to the largest remainder', () => {
    // ₹2,000 over ₹28,575 and ₹2,500 → 1839.13 and 160.90 → 1839 and 161
    expect(allocate([2857500, 250000], 200000)).toEqual([183900, 16100])
  })

  it('never takes more than the lines are worth', () => {
    expect(allocate([50000, 50000], 500000)).toEqual([50000, 50000])
  })

  it('returns zeros when there is nothing to discount', () => {
    expect(allocate([0, 0], 10000)).toEqual([0, 0])
    expect(allocate([100000], 0)).toEqual([0])
  })
})

describe('rediscount', () => {
  it('re-applies a percentage coupon to the new subtotal and keeps flat amounts', () => {
    const before = [
      { kind: 'COUPON' as const, label: 'WED10', percent: 10, amount: 285700 },
      { kind: 'POINTS' as const, label: 'Points', amount: 100000 },
    ]
    expect(rediscount(before, 2600000)).toEqual([
      { kind: 'COUPON', label: 'WED10', percent: 10, amount: 260000 },
      { kind: 'POINTS', label: 'Points', amount: 100000 },
    ])
  })

  it('keeps a percentage coupon under its maximum', () => {
    const before = [{ kind: 'COUPON' as const, label: 'BIG', percent: 20, max: 300000, amount: 300000 }]
    expect(rediscount(before, 3600000)[0]!.amount).toBe(300000)
  })
})

describe('settleChange', () => {
  it('adds a price rise to the balance', () => {
    expect(settleChange(2600000, 1428800)).toEqual({ balance: 1171200, credit: 0 })
  })

  it('turns a drop below what was paid into credit', () => {
    expect(settleChange(1200000, 1428800)).toEqual({ balance: 0, credit: 228800 })
  })
})
