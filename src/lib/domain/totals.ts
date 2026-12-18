// The totals of a whole order: discounts spread over the outfit lines, shipping, GST, and the
// advance to pay now.
import type { Settings } from '@/lib/settings-schema'
import { allocate, type Discount } from '@/lib/domain/discounts'
import { taxLines, type PricedLine, type TaxContext, type TaxedLine } from '@/lib/domain/gst'
import type { ItemPrice } from '@/lib/domain/pricing'

export type OrderTotals = {
  lines: TaxedLine[]
  subtotal: number
  discountTotal: number
  shippingTotal: number
  taxTotal: number
  total: number
  advanceDue: number
}

export function computeOrderTotals(input: {
  items: ItemPrice[]
  discounts: Discount[]
  shipping: number
  ctx: TaxContext
  settings: Pick<Settings, 'gst' | 'payments' | 'shop'>
  /** Overrides settings.payments.advancePercent (e.g. 100 for gift cards). */
  advancePercent?: number
}): OrderTotals {
  const goods = input.items.flatMap((i) => i.lines)
  const subtotal = goods.reduce((s, l) => s + l.amount, 0)
  const wanted = input.discounts.reduce((s, d) => s + d.amount, 0)
  const shares = allocate(
    goods.map((l) => l.amount),
    wanted,
  )
  const discountTotal = shares.reduce((s, v) => s + v, 0)

  const lines: PricedLine[] = goods.map((l, i) => ({ ...l, amount: l.amount - shares[i]! }))
  if (input.shipping > 0) {
    lines.push({ kind: 'SHIPPING', label: 'Delivery', amount: input.shipping, taxClass: 'SHIPPING' })
  }

  const taxed = taxLines(lines, input.ctx, input.settings.gst, input.settings.shop.stateCode)
  const taxTotal = taxed.reduce((s, l) => s + l.cgst + l.sgst + l.igst, 0)
  const total = subtotal - discountTotal + input.shipping

  const percent = input.advancePercent ?? input.settings.payments.advancePercent
  const byPercent = Math.ceil((total * percent) / 100 / 100) * 100
  const advanceDue = Math.min(total, Math.max(input.settings.payments.minAdvance, byPercent))

  return {
    lines: taxed,
    subtotal,
    discountTotal,
    shippingTotal: input.shipping,
    taxTotal,
    total,
    advanceDue,
  }
}
