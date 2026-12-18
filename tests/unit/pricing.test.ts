import { describe, expect, it } from 'vitest'
import { priceItem, type PricingInput } from '@/lib/domain/pricing'
import { DesignConfigSchema } from '@/lib/domain/types'
import { SettingsSchema } from '@/lib/settings-schema'

const settings = SettingsSchema.parse({})

const embroideryMedium = {
  groupCode: 'embroidery_level', code: 'MEDIUM', label: 'Medium embroidery', price: 450000, taxClass: null,
}
const goldButtons = {
  groupCode: 'buttons', code: 'GOLD', label: 'Gold metal buttons', price: 80000, taxClass: null,
}
const mojari = {
  groupCode: 'addons', code: 'MOJARI', label: 'Mojari', price: 250000, taxClass: 'FOOTWEAR' as const,
}

const sherwani: PricingInput = {
  garmentType: 'SHERWANI',
  stitchingPrice: 1400000,
  fabric: { pricePerMetre: 265000 },
  lengthCode: 'ANKLE',
  chestCm: 101.6,
  values: [embroideryMedium, goldButtons],
  rush: false,
}

describe('priceItem', () => {
  it('adds stitching, fabric for the length, and options into one outfit line', () => {
    const price = priceItem(sherwani, settings)
    // fabric: 3.00 m + 0.50 m for ankle length = 3.5 m × ₹2,650 = ₹9,275
    expect(price.parts.fabric).toBe(927500)
    expect(price.parts.options).toBe(530000)
    expect(price.total).toBe(2857500)
    expect(price.lines).toEqual([
      { kind: 'OUTFIT', label: 'Sherwani', amount: 2857500, taxClass: 'APPAREL' },
    ])
  })

  it('uses 15% more fabric above a 44-inch chest', () => {
    const price = priceItem({ ...sherwani, chestCm: 116.8 }, settings)
    // 927500 × 1.15 = 1066625 → rounded to the rupee
    expect(price.parts.fabric).toBe(1066600)
    expect(price.total).toBe(2996600)
  })

  it('does not add the size factor at exactly the limit', () => {
    const kurta: PricingInput = {
      garmentType: 'KURTA_SET', stitchingPrice: 500000, fabric: { pricePerMetre: 200000 },
      lengthCode: 'KNEE', values: [], rush: false,
    }
    expect(priceItem({ ...kurta, chestCm: 111.8 }, settings).parts.fabric).toBe(550000)
    expect(priceItem({ ...kurta, chestCm: 111.9 }, settings).parts.fabric).toBe(632500)
  })

  it('charges stitching only, taxed as a tailoring service, for the customer’s own fabric', () => {
    const price = priceItem({ ...sherwani, fabric: null }, settings)
    expect(price.parts.fabric).toBe(0)
    expect(price.total).toBe(1930000)
    expect(price.lines[0]).toMatchObject({ kind: 'OUTFIT', taxClass: 'TAILORING_SERVICE' })
  })

  it('puts an add-on on its own line with its own tax class', () => {
    const price = priceItem({ ...sherwani, values: [...sherwani.values, mojari] }, settings)
    expect(price.lines).toEqual([
      { kind: 'OUTFIT', label: 'Sherwani', amount: 2857500, taxClass: 'APPAREL' },
      { kind: 'ADDON', label: 'Mojari', amount: 250000, taxClass: 'FOOTWEAR' },
    ])
    expect(price.parts.addOns).toBe(250000)
    expect(price.total).toBe(3107500)
  })

  it('adds the 15% rush fee to the outfit line only', () => {
    const price = priceItem({ ...sherwani, rush: true, values: [...sherwani.values, mojari] }, settings)
    // 2857500 × 0.15 = 428625 → ₹4,286
    expect(price.parts.rush).toBe(428600)
    expect(price.lines[0]!.amount).toBe(3286100)
    expect(price.lines[1]!.amount).toBe(250000)
    expect(price.total).toBe(3536100)
  })
})

describe('DesignConfigSchema', () => {
  const valid = {
    garmentType: 'SHERWANI', fabric: { kind: 'OWN' }, options: { length: 'ANKLE' }, addOns: [],
  }

  it('accepts a minimal design', () => {
    expect(DesignConfigSchema.parse(valid).garmentType).toBe('SHERWANI')
  })

  it.each([
    ['a 4-letter monogram', { monogram: 'ABCD' }],
    ['a lowercase monogram', { monogram: 'ab' }],
    ['notes over 1000 characters', { notes: 'x'.repeat(1001) }],
    ['more than 5 reference photos', { referenceFileIds: ['1', '2', '3', '4', '5', '6'] }],
    ['an unknown garment type', { garmentType: 'LEHENGA' }],
  ])('rejects %s', (_name, patch) => {
    expect(DesignConfigSchema.safeParse({ ...valid, ...patch }).success).toBe(false)
  })
})
