import { randomInt } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { createWalkInOrder, previewWalkIn } from '@/lib/data/walk-in'
import { seed, STAFF_EMAILS } from '../../prisma/seed-data'
import { styleDesign } from './helpers'

let sales: StaffUser
let tailor: StaffUser

beforeAll(async () => {
  await seed(db, { log: () => {} })
  sales = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[1] } })
  tailor = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[2] } })
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

const newPhone = () => `+919${String(randomInt(0, 1e9)).padStart(9, '0')}`
const measured = { values: { chest: 102, waist: 88, shoulder: 46, sleeve: 63, height: 178 }, source: 'SHOP_MEASURED' as const }

describe('createWalkInOrder', () => {
  it('places a confirmed WALK_IN order with the advance paid at the counter and a receipt', async () => {
    const phone = newPhone()
    const items = [{ design: await styleDesign('emerald-zardosi-sherwani'), personName: 'Groom', measurements: measured }]
    const preview = await previewWalkIn({ items, rush: false })
    if (!preview.ok) throw new Error(preview.code)

    const result = await createWalkInOrder(sales, {
      phone,
      name: 'Arjun Mehta',
      items,
      advance: { method: 'CASH', amount: preview.totals.advanceDue },
    })
    if (!result.ok) throw new Error(result.code)

    const order = await db.order.findUniqueOrThrow({ where: { id: result.orderId }, include: { items: true, customer: true, payments: true } })
    expect(order).toMatchObject({ source: 'WALK_IN', status: 'CONFIRMED', amountPaid: preview.totals.advanceDue, total: preview.totals.total })
    expect(order.number).toBe(result.number)
    expect(order.customer).toMatchObject({ phone, name: 'Arjun Mehta' })
    expect(order.items[0]).toMatchObject({ personName: 'Groom', measurementStatus: 'CONFIRMED' })
    expect(order.payments).toHaveLength(1)
    expect(order.payments[0]).toMatchObject({ method: 'CASH', status: 'PAID', recordedById: sales.id })
    expect(await db.invoice.count({ where: { orderId: order.id, kind: 'RECEIPT' } })).toBe(1)
    // The shop's measurements are kept on the customer's account for next time.
    expect(await db.measurementProfile.count({ where: { customerId: order.customerId, name: 'Groom', source: 'SHOP_MEASURED' } })).toBe(1)
  })

  it('uses the existing customer for a known phone', async () => {
    const phone = newPhone()
    const existing = await db.customer.create({ data: { phone, name: 'Kabir', referralCode: `WI${randomInt(0, 1e9)}` } })
    const items = [{ design: await styleDesign('emerald-zardosi-sherwani') }]
    const preview = await previewWalkIn({ items, rush: false })
    if (!preview.ok) throw new Error(preview.code)
    const result = await createWalkInOrder(sales, { phone, name: 'Kabir S', items, advance: { method: 'UPI_COUNTER', amount: preview.totals.total } })
    if (!result.ok) throw new Error(result.code)
    const order = await db.order.findUniqueOrThrow({ where: { id: result.orderId } })
    expect(order.customerId).toBe(existing.id)
    expect(order.amountPaid).toBe(order.total)
  })

  it('refuses less than the advance, and tailors', async () => {
    const items = [{ design: await styleDesign('emerald-zardosi-sherwani') }]
    const preview = await previewWalkIn({ items, rush: false })
    if (!preview.ok) throw new Error(preview.code)
    const short = await createWalkInOrder(sales, { phone: newPhone(), name: 'A', items, advance: { method: 'CASH', amount: preview.totals.advanceDue - 100 } })
    expect(short).toMatchObject({ ok: false, code: 'ADVANCE_TOO_LOW' })
    const byTailor = await createWalkInOrder(tailor, { phone: newPhone(), name: 'A', items, advance: { method: 'CASH', amount: preview.totals.total } })
    expect(byTailor).toMatchObject({ ok: false, code: 'NOT_ALLOWED' })
  })

  it('says which outfit has a problem', async () => {
    const good = await styleDesign('emerald-zardosi-sherwani')
    const result = await createWalkInOrder(sales, {
      phone: newPhone(),
      name: 'A',
      items: [{ design: good }, { design: { ...good, options: { ...good.options, collar: 'NO_SUCH_COLLAR' } } }],
      advance: { method: 'CASH', amount: 100000000 },
    })
    expect(result).toMatchObject({ ok: false, code: 'ITEM_PROBLEM', item: 1 })
  })
})
