// What happens to money when an order changes after the advance (design §5.7).
import { floorToRupee, percentOf, type Discount } from '@/lib/domain/discounts'
import type { PricedLine } from '@/lib/domain/gst'
import type { ItemPrice } from '@/lib/domain/pricing'

/**
 * Discounts for a changed order: percentage ones (coupon, group) are re-applied to the new
 * subtotal, within their cap; flat ones and redeemed points stay as they were.
 */
export function rediscount(before: Discount[], newSubtotal: number): Discount[] {
  return before.map((d) =>
    d.percent === undefined
      ? d
      : { ...d, amount: Math.min(floorToRupee(percentOf(newSubtotal, d.percent)), d.max ?? Infinity) },
  )
}

/** A rise goes onto the balance; a drop below what was paid becomes credit. */
export function settleChange(newTotal: number, amountPaid: number): { balance: number; credit: number } {
  return {
    balance: Math.max(0, newTotal - amountPaid),
    credit: Math.max(0, amountPaid - newTotal),
  }
}

export type Extra = { label: string; amount: number }
export type Adjustment = { amount: number; reason: string }

/**
 * An outfit's price after changes: its base price (from the studio or the quote), with manual
 * price changes applied to the outfit line and agreed extras as lines of their own (taxed like the
 * outfit). Null when the adjustments would take the outfit line below zero.
 */
export function effectiveItemPrice(base: ItemPrice, extras: readonly Extra[] = [], adjustments: readonly Adjustment[] = []): ItemPrice | null {
  const adjust = adjustments.reduce((s, a) => s + a.amount, 0)
  const outfitAt = base.lines.findIndex((l) => l.kind === 'OUTFIT')
  if (adjust !== 0 && outfitAt === -1) return null
  const lines: PricedLine[] = base.lines.map((l, i) => (i === outfitAt ? { ...l, amount: l.amount + adjust } : l))
  if (lines.some((l) => l.amount < 0)) return null
  const taxClass = (outfitAt === -1 ? base.lines[0]?.taxClass : base.lines[outfitAt]!.taxClass) ?? 'APPAREL'
  for (const e of extras) lines.push({ kind: 'ADDON', label: e.label, amount: e.amount, taxClass })
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0), parts: base.parts }
}

/** The base price with `delta` added to the outfit line (e.g. more fabric for a bigger size). */
export function addToOutfit(base: ItemPrice, delta: number): ItemPrice {
  if (delta === 0) return base
  const at = base.lines.findIndex((l) => l.kind === 'OUTFIT')
  if (at === -1) return base
  const lines = base.lines.map((l, i) => (i === at ? { ...l, amount: Math.max(0, l.amount + delta) } : l))
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0), parts: { ...base.parts, fabric: base.parts.fabric + delta } }
}

/**
 * Sales staff may bring the discounts on an outfit to at most `maxPercent` of its price before any
 * adjustment, counting the ones already given; the owner has no limit.
 */
export function adjustmentAllowed(
  role: 'OWNER' | 'SALES' | 'TAILOR',
  amount: number,
  earlier: readonly { amount: number }[],
  priceBefore: number,
  maxPercent: number,
): boolean {
  if (role === 'OWNER') return true
  if (role !== 'SALES' || amount > 0) return false
  const given = earlier.reduce((s, a) => s + Math.max(0, -a.amount), 0)
  return (given - amount) * 100 <= priceBefore * maxPercent
}
