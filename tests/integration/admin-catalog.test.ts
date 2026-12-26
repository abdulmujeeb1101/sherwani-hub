import { randomInt } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { saveCoupon, saveFabric, saveOptionValue, saveStyle, setEnquiryStatus } from '@/lib/data/admin-catalog'
import { addItem } from '@/lib/data/cart'
import { placeOrder } from '@/lib/data/checkout'
import { quoteDesign } from '@/lib/data/studio'
import { removeSampleContent } from '@/lib/data/sample-content'
import { seed, STAFF_EMAILS } from '../../prisma/seed-data'
import { newCustomer, styleDesign } from './helpers'

let owner: StaffUser
let sales: StaffUser
let tailor: StaffUser

beforeAll(async () => {
  await seed(db, { log: () => {} })
  owner = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[0] } })
  sales = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[1] } })
  tailor = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[2] } })
}, 60_000)

afterAll(async () => {
  // Leave the database as the other test files expect it: only the seed's catalogue, all of it.
  await db.style.deleteMany({ where: { slug: { startsWith: `t28-` } } })
  await db.fabric.deleteMany({ where: { slug: { startsWith: `t28-` } } })
  await db.coupon.deleteMany({ where: { code: { startsWith: 'TTE' } } })
  await seed(db, { log: () => {} })
  await db.$disconnect()
}, 60_000)

const audits = (entity: string, entityId: string) => db.auditLog.count({ where: { entity, entityId } })
const suffix = () => String(randomInt(0, 1e9))

describe('catalogue writes', () => {
  it('changes the studio price when an option value price is edited, with an audit row', async () => {
    const design = await styleDesign('emerald-zardosi-sherwani')
    const before = await quoteDesign(design)
    if (!before.ok) throw new Error('quote failed')
    const buttons = await db.optionValue.findFirstOrThrow({ where: { group: { code: 'buttons' }, code: design.options.buttons as string } })
    const r = await saveOptionValue(sales, buttons.id, { label: buttons.label, price: buttons.price + 50000, extraDays: buttons.extraDays, active: true, sort: buttons.sort })
    expect(r).toEqual({ ok: true })
    const after = await quoteDesign(design)
    if (!after.ok) throw new Error('quote failed')
    expect(after.price.total).toBeGreaterThan(before.price.total)
    expect(await audits('OptionValue', buttons.id)).toBe(1)
    await saveOptionValue(sales, buttons.id, { label: buttons.label, price: buttons.price, extraDays: buttons.extraDays, active: true, sort: buttons.sort })
  })

  it('creates and edits styles, fabrics and coupons, each with an audit row; tailors may not', async () => {
    const fabric = await saveFabric(sales, {
      slug: `t28-fabric-${suffix()}`,
      name: 'Test Silk',
      type: 'SILK',
      colourName: 'Ivory',
      colourHex: '#F4EBDD',
      colourFamily: 'ivory',
      texture: 'SILK',
      pricePerMetre: 150000,
      stockCm: 500,
      lowStockCm: 1000,
      garmentTypes: ['SHERWANI'],
      active: true,
    })
    if (!fabric.ok) throw new Error(fabric.code)
    expect(await audits('Fabric', fabric.id)).toBe(1)

    const seedStyle = await db.style.findUniqueOrThrow({ where: { slug: 'emerald-zardosi-sherwani' } })
    const input = {
      slug: `t28-style-${suffix()}`,
      name: 'Test Sherwani',
      garmentType: 'SHERWANI' as const,
      occasions: ['wedding'],
      description: 'A test style.',
      stitchingPrice: 1_000_000,
      defaultFabricId: fabric.id,
      defaultOptions: seedStyle.defaultOptions as Record<string, string | string[]>,
      featured: false,
      active: true,
    }
    const style = await saveStyle(sales, input)
    if (!style.ok) throw new Error(style.code)
    const edited = await saveStyle(sales, { ...input, name: 'Test Sherwani 2' }, style.id)
    expect(edited).toEqual({ ok: true, id: style.id })
    expect(await audits('Style', style.id)).toBe(2)
    expect(await saveStyle(sales, { ...input, slug: `t28-x-${suffix()}`, defaultOptions: { collar: 'NO_SUCH' } })).toMatchObject({ ok: false, code: 'BAD_OPTIONS' })
    expect(await saveStyle(tailor, { ...input, slug: `t28-y-${suffix()}` })).toEqual({ ok: false, code: 'FORBIDDEN' })

    const coupon = await saveCoupon(sales, { code: `TTE${suffix()}`, kind: 'PERCENT', value: 10, minOrder: 0, firstOrderOnly: false, active: true })
    if (!coupon.ok) throw new Error(coupon.code)
    expect(await audits('Coupon', coupon.id)).toBe(1)
    expect(await saveCoupon(sales, { code: `TTEB${suffix()}`, kind: 'PERCENT', value: 150, minOrder: 0, firstOrderOnly: false, active: true })).toMatchObject({ ok: false, code: 'BAD_INPUT' })

    const enquiry = await db.enquiry.create({ data: { name: 'A', phone: '+919800000000', message: 'Hello' } })
    expect(await setEnquiryStatus(sales, enquiry.id, 'DONE')).toEqual({ ok: true })
    expect(await audits('Enquiry', enquiry.id)).toBe(1)
  })
})

