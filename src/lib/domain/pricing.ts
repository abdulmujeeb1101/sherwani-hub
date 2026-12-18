// The price of one designed outfit (design §5.13 "Pricing formula"). All amounts are paise and
// include GST; each line is rounded to the rupee. The server is the only place this runs for real.
import type { Settings } from '@/lib/settings-schema'
import { GARMENT_LABELS, type GarmentType, type TaxClass } from '@/lib/domain/types'
import type { PricedLine } from '@/lib/domain/gst'
import { roundToRupee } from '@/lib/money'

export type PricedValue = {
  groupCode: string
  code: string
  label: string
  price: number
  /** Null for options that are part of the outfit; set for add-ons (their own line). */
  taxClass: TaxClass | null
}

export type PricingInput = {
  garmentType: GarmentType
  stitchingPrice: number
  /** Null when the customer brings their own fabric (stitching only). */
  fabric: { pricePerMetre: number } | null
  lengthCode?: string
  chestCm?: number
  values: PricedValue[]
  rush: boolean
}

export type ItemPrice = {
  lines: PricedLine[]
  total: number
  parts: { stitching: number; fabric: number; options: number; addOns: number; rush: number }
}

export function priceItem(input: PricingInput, s: Pick<Settings, 'fabric' | 'deadline'>): ItemPrice {
  const fabric = input.fabric ? fabricCost(input.fabric.pricePerMetre, input, s.fabric) : 0
  const options = sum(input.values.filter((v) => v.taxClass === null).map((v) => v.price))
  const outfitBeforeRush = input.stitchingPrice + fabric + options
  // Whole-rupee rounding with integers: paise × percent / 100, then to the rupee.
  const rush = input.rush ? Math.round((outfitBeforeRush * s.deadline.rushPercent) / 10000) * 100 : 0

  const addOnValues = input.values.filter((v) => v.taxClass !== null)
  const lines: PricedLine[] = [
    {
      kind: 'OUTFIT',
      label: GARMENT_LABELS[input.garmentType],
      amount: roundToRupee(outfitBeforeRush + rush),
      taxClass: input.fabric ? 'APPAREL' : 'TAILORING_SERVICE',
    },
    ...addOnValues.map((v) => ({
      kind: 'ADDON' as const,
      label: v.label,
      amount: roundToRupee(v.price),
      taxClass: v.taxClass as TaxClass,
    })),
  ]

  return {
    lines,
    total: sum(lines.map((l) => l.amount)),
    parts: {
      stitching: input.stitchingPrice,
      fabric,
      options,
      addOns: sum(addOnValues.map((v) => v.price)),
      rush,
    },
  }
}

/** Price per metre × metres for this garment and length, × the size factor above the chest limit. */
function fabricCost(pricePerMetre: number, input: PricingInput, f: Settings['fabric']): number {
  const extraCm = input.lengthCode ? (f.extraLengthCm[input.lengthCode] ?? 0) : 0
  const cm = f.metresCm[input.garmentType] + extraCm
  const big = input.chestCm !== undefined && input.chestCm > f.sizeFactorAboveChestCm
  const factorBp = big ? Math.round(f.sizeFactor * 10000) : 10000
  // paise/m × cm × factorBp / (100 cm/m × 10000 bp) gives paise; / 100 more gives rupees.
  // Integer maths, rounded once to the rupee, so no floating-point drift.
  return Math.round((pricePerMetre * cm * factorBp) / 100_000_000) * 100
}

function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0)
}
