// GST on prices that already include it (design §5.6). Rates are basis points: 500 = 5%.
// The shop's CA must confirm every rate and code; they all live in Settings.
import type { Settings, TaxRule } from '@/lib/settings-schema'
import type { LineKind, TaxClass } from '@/lib/domain/types'

export type PricedLine = { kind: LineKind; label: string; amount: number; taxClass: TaxClass }

export type TaxedLine = PricedLine & {
  hsn: string
  /** Value before tax. taxable + cgst + sgst + igst === amount. */
  taxable: number
  rateBp: number
  cgst: number
  sgst: number
  igst: number
}

export type TaxContext = {
  /** GST state code of the delivery address; null for pickup at the shop. */
  deliveryStateCode: string | null
  international: boolean
}

/** The rate for one piece. Threshold rules test the value before tax at the low rate. */
export function rateFor(amountInclusive: number, rule: TaxRule): number {
  if (rule.kind === 'FLAT') return rule.rate
  const taxableAtLow = Math.round((amountInclusive * 10000) / (10000 + rule.low))
  return taxableAtLow <= rule.threshold ? rule.low : rule.high
}

/** Splits each GST-inclusive line into taxable value and CGST + SGST, or IGST. */
export function taxLines(
  lines: PricedLine[],
  ctx: TaxContext,
  gst: Settings['gst'],
  shopStateCode: string,
): TaxedLine[] {
  const zeroRated = !gst.registered || (ctx.international && gst.exportZeroRated)
  const intraState =
    !ctx.international && (ctx.deliveryStateCode === null || ctx.deliveryStateCode === shopStateCode)

  return lines.map((line) => {
    const cls = gst.classes[line.taxClass]
    const rateBp = zeroRated ? 0 : rateFor(line.amount, cls.rule)
    const taxable = Math.round((line.amount * 10000) / (10000 + rateBp))
    const tax = line.amount - taxable
    const cgst = intraState ? Math.floor(tax / 2) : 0
    const sgst = intraState ? tax - cgst : 0
    const igst = intraState ? 0 : tax
    return { ...line, hsn: cls.hsn, taxable, rateBp, cgst, sgst, igst }
  })
}