describe('removeSampleContent', () => {
  it('is for the owner only', async () => {
    expect(await removeSampleContent(sales)).toEqual({ ok: false, code: 'FORBIDDEN' })
  })

  it('removes every sample row and demo customer, and keeps real ones', async () => {
    const realStyle = await saveStyle(owner, {
      slug: `t28-real-${suffix()}`,
      name: 'Real Sherwani',
      garmentType: 'SHERWANI',
      occasions: [],
      description: 'Real.',
      stitchingPrice: 900_000,
      defaultOptions: (await db.style.findUniqueOrThrow({ where: { slug: 'emerald-zardosi-sherwani' } })).defaultOptions as Record<string, string>,
      featured: false,
      active: true,
    })
    if (!realStyle.ok) throw new Error(realStyle.code)
    const realCustomer = await db.customer.create({ data: { phone: `+919${String(randomInt(0, 1e9)).padStart(9, '0')}`, referralCode: `R${suffix()}` } })
    const demoOrders = await db.order.count({ where: { notes: { startsWith: 'seed:' } } })
    expect(demoOrders).toBeGreaterThan(0)

    const r = await removeSampleContent(owner)
    expect(r.ok).toBe(true)

    const left = await Promise.all([
      db.style.count({ where: { isSample: true } }),
      db.fabric.count({ where: { isSample: true } }),
      db.coupon.count({ where: { isSample: true } }),
      db.review.count({ where: { isSample: true } }),
      db.galleryItem.count({ where: { isSample: true } }),
      db.blogPost.count({ where: { isSample: true } }),
      db.faqItem.count({ where: { isSample: true } }),
      db.customer.count({ where: { notes: { startsWith: 'seed:' } } }),
      db.order.count({ where: { notes: { startsWith: 'seed:' } } }),
      db.appointment.count({ where: { notes: { startsWith: 'seed:' } } }),
    ])
    expect(left).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(await db.style.count({ where: { id: realStyle.id } })).toBe(1)
    expect(await db.customer.count({ where: { id: realCustomer.id } })).toBe(1)
    expect(await db.auditLog.count({ where: { action: 'sample.remove', staffId: owner.id } })).toBe(1)
  })

  it('keeps what staff made their own, and switches off (but keeps) sample items real orders use', async () => {
    await seed(db, { log: () => {} })
    // The owner edits a sample coupon, so it is the shop's own now.
    const coupon = await db.coupon.findFirstOrThrow({ where: { isSample: true } })
    const edited = await saveCoupon(
      owner,
      { code: coupon.code, kind: coupon.kind, value: coupon.value, minOrder: coupon.minOrder, firstOrderOnly: coupon.firstOrderOnly, active: true },
      coupon.id,
    )
    if (!edited.ok) throw new Error(edited.code)
    // A real customer orders a sample style in its sample fabric.
    const customer = await newCustomer()
    const design = await styleDesign('ivory-raw-silk-sherwani')
    const added = await addItem({ customerId: customer.id }, { kind: 'DESIGN', design })
    if (!added.ok) throw new Error(added.code)
    const placed = await placeOrder(customer.id, { fulfilment: 'PICKUP', rush: false })
    if (!placed.ok) throw new Error(placed.code)
    if (design.fabric.kind !== 'SHOP') throw new Error('expected a shop fabric')

    const r = await removeSampleContent(owner)
    if (!r.ok) throw new Error(r.code)

    expect(await db.coupon.findUnique({ where: { id: coupon.id } })).toMatchObject({ isSample: false, active: true })
    expect(await db.style.findUnique({ where: { slug: 'ivory-raw-silk-sherwani' } })).toMatchObject({ isSample: false, active: false })
    expect(await db.fabric.findUnique({ where: { id: design.fabric.fabricId } })).toMatchObject({ isSample: false, active: false })
    expect(r.kept.styles).toBeGreaterThanOrEqual(1)
    expect(r.kept.fabrics).toBeGreaterThanOrEqual(1)
    expect(await db.order.count({ where: { id: placed.orderId } })).toBe(1)
  })
})
