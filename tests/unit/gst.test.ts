import { describe, expect, it } from 'vitest'
import { rateFor, taxLines } from '@/lib/domain/gst'
import { SettingsSchema } from '@/lib/settings-schema'

const defaults = SettingsSchema.parse({})
const gst = defaults.gst
const APPAREL = gst.classes.APPAREL.rule
const SHOP_STATE = '29'
const pickup = { deliveryStateCode: null, international: false }

describe('rateFor', () => {
  it('uses 5% while the taxable value per piece stays within ₹2,500', () => {
    // 262500 / 1.05 = 250000 → exactly the limit
    expect(rateFor(262500, APPAREL)).toBe(500)
  })

  it('uses 18% once the taxable value passes ₹2,500', () => {
    // 262600 / 1.05 = 250095 → over the limit
    expect(rateFor(262600, APPAREL)).toBe(1800)
  })

  it('uses the flat rate for flat classes', () => {
    expect(rateFor(999999, { kind: 'FLAT', rate: 300 })).toBe(300)
  })
})

describe('taxLines', () => {
  it('splits 5% into CGST and SGST for a pickup', () => {
    const [line] = taxLines(
      [{ kind: 'OUTFIT', label: 'Kurta set', amount: 262500, taxClass: 'APPAREL' }],
      pickup, gst, SHOP_STATE,
    )
    expect(line).toMatchObject({
      hsn: '6203', rateBp: 500, taxable: 250000, cgst: 6250, sgst: 6250, igst: 0,
    })
  })

  it('charges IGST at 18% when delivered to another state', () => {
    const [line] = taxLines(
      [{ kind: 'OUTFIT', label: 'Sherwani', amount: 262600, taxClass: 'APPAREL' }],
      { deliveryStateCode: '27', international: false }, gst, SHOP_STATE,
    )
    // 262600 / 1.18 = 222542.37 → 222542; tax = 40058
    expect(line).toMatchObject({ rateBp: 1800, taxable: 222542, cgst: 0, sgst: 0, igst: 40058 })
  })

  it('charges CGST and SGST when delivered inside the shop state', () => {
    const [line] = taxLines(
      [{ kind: 'OUTFIT', label: 'Sherwani', amount: 262600, taxClass: 'APPAREL' }],
      { deliveryStateCode: '29', international: false }, gst, SHOP_STATE,
    )
    expect(line).toMatchObject({ taxable: 222542, cgst: 20029, sgst: 20029, igst: 0 })
  })

  it('taxes jewellery at 3%', () => {
    const [line] = taxLines(
      [{ kind: 'ADDON', label: 'Mala', amount: 103000, taxClass: 'JEWELLERY' }],
      pickup, gst, SHOP_STATE,
    )
    expect(line).toMatchObject({ hsn: '7117', rateBp: 300, taxable: 100000, cgst: 1500, sgst: 1500 })
  })

  it('gives the odd paise of an odd tax to SGST', () => {
    // 262521 / 1.05 = 250020 → tax 12501
    const [line] = taxLines(
      [{ kind: 'OUTFIT', label: 'Stitching only', amount: 262521, taxClass: 'TAILORING_SERVICE' }],
      pickup, gst, SHOP_STATE,
    )
    expect(line).toMatchObject({ taxable: 250020, cgst: 6250, sgst: 6251, igst: 0 })
  })

  it('charges IGST on orders shipped abroad by default', () => {
    const [line] = taxLines(
      [{ kind: 'OUTFIT', label: 'Sherwani', amount: 262500, taxClass: 'APPAREL' }],
      { deliveryStateCode: null, international: true }, gst, SHOP_STATE,
    )
    expect(line).toMatchObject({ rateBp: 500, taxable: 250000, igst: 12500, cgst: 0, sgst: 0 })
  })

  it('charges no GST on exports when the shop marks them zero-rated', () => {
    const [line] = taxLines(
      [{ kind: 'OUTFIT', label: 'Sherwani', amount: 262600, taxClass: 'APPAREL' }],
      { deliveryStateCode: null, international: true },
      { ...gst, exportZeroRated: true }, SHOP_STATE,
    )
    expect(line).toMatchObject({ rateBp: 0, taxable: 262600, cgst: 0, sgst: 0, igst: 0 })
  })

  it('charges no GST when the shop is not GST-registered', () => {
    const [line] = taxLines(
      [{ kind: 'OUTFIT', label: 'Sherwani', amount: 262600, taxClass: 'APPAREL' }],
      pickup, { ...gst, registered: false }, SHOP_STATE,
    )
    expect(line).toMatchObject({ rateBp: 0, taxable: 262600, cgst: 0, sgst: 0, igst: 0 })
  })

  it('always adds back up to the amount on every line', () => {
    const lines = taxLines(
      [
        { kind: 'OUTFIT', label: 'Sherwani', amount: 2857500, taxClass: 'APPAREL' },
        { kind: 'ADDON', label: 'Mojari', amount: 250100, taxClass: 'FOOTWEAR' },
        { kind: 'ADDON', label: 'Brooch', amount: 77700, taxClass: 'JEWELLERY' },
        { kind: 'SHIPPING', label: 'Delivery', amount: 25000, taxClass: 'SHIPPING' },
      ],
      { deliveryStateCode: '27', international: false }, gst, SHOP_STATE,
    )
    for (const l of lines) expect(l.taxable + l.cgst + l.sgst + l.igst).toBe(l.amount)
  })
})
