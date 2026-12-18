// What happens to money when an order changes after the advance (design §5.7).
import { floorToRupee, percentOf, type Discount } from '@/lib/domain/discounts'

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
