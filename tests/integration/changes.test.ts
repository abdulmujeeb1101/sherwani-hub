import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { recordOfflinePayment } from '@/lib/data/admin-orders'
import { moveAlteration, priceAlteration, requestAlteration } from '@/lib/data/alterations'
import { addItem } from '@/lib/data/cart'
import { placeOrder } from '@/lib/data/checkout'
import { changeItem, completeOrderIfDone, confirmMeasurements } from '@/lib/data/order-changes'
import { markPaymentPaid } from '@/lib/data/payments'
import { moveStage } from '@/lib/data/production'
import { requestTrackingCode, trackOrder } from '@/lib/data/tracking'
import { devLastOtp } from '@/lib/auth/otp'
import type { DesignConfig } from '@/lib/domain/types'
import { seed, STAFF_EMAILS } from '../../prisma/seed-data'
import { newCustomer, styleDesign } from './helpers'

let owner: StaffUser
let sales: StaffUser

beforeAll(async () => {
  await seed(db, { log: () => {} })
  const staff = await Promise.all(STAFF_EMAILS.map((email) => db.staffUser.findUniqueOrThrow({ where: { email } })))
  owner = staff[0]!
  sales = staff[1]!
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

const DAY = 24 * 60 * 60_000

async function design(level: 'NONE' | 'MINIMAL' | 'MEDIUM' | 'HEAVY'): Promise<DesignConfig> {
  const d = await styleDesign('emerald-zardosi-sherwani')
  return { ...d, options: { ...d.options, embroidery_level: level } }
}

/** A designed sherwani ordered and its advance paid (or the whole amount, with `payAll`). */
async function designOrder(level: 'NONE' | 'MINIMAL' | 'MEDIUM' | 'HEAVY' = 'MEDIUM', opts: { payAll?: boolean } = {}) {
  const customer = await newCustomer()
  const added = await addItem({ customerId: customer.id }, { kind: 'DESIGN', design: await design(level), personName: 'Me' })
  if (!added.ok) throw new Error(added.code)
  const placed = await placeOrder(customer.id, { fulfilment: 'PICKUP', rush: false })
  if (!placed.ok || !placed.paymentId) throw new Error('expected an order waiting for payment')
  const payment = await db.payment.findUniqueOrThrow({ where: { id: placed.paymentId } })
  await markPaymentPaid(payment.id, { providerPaymentId: `test_pay_${randomUUID()}`, method: 'TEST', amount: payment.amount })
  if (opts.payAll) {
    const o = await db.order.findUniqueOrThrow({ where: { id: placed.orderId } })
    await recordOfflinePayment(o.id, { method: 'CASH', amount: o.total - o.amountPaid }, sales)
  }
  const order = await db.order.findUniqueOrThrow({ where: { id: placed.orderId }, include: { items: true } })
  return { customer, order, item: order.items[0]! }
}

const me = (customerId: string) => ({ kind: 'CUSTOMER' as const, customerId })
const staffActor = (staff: StaffUser) => ({ kind: 'STAFF' as const, staff })

describe('changeItem', () => {
  it("can't change a design once the workshop has started cutting, even from a screen loaded before (Review Focus 2)", async () => {
    const { customer, item } = await designOrder()
    const confirmed = await db.orderItem.update({ where: { id: item.id }, data: { stage: 'FABRIC_READY', measurementStatus: 'CONFIRMED' } })
    // The customer's edit page was loaded now…
    const seenVersion = confirmed.version
    // …then the workshop starts cutting.
    await moveStage(item.id, 'CUTTING', sales, { expectedVersion: seenVersion })

    await expect(changeItem(item.id, { design: await design('HEAVY') }, me(customer.id), seenVersion)).rejects.toMatchObject({
      code: expect.stringMatching(/^(NOT_EDITABLE|STALE)$/),
    })
    const after = await db.orderItem.findUniqueOrThrow({ where: { id: item.id } })
    expect((after.design as DesignConfig).options.embroidery_level).toBe('MEDIUM')
    expect(after.lineTotal).toBe(item.lineTotal)
  })

  it('refuses a change from an out-of-date screen', async () => {
    const { customer, item } = await designOrder()
    await changeItem(item.id, { design: await design('MINIMAL') }, me(customer.id), item.version)
    await expect(changeItem(item.id, { design: await design('HEAVY') }, me(customer.id), item.version)).rejects.toMatchObject({ code: 'STALE' })
  })

  it("only lets a customer change their own order's outfits", async () => {
    const { item } = await designOrder()
    const stranger = await newCustomer()
    await expect(changeItem(item.id, { design: await design('HEAVY') }, me(stranger.id), item.version)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('an upgrade from medium to heavy embroidery raises the total and the balance, and tells the customer', async () => {
    const { customer, order, item } = await designOrder('MEDIUM')

    const result = await changeItem(item.id, { design: await design('HEAVY') }, me(customer.id), item.version)

    expect(result.totalDelta).toBe(500000)
    const after = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { lines: true } })
    expect(after.total).toBe(order.total + 500000)
    expect(result.balance).toBe(after.total - after.amountPaid)
    expect(result.balance).toBe(order.total - order.amountPaid + 500000)
    expect(result.credit).toBe(0)
    // The order's lines are rewritten and still add up.
    expect(after.lines.reduce((s, l) => s + l.amount, 0)).toBe(after.total)
    expect(after.lines.reduce((s, l) => s + l.cgst + l.sgst + l.igst, 0)).toBe(after.taxTotal)
    const changed = await db.orderItem.findUniqueOrThrow({ where: { id: item.id } })
    expect(changed).toMatchObject({ lineTotal: item.lineTotal + 500000, version: item.version + 1 })
    expect(await db.itemChange.count({ where: { orderItemId: item.id, actorKind: 'CUSTOMER', priceDelta: 500000 } })).toBe(1)
    const message = await db.notification.findFirst({ where: { orderId: order.id, template: 'PRICE_CHANGED' } })
    expect(message).toMatchObject({ to: customer.phone, channel: 'WHATSAPP' })
  })

  it('a downgrade below what was paid turns the difference into store credit', async () => {
    const { customer, order, item } = await designOrder('HEAVY', { payAll: true })
    expect(order.amountPaid).toBe(order.total)

    const result = await changeItem(item.id, { design: await design('MEDIUM') }, me(customer.id), item.version)

    expect(result.totalDelta).toBe(-500000)
    expect(result.credit).toBe(500000)
    expect(result.balance).toBe(0)
    const credit = await db.creditLedger.findFirstOrThrow({ where: { customerId: customer.id, orderId: order.id, reason: 'PRICE_DROP' } })
    expect(credit.amount).toBe(500000)
    const after = await db.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(after).toMatchObject({ total: order.total - 500000, amountPaid: order.total - 500000, creditIssued: 500000 })
  })

  it('caps the discount sales staff can give, and needs a reason; the owner has no cap', async () => {
    const { item, order } = await designOrder('MEDIUM')
    const fifteen = -Math.round((item.lineTotal * 0.15) / 100) * 100

    await expect(
      changeItem(item.id, { priceAdjustment: { amount: fifteen, reason: 'Loyal family' } }, staffActor(sales), item.version),
    ).rejects.toMatchObject({ code: 'LIMIT' })
    await expect(changeItem(item.id, { priceAdjustment: { amount: fifteen, reason: ' ' } }, staffActor(owner), item.version)).rejects.toMatchObject({
      code: 'REASON_REQUIRED',
    })

    const result = await changeItem(item.id, { priceAdjustment: { amount: fifteen, reason: 'Loyal family' } }, staffActor(owner), item.version)

    expect(result.totalDelta).toBe(fifteen)
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).total).toBe(order.total + fifteen)
    expect(await db.itemChange.count({ where: { orderItemId: item.id, actorKind: 'STAFF', reason: 'Loyal family' } })).toBe(1)
  })

  it("doesn't let customers add extras or change prices", async () => {
    const { customer, item } = await designOrder()
    await expect(
      changeItem(item.id, { extras: [{ label: 'More embroidery', amount: 300000 }] }, me(customer.id), item.version),
    ).rejects.toMatchObject({ code: 'NOT_ALLOWED' })
  })

  it('after cutting, staff may only add paid extras', async () => {
    const { order, item } = await designOrder('MEDIUM')
    const cutting = await db.orderItem.update({ where: { id: item.id }, data: { stage: 'STITCHING', measurementStatus: 'CONFIRMED' } })

    await expect(changeItem(item.id, { design: await design('HEAVY') }, staffActor(sales), cutting.version)).rejects.toMatchObject({
      code: 'NOT_EDITABLE',
    })
    const result = await changeItem(item.id, { extras: [{ label: 'Extra border on the dupatta', amount: 300000 }] }, staffActor(sales), cutting.version)

    expect(result.totalDelta).toBe(300000)
    const lines = await db.orderLine.findMany({ where: { orderItemId: item.id } })
    expect(lines.some((l) => l.label === 'Extra border on the dupatta' && l.amount === 300000)).toBe(true)
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).total).toBe(order.total + 300000)
  })

  it('confirming measurements marks them confirmed so cutting can start', async () => {
    const { item } = await designOrder('MEDIUM')
    await confirmMeasurements(item.id, { chest: 100, waist: 86, height: 178 }, sales)
    const after = await db.orderItem.findUniqueOrThrow({ where: { id: item.id } })
    expect(after.measurementStatus).toBe('CONFIRMED')
    expect(after.measurements).toMatchObject({ chest: 100, waist: 86 })
  })

  it("keeps the shop's measurements on the customer's account for next time, updating rather than repeating", async () => {
    const { order, item } = await designOrder('MEDIUM')
    await db.orderItem.update({ where: { id: item.id }, data: { personName: 'Zaid' } })
    await confirmMeasurements(item.id, { chest: 100, waist: 86, height: 178 }, sales)
    await confirmMeasurements(item.id, { chest: 101, waist: 86, height: 178 }, sales)

    const profiles = await db.measurementProfile.findMany({ where: { customerId: order.customerId, name: 'Zaid' } })
    expect(profiles).toHaveLength(1)
    expect(profiles[0]).toMatchObject({ source: 'SHOP_MEASURED', unit: 'cm', verifiedById: sales.id })
    expect(profiles[0]!.values).toMatchObject({ chest: 101, waist: 86 })
  })
})

