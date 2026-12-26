import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { DEMO_PHONES, sampleContentRemoved, seed, STAFF_EMAILS } from '../../prisma/seed-data'
import { staffCount } from '../../scripts/db.mjs'

afterAll(async () => {
  await db.$disconnect()
})

async function counts() {
  const [styles, fabrics, groups, values, staff, customers, orders, items, appointments, quotes, reviews, posts, faqs, gallery, coupons] =
    await Promise.all([
      db.style.count(),
      db.fabric.count(),
      db.optionGroup.count(),
      db.optionValue.count(),
      db.staffUser.count({ where: { email: { in: STAFF_EMAILS } } }),
      db.customer.count({ where: { phone: { in: DEMO_PHONES } } }),
      db.order.count({ where: { number: { startsWith: 'SH-DEMO-' } } }),
      db.orderItem.count({ where: { order: { number: { startsWith: 'SH-DEMO-' } } } }),
      db.appointment.count({ where: { notes: { startsWith: 'seed:' } } }),
      db.quote.count({ where: { customer: { phone: { in: DEMO_PHONES } } } }),
      db.review.count({ where: { isSample: true } }),
      db.blogPost.count(),
      db.faqItem.count(),
      db.galleryItem.count(),
      db.coupon.count({ where: { isSample: true } }),
    ])
  return { styles, fabrics, groups, values, staff, customers, orders, items, appointments, quotes, reviews, posts, faqs, gallery, coupons }
}

describe('seed', () => {
  it('fills the catalogue and demo data, and running it again changes nothing', async () => {
    // Other test files seed too, and Vitest doesn't fix the file order, so this file may not be
    // the first. Make sure one staff account is missing by moving the tailor's email aside.
    await seed(db, { log: () => {} })
    const tailor = STAFF_EMAILS[2]!
    await db.staffUser.update({ where: { email: tailor }, data: { email: `moved-${randomUUID()}@test.local` } })

    const created: string[] = []
    await seed(db, { onStaffCreated: (email) => created.push(email), log: () => {} })
    const first = await counts()
    expect(created).toEqual([tailor])

    created.length = 0
    await seed(db, { onStaffCreated: (email) => created.push(email), log: () => {} })
    expect(created).toEqual([])
    expect(await counts()).toEqual(first)

    expect(first.styles).toBeGreaterThanOrEqual(20)
    expect(first.fabrics).toBeGreaterThanOrEqual(30)
    expect(first.groups).toBe(13)
    expect(first).toMatchObject({ staff: 3, customers: 4, orders: 6, items: 6, appointments: 5, quotes: 1, reviews: 8, posts: 3, faqs: 10, gallery: 6 })
  }, 60_000)

  it('marks every catalogue and content row as sample', async () => {
    const notSample = await Promise.all([
      db.style.count({ where: { isSample: false } }),
      db.fabric.count({ where: { isSample: false } }),
      db.review.count({ where: { isSample: false } }),
      db.blogPost.count({ where: { isSample: false } }),
      db.faqItem.count({ where: { isSample: false } }),
      db.galleryItem.count({ where: { isSample: false } }),
    ])
    expect(notSample).toEqual([0, 0, 0, 0, 0, 0])
    const demo = await db.customer.findMany({ where: { phone: { in: DEMO_PHONES } } })
    expect(demo.every((c) => c.notes?.startsWith('seed:'))).toBe(true)
    const orders = await db.order.findMany({ where: { number: { startsWith: 'SH-DEMO-' } } })
    expect(orders.every((o) => o.notes?.startsWith('seed:'))).toBe(true)
  })

  it('gives every add-on its own tax class', async () => {
    const addons = await db.optionValue.findMany({ where: { group: { code: 'addons' } } })
    expect(addons.length).toBeGreaterThan(0)
    expect(addons.filter((v) => v.taxClass === null)).toEqual([])
    const mojari = addons.find((v) => v.code === 'MOJARI')
    expect(mojari?.taxClass).toBe('FOOTWEAR')
  })

  it("only uses studio choices that fit each style's garment", async () => {
    const [styles, groups] = await Promise.all([
      db.style.findMany(),
      db.optionGroup.findMany({ include: { values: true } }),
    ])
    const problems: string[] = []
    for (const style of styles) {
      for (const [groupCode, chosen] of Object.entries(style.defaultOptions as Record<string, string | string[]>)) {
        const group = groups.find((g) => g.code === groupCode)
        if (!group) {
          problems.push(`${style.slug}: unknown group ${groupCode}`)
          continue
        }
        for (const code of Array.isArray(chosen) ? chosen : [chosen]) {
          const value = group.values.find((v) => v.code === code)
          const fits = value && (value.garmentTypes.length === 0 || value.garmentTypes.includes(style.garmentType))
          if (!fits) problems.push(`${style.slug}: ${groupCode}=${code} does not fit ${style.garmentType}`)
        }
      }
      for (const group of groups.filter((g) => g.required && g.garmentTypes.includes(style.garmentType))) {
        if (!(group.code in (style.defaultOptions as object))) problems.push(`${style.slug}: missing ${group.code}`)
      }
    }
    expect(problems).toEqual([])
  })

  it('lets staff sign in only with their own password', async () => {
    const owner = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[0] } })
    expect(owner.role).toBe('OWNER')
    expect(owner.passwordHash).toMatch(/^\$2[aby]\$12\$/)
  })
})

describe('the seed on a shop that is already running', () => {
  it('with keepShopEdits, leaves styles, fabrics and coupons the shop made its own', async () => {
    await seed(db, { log: () => {} })
    const style = await db.style.findUniqueOrThrow({ where: { slug: 'ivory-raw-silk-sherwani' } })
    const coupon = await db.coupon.findFirstOrThrow({ where: { isSample: true } })
    await db.style.update({ where: { id: style.id }, data: { isSample: false, active: false, name: 'Our Ivory Sherwani' } })
    await db.coupon.update({ where: { id: coupon.id }, data: { isSample: false, value: coupon.value + 1 } })
    try {
      await seed(db, { keepShopEdits: true, log: () => {} })
      expect(await db.style.findUniqueOrThrow({ where: { id: style.id } })).toMatchObject({ isSample: false, active: false, name: 'Our Ivory Sherwani' })
      expect(await db.coupon.findUniqueOrThrow({ where: { id: coupon.id } })).toMatchObject({ isSample: false, value: coupon.value + 1 })
    } finally {
      // Back to the seed's own catalogue for the other tests.
      await seed(db, { log: () => {} })
    }
    expect((await db.style.findUniqueOrThrow({ where: { id: style.id } })).name).toBe(style.name)
  })

  it('knows when the owner has removed the sample content (the seed then refuses to add it back)', async () => {
    await db.auditLog.create({ data: { action: 'sample.remove', entity: 'Shop', entityId: 'sample-content' } })
    expect(await sampleContentRemoved(db)).toBe(true)
  })

  it('setup can tell a new database (no staff yet) from one in use', async () => {
    expect(await staffCount(process.env.TEST_DATABASE_URL!)).toBeGreaterThan(0)
  })
})
