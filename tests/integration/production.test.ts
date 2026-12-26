import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Stage, StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { saveAddress } from '@/lib/data/account'
import { cancelOrder, markDelivered, recordOfflinePayment, sendBalanceLink, setTracking } from '@/lib/data/admin-orders'
import { placeOrder, type CheckoutInput } from '@/lib/data/checkout'
import { markPaymentPaid } from '@/lib/data/payments'
import { assignItem, moveStage, productionBoard, tailorItemView } from '@/lib/data/production'
import { orderTimeline } from '@/lib/data/tracking'
import { seed, STAFF_EMAILS } from '../../prisma/seed-data'
import { customerWithQuote } from './helpers'

let owner: StaffUser
let sales: StaffUser
let tailor: StaffUser

beforeAll(async () => {
  await seed(db, { log: () => {} })
  const staff = await Promise.all(STAFF_EMAILS.map((email) => db.staffUser.findUniqueOrThrow({ where: { email } })))
  owner = staff[0]!
  sales = staff[1]!
  tailor = staff[2]!
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

/** An order whose advance is paid: one quoted sherwani at `price`. */
async function paidOrder(price = 2000000, input: Partial<CheckoutInput> = {}, beforePlacing?: (customerId: string) => Promise<Partial<CheckoutInput>>) {
  const { customer } = await customerWithQuote(price)
  const extra = beforePlacing ? await beforePlacing(customer.id) : {}
  const placed = await placeOrder(customer.id, { fulfilment: 'PICKUP', rush: false, ...input, ...extra })
  if (!placed.ok || !placed.paymentId) throw new Error('expected an order waiting for payment')
  const payment = await db.payment.findUniqueOrThrow({ where: { id: placed.paymentId } })
  await markPaymentPaid(payment.id, { providerPaymentId: `test_pay_${randomUUID()}`, method: 'TEST', amount: payment.amount })
  const order = await db.order.findUniqueOrThrow({ where: { id: placed.orderId }, include: { items: true } })
  return { customer, order, item: order.items[0]! }
}

async function setStage(itemId: string, stage: Stage, extra: Record<string, unknown> = {}) {
  return db.orderItem.update({ where: { id: itemId }, data: { stage, ...extra } })
}

describe('moveStage', () => {
  it('moves the item on, records it, and tells the customer on WhatsApp', async () => {
    const { customer, order, item } = await paidOrder()

    await moveStage(item.id, 'FABRIC_READY', sales, { expectedVersion: item.version })

    const moved = await db.orderItem.findUniqueOrThrow({ where: { id: item.id } })
    expect(moved).toMatchObject({ stage: 'FABRIC_READY', version: item.version + 1 })
    expect(await db.stageEvent.count({ where: { orderItemId: item.id, fromStage: 'NEW', toStage: 'FABRIC_READY', staffId: sales.id } })).toBe(1)
    const message = await db.notification.findFirst({ where: { orderId: order.id, template: 'STAGE_UPDATE' } })
    expect(message).toMatchObject({ to: customer.phone, channel: 'WHATSAPP' })
  })

  it('refuses a move made from an out-of-date screen', async () => {
    const { item } = await paidOrder()
    await moveStage(item.id, 'FABRIC_READY', sales, { expectedVersion: item.version })
    await expect(moveStage(item.id, 'CUTTING', sales, { expectedVersion: item.version })).rejects.toMatchObject({ code: 'STALE' })
  })

  it("doesn't start an order whose advance isn't paid", async () => {
    const { customer } = await customerWithQuote(2000000)
    const placed = await placeOrder(customer.id, { fulfilment: 'PICKUP', rush: false })
    if (!placed.ok) throw new Error(placed.code)
    const [item] = await db.orderItem.findMany({ where: { orderId: placed.orderId } })
    await expect(moveStage(item!.id, 'FABRIC_READY', sales, { expectedVersion: item!.version })).rejects.toMatchObject({ code: 'AWAITING_PAYMENT' })
  })

  it('needs confirmed measurements before cutting', async () => {
    const { item } = await paidOrder()
    const ready = await setStage(item.id, 'FABRIC_READY')
    await expect(moveStage(item.id, 'CUTTING', tailor, { expectedVersion: ready.version })).rejects.toMatchObject({
      code: 'MEASUREMENTS_NOT_CONFIRMED',
    })
    const confirmed = await setStage(item.id, 'FABRIC_READY', { measurementStatus: 'CONFIRMED' })
    await moveStage(item.id, 'CUTTING', tailor, { expectedVersion: confirmed.version })
    expect((await db.orderItem.findUniqueOrThrow({ where: { id: item.id } })).stage).toBe('CUTTING')
  })

  it("attaches stage photos the customer can see, but never someone else's file", async () => {
    const { customer, item } = await paidOrder()
    const photo = await db.file.create({ data: { key: `private/stage-${randomUUID()}.webp`, visibility: 'PRIVATE', mime: 'image/webp', size: 10, staffId: tailor.id } })
    const strangers = await db.file.create({
      data: { key: `private/x-${randomUUID()}.webp`, visibility: 'PRIVATE', mime: 'image/webp', size: 10, customerId: (await customerWithQuote(1)).customer.id },
    })

    await expect(
      moveStage(item.id, 'FABRIC_READY', tailor, { expectedVersion: item.version, mediaFileIds: [strangers.id] }),
    ).rejects.toMatchObject({ code: 'BAD_MEDIA' })
    await moveStage(item.id, 'FABRIC_READY', tailor, { expectedVersion: item.version, mediaFileIds: [photo.id] })

    expect((await db.file.findUniqueOrThrow({ where: { id: photo.id } })).customerId).toBe(customer.id)
    expect(await db.stageMedia.count({ where: { fileId: photo.id } })).toBe(1)
  })

  it('keeps a stage clip as a video, for the customer and the tailor', async () => {
    const { order, item } = await paidOrder()
    const clip = await db.file.create({ data: { key: `private/stage-${randomUUID()}.mp4`, visibility: 'PRIVATE', mime: 'video/mp4', size: 10, staffId: tailor.id } })
    await moveStage(item.id, 'FABRIC_READY', tailor, { expectedVersion: item.version, mediaFileIds: [clip.id] })

    const timeline = await orderTimeline(order.id)
    expect(timeline?.items[0]?.events.flatMap((e) => e.media)).toContainEqual({ url: `/api/files/${clip.id}`, kind: 'video' })
    expect((await tailorItemView(item.id)).stageMedia).toContainEqual({ stage: 'FABRIC_READY', url: `/api/files/${clip.id}`, kind: 'video' })
  })

  it('sends "ready" with a link to pay the balance when the last outfit is ready', async () => {
    const { order, item } = await paidOrder()
    const finishing = await setStage(item.id, 'FINISHING', { measurementStatus: 'CONFIRMED' })

    await moveStage(item.id, 'READY', sales, { expectedVersion: finishing.version })

    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('READY_FOR_PICKUP')
    const ready = await db.notification.findFirstOrThrow({ where: { orderId: order.id, template: 'ORDER_READY' } })
    expect((ready.vars as { link: string }).link).toMatch(/\/pay\//)
    expect(await db.payment.count({ where: { orderId: order.id, purpose: 'BALANCE', status: 'CREATED', amount: 1000000 } })).toBe(1)
  })
})

describe('assignItem', () => {
  it('lets owner or sales give an outfit to a tailor with a trial date, and the board filters by tailor', async () => {
    const { item } = await paidOrder()
    await expect(assignItem(item.id, { tailorId: tailor.id, trialDate: '2027-01-20' }, tailor)).rejects.toMatchObject({ code: 'NOT_ALLOWED' })
    await expect(assignItem(item.id, { tailorId: sales.id, trialDate: null }, owner)).rejects.toMatchObject({ code: 'BAD_INPUT' })
    await expect(assignItem(item.id, { tailorId: tailor.id, trialDate: '20-01-2027' }, owner)).rejects.toMatchObject({ code: 'BAD_INPUT' })

    await assignItem(item.id, { tailorId: tailor.id, trialDate: '2027-01-20' }, sales)

    expect(await tailorItemView(item.id)).toMatchObject({ tailorName: tailor.name, trialDate: '2027-01-20' })
    const ids = (board: Awaited<ReturnType<typeof productionBoard>>) => Object.values(board).flat().map((i) => i.id)
    expect(ids(await productionBoard({ tailorId: tailor.id }))).toContain(item.id)
    expect(ids(await productionBoard({ tailorId: 'NONE' }))).not.toContain(item.id)
    expect(ids(await productionBoard())).toContain(item.id)
    expect(await db.auditLog.count({ where: { entityId: item.id, action: 'item.assign' } })).toBe(1)

    await assignItem(item.id, { tailorId: null, trialDate: null }, owner)
    expect(ids(await productionBoard({ tailorId: 'NONE' }))).toContain(item.id)
  })
})

describe('tailorItemView', () => {
  it("shows the work, but no customer contact details or money anywhere in it", async () => {
    const { customer, order, item } = await paidOrder()
    await db.customer.update({ where: { id: customer.id }, data: { name: 'Imran Qureshi', email: 'imran@example.com' } })

    const view = await tailorItemView(item.id)

    const keys = new Set<string>()
    const walk = (v: unknown) => {
      if (Array.isArray(v)) v.forEach(walk)
      else if (v && typeof v === 'object') for (const [k, inner] of Object.entries(v)) {
        keys.add(k)
        walk(inner)
      }
    }
    walk(view)
    for (const banned of ['phone', 'email', 'address', 'payments', 'amountPaid', 'total', 'balance']) expect(keys.has(banned)).toBe(false)
    const text = JSON.stringify(view)
    expect(text).not.toContain(customer.phone)
    expect(text).not.toContain('Qureshi')
    expect(view).toMatchObject({ orderNumber: order.number, customerFirstName: 'Imran' })
  })
})

describe('order desk', () => {
  it('records a payment at the counter, but never more than is owed', async () => {
    const { order } = await paidOrder()
    await recordOfflinePayment(order.id, { method: 'CASH', amount: 400000 }, sales)
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).amountPaid).toBe(1400000)
    expect(await db.payment.count({ where: { orderId: order.id, method: 'CASH', status: 'PAID', recordedById: sales.id } })).toBe(1)
    await expect(recordOfflinePayment(order.id, { method: 'UPI_COUNTER', amount: 700000 }, sales)).rejects.toMatchObject({ code: 'OVERPAY' })
    await expect(recordOfflinePayment(order.id, { method: 'CASH', amount: 100000 }, tailor)).rejects.toMatchObject({ code: 'NOT_ALLOWED' })
  })

  it('sends a link to pay the balance, and reuses it', async () => {
    const { order } = await paidOrder()
    const first = await sendBalanceLink(order.id, sales)
    const again = await sendBalanceLink(order.id, sales)
    expect(again.paymentId).toBe(first.paymentId)
    expect(first.url).toMatch(new RegExp(`/pay/${first.paymentId}$`))
    expect(await db.notification.count({ where: { orderId: order.id, template: 'BALANCE_LINK' } })).toBe(2)
  })

  it('dispatches a courier order once everything is ready', async () => {
    const { item, order } = await paidOrder(2000000, {}, async (customerId) => {
      const address = await saveAddress(customerId, { name: 'A', phone: '9876543210', line1: '1 Road', city: 'Pune', stateCode: '27', postalCode: '411001', country: 'IN' })
      if (!address.ok) throw new Error('address')
      return { fulfilment: 'COURIER_IN', addressId: address.address.id }
    })
    const tracking = { courierName: 'Delhivery', trackingNumber: 'DL123', trackingUrl: 'https://example.com/track/DL123' }
    await expect(setTracking(order.id, tracking, sales)).rejects.toMatchObject({ code: 'NOT_READY' })

    await setStage(item.id, 'READY')
    // The balance is paid first (an unpaid order can't go out: see money-guards.test.ts).
    await recordOfflinePayment(order.id, { method: 'UPI_COUNTER', amount: order.total - order.amountPaid }, sales)
    await setTracking(order.id, tracking, sales)

    expect(await db.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({ status: 'DISPATCHED', trackingNumber: 'DL123' })
    expect(await db.notification.count({ where: { orderId: order.id, template: 'DISPATCHED' } })).toBe(1)
  })

  it('lets sales hand over only a fully paid order; the owner may override with a reason', async () => {
    const { order, item } = await paidOrder()
    await setStage(item.id, 'READY')

    await expect(markDelivered(order.id, sales)).rejects.toMatchObject({ code: 'BALANCE_DUE' })
    await expect(markDelivered(order.id, owner, { override: true })).rejects.toMatchObject({ code: 'REASON_REQUIRED' })
    await markDelivered(order.id, owner, { override: true, reason: 'Paying by bank transfer tomorrow' })

    const delivered = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true } })
    expect(delivered.items.every((i) => i.stage === 'DELIVERED')).toBe(true)
    expect(delivered).toMatchObject({ status: 'DELIVERED' })
    expect(delivered.deliveredAt).not.toBeNull()
    expect(await db.invoice.count({ where: { orderId: order.id, kind: 'TAX_INVOICE' } })).toBe(1)
    expect(await db.notification.count({ where: { orderId: order.id, template: 'DELIVERED' } })).toBe(1)
  })
})