describe('alterations', () => {
  async function delivered(daysAgo: number) {
    const { customer, order, item } = await designOrder('MEDIUM', { payAll: true })
    await db.orderItem.update({ where: { id: item.id }, data: { stage: 'DELIVERED' } })
    await db.order.update({ where: { id: order.id }, data: { status: 'COMPLETED', deliveredAt: new Date(Date.now() - daysAgo * DAY), completedAt: new Date() } })
    return { customer, order, item }
  }

  it('is free within the alteration window (15 days) and paid after it', async () => {
    const recent = await delivered(10)
    const free = await requestAlteration(recent.item.id, me(recent.customer.id), 'Take in the waist a little')
    expect(free).toMatchObject({ free: true, status: 'REQUESTED' })

    const old = await delivered(20)
    const paid = await requestAlteration(old.item.id, me(old.customer.id), 'Shorten the sleeves')
    expect(paid.free).toBe(false)
  })

  it("only works on delivered outfits, and only the customer's own", async () => {
    const { customer, item } = await designOrder()
    await expect(requestAlteration(item.id, me(customer.id), 'Shorten')).rejects.toMatchObject({ code: 'NOT_READY' })
    const done = await delivered(3)
    await expect(requestAlteration(done.item.id, me(customer.id), 'Shorten')).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('a paid alteration gets a price and a payment link, and is handed back only once paid', async () => {
    const { customer, order, item } = await delivered(30)
    const job = await requestAlteration(item.id, staffActor(sales), 'Let out the chest')

    const { url, paymentId } = await priceAlteration(job.id, 150000, sales)
    expect(url).toMatch(/\/pay\//)
    await moveAlteration(job.id, 'IN_PROGRESS', sales)
    await moveAlteration(job.id, 'READY', sales)
    await expect(moveAlteration(job.id, 'DONE', sales)).rejects.toMatchObject({ code: 'BALANCE_DUE' })

    await markPaymentPaid(paymentId, { providerPaymentId: `test_pay_${randomUUID()}`, method: 'TEST', amount: 150000 })
    // The alteration's money doesn't change the order's own totals.
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).amountPaid).toBe(order.amountPaid)
    expect(await db.invoice.count({ where: { paymentId, kind: 'RECEIPT' } })).toBe(1)
    await moveAlteration(job.id, 'DONE', sales)
    expect((await db.alterationJob.findUniqueOrThrow({ where: { id: job.id } })).status).toBe('DONE')
    expect(await db.notification.count({ where: { orderId: order.id, template: 'ALTERATION_UPDATE', to: customer.phone } })).toBeGreaterThan(0)
  })
})

describe('completeOrderIfDone', () => {
  it('completes a delivered, fully paid order once, however often it is called', async () => {
    const { order, item } = await designOrder('MEDIUM')
    await db.orderItem.update({ where: { id: item.id }, data: { stage: 'DELIVERED' } })
    await db.order.update({ where: { id: order.id }, data: { status: 'DELIVERED', deliveredAt: new Date() } })

    expect(await completeOrderIfDone(order.id)).toBe(false) // balance still due
    const now = await db.order.findUniqueOrThrow({ where: { id: order.id } })
    await recordOfflinePayment(order.id, { method: 'CASH', amount: now.total - now.amountPaid }, sales)

    const first = await db.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(first.status).toBe('COMPLETED')
    expect(await completeOrderIfDone(order.id)).toBe(false) // already complete
    const second = await db.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(second.completedAt?.getTime()).toBe(first.completedAt?.getTime())
  })
})

describe('guest tracking', () => {
  it('shows the timeline only with the code sent to the order’s phone', async () => {
    const { customer, order, item } = await designOrder('MEDIUM')
    await moveStage(item.id, 'FABRIC_READY', sales, { expectedVersion: item.version })

    // A wrong phone sends nothing, and says nothing about whether the order exists.
    const stranger = `+919${String(Date.now()).slice(-9)}`
    expect(await requestTrackingCode(order.number, stranger, `ip-${randomUUID()}`)).toEqual({ ok: true })
    expect(await devLastOtp(stranger)).toBeNull()

    expect(await requestTrackingCode(order.number, customer.phone, `ip-${randomUUID()}`)).toEqual({ ok: true })
    expect(await trackOrder(order.number, customer.phone, '000000')).toBeNull()
    expect(await trackOrder(order.number, stranger, (await devLastOtp(customer.phone))!)).toBeNull()

    await requestTrackingCode(order.number, customer.phone, `ip-${randomUUID()}`)
    const view = await trackOrder(order.number, customer.phone, (await devLastOtp(customer.phone))!)
    expect(view?.number).toBe(order.number)
    expect(view?.items[0]?.events.map((e) => e.stage)).toContain('FABRIC_READY')
    // A guest sees progress, not contact details or money.
    const text = JSON.stringify(view)
    expect(text).not.toContain(customer.phone)
    expect(text).not.toMatch(/amountPaid|"total"|balance/)
  })
})
