import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { addItem } from '@/lib/data/cart'
import { getStyle, selectedValues } from '@/lib/data/catalog'
import { activeLoad } from '@/lib/data/load'
import { getSavedDesign, loadStudioCatalog, quoteDesign, saveDesignFor, type QuoteDesignOptions } from '@/lib/data/studio'
import { addDays, istDate } from '@/lib/dates'
import { priceItem } from '@/lib/domain/pricing'
import { getSettings } from '@/lib/settings'
import { seed } from '../../prisma/seed-data'
import { newCustomer, newOrder, styleDesign } from './helpers'

beforeAll(async () => {
  await seed(db, { log: () => {} })
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

/** The error messages for a design that should be refused. */
async function errorsOf(design: unknown, opts?: QuoteDesignOptions): Promise<Record<string, string>> {
  const q = await quoteDesign(design, opts)
  if (q.ok) throw new Error(`expected the design to be refused, but it was priced at ${q.price.total}`)
  return q.errors
}

const daysFromToday = (n: number) => addDays(istDate(new Date()), n)

describe('quoteDesign', () => {
  it("prices a style's own design at its 'from' price", async () => {
    const q = await quoteDesign(await styleDesign('emerald-zardosi-sherwani'))
    expect(q.ok && q.price.total).toBe(4190000)
    expect(q.ok && q.title).toBe('Emerald Zardosi Sherwani')
  })

  it('gives the same price as priceItem on the same inputs (big chest, rush, add-on, monogram)', async () => {
    const design = { ...(await styleDesign('emerald-zardosi-sherwani')), addOns: ['SAFA'], monogram: 'AM' }
    const [style, groups, settings] = await Promise.all([
      db.style.findUniqueOrThrow({ where: { slug: 'emerald-zardosi-sherwani' }, include: { defaultFabric: true } }),
      db.optionGroup.findMany({ include: { values: true } }),
      getSettings(),
    ])
    const expected = priceItem(
      {
        garmentType: 'SHERWANI',
        stitchingPrice: style.stitchingPrice,
        fabric: { pricePerMetre: style.defaultFabric!.pricePerMetre },
        lengthCode: 'ANKLE',
        chestCm: 120,
        values: [...selectedValues(design.options, groups), ...selectedValues({ addons: ['SAFA'], monogram: 'YES' }, groups)],
        rush: true,
      },
      settings,
    )
    expect(expected.lines.map((l) => l.kind)).toEqual(['OUTFIT', 'ADDON'])

    const q = await quoteDesign(design, { chestCm: 120, rush: true })
    expect(q.ok && q.price).toEqual(expected)
  })

  it('refuses a collar the garment does not have', async () => {
    const d = await styleDesign('emerald-zardosi-sherwani')
    expect((await errorsOf({ ...d, options: { ...d.options, collar: 'NOTCH' } })).collar).toMatch(/notch/i)
  })

  it('asks for a required choice that is missing', async () => {
    const d = await styleDesign('emerald-zardosi-sherwani')
    const options = { ...d.options }
    delete options.length
    expect((await errorsOf({ ...d, options })).length).toMatch(/length/i)
  })

  it('never charges embroidery details on a plain outfit', async () => {
    const d = await styleDesign('white-linen-kurta')
    const plain = await quoteDesign(d)
    const withZardosi = await quoteDesign({ ...d, options: { ...d.options, embroidery_type: 'ZARDOSI' } })
    expect(plain.ok && plain.price.total).toBe(577500)
    expect(withZardosi.ok && withZardosi.price.total).toBe(577500)
  })

  it('refuses a fabric that is switched off or not made for the garment', async () => {
    const d = await styleDesign('emerald-zardosi-sherwani')
    await db.fabric.update({ where: { slug: 'emerald-velvet' }, data: { active: false } })
    try {
      expect((await errorsOf(d)).fabric).toBeDefined()
    } finally {
      await db.fabric.update({ where: { slug: 'emerald-velvet' }, data: { active: true } })
    }
    const suiting = await db.fabric.findFirstOrThrow({ where: { active: true, NOT: { garmentTypes: { has: 'SHERWANI' } } } })
    expect((await errorsOf({ ...d, fabric: { kind: 'SHOP', fabricId: suiting.id } })).fabric).toBeDefined()
  })

  it("charges stitching only (a tailoring service) for the customer's own fabric", async () => {
    const d = await styleDesign('emerald-zardosi-sherwani')
    const q = await quoteDesign({ ...d, fabric: { kind: 'OWN' } })
    // ₹41,900 without the 3.5 m of ₹3,800 velvet (₹13,300)
    expect(q.ok && q.price.total).toBe(4190000 - 1330000)
    expect(q.ok && q.price.lines[0]?.taxClass).toBe('TAILORING_SERVICE')
  })

  it('refuses an add-on the garment does not take, and add-ons slipped into the choices', async () => {
    const d = await styleDesign('emerald-zardosi-sherwani')
    expect((await errorsOf({ ...d, addOns: ['POCKET_SQUARE'] })).addOns).toBeDefined()
    expect((await errorsOf({ ...d, options: { ...d.options, addons: ['SAFA'] } })).addons).toBeDefined()
  })

  it('needs a style of the same garment type to start from', async () => {
    const d = await styleDesign('emerald-zardosi-sherwani')
    expect((await errorsOf({ ...d, styleSlug: undefined })).style).toBeDefined()
    expect((await errorsOf({ ...d, garmentType: 'SUIT' })).style).toBeDefined()
  })

  it('reports a malformed design instead of throwing', async () => {
    expect(await errorsOf({ garmentType: 'CAPE' })).toHaveProperty('garmentType')
  })
})

describe('quoteDesign deadline', () => {
  it('is SAFE for an event months away and NOT_POSSIBLE for tomorrow', async () => {
    const d = await styleDesign('emerald-zardosi-sherwani')
    const far = await quoteDesign(d, { eventDate: daysFromToday(120) })
    expect(far.ok && far.deadline?.status).toBe('SAFE')
    const tomorrow = await quoteDesign(d, { eventDate: daysFromToday(1), courier: 'IN' })
    expect(tomorrow.ok && tomorrow.deadline?.status).toBe('NOT_POSSIBLE')
  })

  it('makes it sooner with rush', async () => {
    const d = await styleDesign('emerald-zardosi-sherwani')
    const normal = await quoteDesign(d, { eventDate: daysFromToday(60) })
    const rushed = await quoteDesign(d, { eventDate: daysFromToday(60), rush: true })
    if (!normal.ok || !rushed.ok) throw new Error('expected prices')
    expect(rushed.deadline!.makingDays).toBeLessThan(normal.deadline!.makingDays)
    expect(rushed.price.parts.rush).toBeGreaterThan(0)
  })

  it('counts the extra days of the options chosen', async () => {
    const d = await styleDesign('emerald-zardosi-sherwani')
    const before = await quoteDesign(d, { eventDate: daysFromToday(120) })
    if (!before.ok) throw new Error('expected a price')
    const [groupCode, chosen] = Object.entries(d.options)[0]!
    const value = await db.optionValue.findFirstOrThrow({ where: { code: Array.isArray(chosen) ? chosen[0] : chosen, group: { code: groupCode } } })
    await db.optionValue.update({ where: { id: value.id }, data: { extraDays: value.extraDays + 5 } })
    try {
      const after = await quoteDesign(d, { eventDate: daysFromToday(120) })
      if (!after.ok) throw new Error('expected a price')
      expect(after.extraDays).toBe(before.extraDays + 5)
      expect(after.deadline!.makingDays).toBe(before.deadline!.makingDays + 5)
    } finally {
      await db.optionValue.update({ where: { id: value.id }, data: { extraDays: value.extraDays } })
    }
  })

  it("uses the style's own making days, so the studio agrees with the style page", async () => {
    const style = await db.style.findUniqueOrThrow({ where: { slug: 'emerald-zardosi-sherwani' } })
    await db.style.update({ where: { id: style.id }, data: { makingDaysOverride: 40 } })
    try {
      expect((await getStyle('emerald-zardosi-sherwani'))?.makingDays).toBe(40)
      const d = await styleDesign('emerald-zardosi-sherwani')
      const q = await quoteDesign(d, { eventDate: daysFromToday(120) })
      if (!q.ok) throw new Error('expected a price')
      expect(q.deadline!.makingDays).toBe(40 + q.extraDays)
      // Lighter embroidery than the style's own takes the usual difference off.
      const { deadline } = await getSettings()
      const plain = await quoteDesign({ ...d, options: { ...d.options, embroidery_level: 'NONE' } }, { eventDate: daysFromToday(120) })
      if (!plain.ok) throw new Error('expected a price')
      const level = d.options.embroidery_level as keyof typeof deadline.embroideryExtraDays
      expect(plain.deadline!.makingDays).toBe(Math.max(1, 40 - deadline.embroideryExtraDays[level] + plain.extraDays))
    } finally {
      await db.style.update({ where: { id: style.id }, data: { makingDaysOverride: style.makingDaysOverride } })
    }
  })

  it('has no deadline without an event date, and refuses a date it cannot read', async () => {
    const d = await styleDesign('white-linen-kurta')
    const q = await quoteDesign(d)
    expect(q.ok && q.deadline).toBeUndefined()
    expect((await errorsOf(d, { eventDate: '31/12/2026' })).eventDate).toBeDefined()
    expect((await errorsOf(d, { eventDate: '2026-02-30' })).eventDate).toBeDefined()
  })
})

describe('activeLoad', () => {
  it('counts items before READY in live orders, plus a quarter per open alteration', async () => {
    const before = await activeLoad()
    const customer = await newCustomer()
    const live = await newOrder(customer.id, 'IN_PRODUCTION', ['CUTTING', 'READY'])
    await newOrder(customer.id, 'CANCELLED', ['NEW'])
    const ready = live.items.find((i) => i.stage === 'READY')!
    const job = { orderItemId: ready.id, free: true, requestedBy: 'CUSTOMER' as const }
    await db.alterationJob.create({ data: { ...job, description: 'Take in the waist' } })
    await db.alterationJob.create({ data: { ...job, description: 'Already done', status: 'DONE' } })

    expect(await activeLoad()).toBeCloseTo(before + 1.25)
  })
})

describe('loadStudioCatalog', () => {
  it('offers only the choices and fabrics made for the garment', async () => {
    const { groups, fabrics } = await loadStudioCatalog('SUIT')
    expect(groups.find((g) => g.code === 'collar')?.values.map((v) => v.code)).toEqual(['SHAWL', 'NOTCH', 'PEAK'])
    expect(groups.find((g) => g.code === 'embroidery_level')?.values.map((v) => v.code)).toEqual(['NONE', 'MINIMAL'])
    expect(groups.find((g) => g.code === 'addons')?.values.map((v) => v.code)).toEqual(['BROOCH', 'POCKET_SQUARE'])
    expect(fabrics.length).toBeGreaterThan(0)
    const rows = await db.fabric.findMany({ where: { id: { in: fabrics.map((f) => f.id) } } })
    expect(rows.every((f) => f.active && f.garmentTypes.includes('SUIT'))).toBe(true)
  })

  it('hides choices that are switched off', async () => {
    await db.optionValue.updateMany({ where: { code: 'PEAK' }, data: { active: false } })
    try {
      const { groups } = await loadStudioCatalog('SUIT')
      expect(groups.find((g) => g.code === 'collar')?.values.map((v) => v.code)).toEqual(['SHAWL', 'NOTCH'])
    } finally {
      await db.optionValue.updateMany({ where: { code: 'PEAK' }, data: { active: true } })
    }
  })
})

describe('saved designs', () => {
  it('lets only the owner change a saved design; anyone else saves their own copy', async () => {
    const [owner, other] = [await newCustomer(), await newCustomer()]
    const d = await styleDesign('emerald-zardosi-sherwani')
    const saved = await saveDesignFor(owner.id, d, 'My wedding sherwani')
    if (!saved.ok) throw new Error('could not save')
    const changed = { ...d, options: { ...d.options, buttons: 'GOLD' } }

    const theirs = await saveDesignFor(other.id, changed, 'Copied', saved.shareToken)
    const anonymous = await saveDesignFor(null, changed, 'Anonymous', saved.shareToken)
    expect(theirs.ok && theirs.shareToken).not.toBe(saved.shareToken)
    expect(anonymous.ok && anonymous.shareToken).not.toBe(saved.shareToken)
    expect((await getSavedDesign(saved.shareToken))?.design.options.buttons).toBe('KUNDAN')

    const mine = await saveDesignFor(owner.id, changed, 'My wedding sherwani', saved.shareToken)
    expect(mine.ok && mine.shareToken).toBe(saved.shareToken)
    const reloaded = await getSavedDesign(saved.shareToken)
    expect(reloaded?.design.options.buttons).toBe('GOLD')
    expect(reloaded?.customerId).toBe(owner.id)
  })

  it('refuses a design that does not fit, and finds nothing for an unknown link', async () => {
    const d = await styleDesign('emerald-zardosi-sherwani')
    expect(await saveDesignFor(null, { ...d, options: { ...d.options, collar: 'NOTCH' } }, 'x')).toMatchObject({
      ok: false,
      errors: { collar: expect.any(String) },
    })
    expect(await getSavedDesign('no-such-token')).toBeNull()
  })

  it("refuses reference photos that aren't the customer's own, when saving and in the cart", async () => {
    const [owner, other] = [await newCustomer(), await newCustomer()]
    const file = await db.file.create({
      data: { key: `private/test-${randomUUID()}.webp`, visibility: 'PRIVATE', mime: 'image/webp', size: 10, customerId: owner.id },
    })
    const d = { ...(await styleDesign('white-linen-kurta')), referenceFileIds: [file.id] }

    expect(await saveDesignFor(other.id, d, 'x')).toMatchObject({ ok: false, errors: { referenceFileIds: expect.any(String) } })
    expect(await saveDesignFor(null, d, 'x')).toMatchObject({ ok: false, errors: { referenceFileIds: expect.any(String) } })
    expect(await addItem({ customerId: other.id }, { kind: 'DESIGN', design: d })).toMatchObject({ ok: false, code: 'INVALID_DESIGN' })

    expect(await saveDesignFor(owner.id, d, 'Mine')).toMatchObject({ ok: true })
    expect(await addItem({ customerId: owner.id }, { kind: 'DESIGN', design: d })).toMatchObject({ ok: true })
  })
})