describe('cancelOrder', () => {
  it('before cutting, gives what was paid back as store credit, and frees the coupon', async () => {
    const coupon = await db.coupon.create({ data: { code: `C${randomUUID().slice(0, 8).toUpperCase()}`, kind: 'FLAT', value: 10000, usageLimit: 1 } })
    const { customer, order } = await paidOrder(2000000, { couponCode: coupon.code })

    await cancelOrder(order.id, owner, { reason: 'Wedding postponed', refund: 'CREDIT' })

    const cancelled = await db.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(cancelled).toMatchObject({ status: 'CANCELLED', cancelReason: 'Wedding postponed' })
    const credit = await db.creditLedger.findFirstOrThrow({ where: { customerId: customer.id, orderId: order.id } })
    expect(credit).toMatchObject({ amount: cancelled.amountPaid, reason: 'REFUND_AS_CREDIT' })
    expect(await db.couponRedemption.count({ where: { couponId: coupon.id } })).toBe(0)
  })

  it('keeps the advance once cutting has started', async () => {
    const { customer, order, item } = await paidOrder()
    await setStage(item.id, 'CUTTING', { measurementStatus: 'CONFIRMED' })
    await cancelOrder(order.id, owner, { reason: 'Changed their mind', refund: 'CREDIT' })
    expect(await db.creditLedger.count({ where: { customerId: customer.id, orderId: order.id } })).toBe(0)
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('CANCELLED')
  })

  it('is for the owner only', async () => {
    const { order } = await paidOrder()
    await expect(cancelOrder(order.id, sales, { reason: 'x', refund: 'CREDIT' })).rejects.toMatchObject({ code: 'NOT_ALLOWED' })
  })
})
