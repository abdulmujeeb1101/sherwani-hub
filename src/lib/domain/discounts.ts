// Coupons, group discounts, loyalty points, and spreading a discount across tax lines.
// Every discount is a whole number of rupees, so lines stay rupee-rounded.
import type { Settings } from '@/lib/settings-schema'

export type DiscountKind = 'COUPON' | 'GROUP' | 'POINTS' | 'REFERRAL'

export type Discount = {
  kind: DiscountKind
  label: string
  amount: number
  /** Set for percentage discounts, so a changed order can re-apply them. */
  percent?: number
  /** Cap for a percentage discount, in paise. */
  max?: number
}

/** The fields of a Coupon row that decide whether and how much it applies. */
export type CouponRule = {
  kind: 'PERCENT' | 'FLAT'
  value: number
  minOrder: number
  maxDiscount?: number | null
  startsAt?: Date | null
  endsAt?: Date | null
  usageLimit?: number | null
  perCustomerLimit?: number | null
  firstOrderOnly: boolean
  active: boolean
}

export type CouponRefusal =
  | 'INACTIVE'
  | 'NOT_STARTED'
  | 'EXPIRED'
  | 'MIN_ORDER'
  | 'FIRST_ORDER_ONLY'
  | 'USED_UP'
  | 'CUSTOMER_LIMIT'

export function evaluateCoupon(
  c: CouponRule,
  ctx: { subtotal: number; now: Date; isFirstOrder: boolean; usedByCustomer: number; usedTotal: number },
): { ok: true; amount: number } | { ok: false; reason: CouponRefusal } {
  if (!c.active) return { ok: false, reason: 'INACTIVE' }
  if (c.startsAt && ctx.now < c.startsAt) return { ok: false, reason: 'NOT_STARTED' }
  if (c.endsAt && ctx.now > c.endsAt) return { ok: false, reason: 'EXPIRED' }
  if (ctx.subtotal < c.minOrder) return { ok: false, reason: 'MIN_ORDER' }
  if (c.firstOrderOnly && !ctx.isFirstOrder) return { ok: false, reason: 'FIRST_ORDER_ONLY' }
  if (c.usageLimit != null && ctx.usedTotal >= c.usageLimit) return { ok: false, reason: 'USED_UP' }
  if (c.perCustomerLimit != null && ctx.usedByCustomer >= c.perCustomerLimit) {
    return { ok: false, reason: 'CUSTOMER_LIMIT' }
  }

  const raw =
    c.kind === 'PERCENT'
      ? Math.min(percentOf(ctx.subtotal, c.value), c.maxDiscount ?? Infinity)
      : c.value
  return { ok: true, amount: Math.min(floorToRupee(raw), ctx.subtotal) }
}

/** The best tier the group qualifies for, in percent (0 when none). */
export function groupDiscountPercent(
  readyMembers: number,
  tiers: Settings['groupTiers'],
): number {
  return tiers.reduce((best, t) => (readyMembers >= t.minMembers ? Math.max(best, t.percent) : best), 0)
}

/** Points the customer may spend on this order: their balance, up to the per-order cap. */
export function maxPointsRedeemable(
  balance: number,
  orderTotal: number,
  l: Settings['loyalty'],
): number {
  const capPaise = Math.floor((orderTotal * l.maxRedeemPercent) / 100)
  return Math.max(0, Math.min(balance, Math.floor(capPaise / l.pointValue)))
}

/**
 * Spreads `discount` over `amounts` in proportion, in whole rupees, summing exactly to the
 * discount (rounded to the rupee and capped at the total). Leftover rupees go to the largest
 * remainders; ties go to the earlier line.
 */
export function allocate(amounts: number[], discount: number): number[] {
  const rupees = amounts.map((a) => a / 100)
  const total = rupees.reduce((s, r) => s + r, 0)
  const target = Math.min(Math.round(discount / 100), Math.floor(total))
  if (total <= 0 || target <= 0) return amounts.map(() => 0)

  const exact = rupees.map((r) => (target * r) / total)
  const shares = exact.map(Math.floor)
  let left = target - shares.reduce((s, v) => s + v, 0)
  const byRemainder = exact
    .map((e, i) => ({ i, rem: e - Math.floor(e) }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i)
  for (const { i } of byRemainder) {
    if (left <= 0) break
    shares[i]! += 1
    left -= 1
  }
  return shares.map((s) => s * 100)
}

/** `percent`% of `paise`, as exact paise (may be fractional; callers round). */
export function percentOf(paise: number, percent: number): number {
  return (paise * percent) / 100
}

export function floorToRupee(paise: number): number {
  return Math.floor(paise / 100) * 100
}
