// Money that arrives when nothing is owed, refunds staff can finish, dispatch with a balance,
// cancelling after work started, unpaid orders that never pay, and the hand-over-only delivery.
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Stage, StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { saveAddress } from '@/lib/data/account'
import { cancelOrder, getOrderForStaff, processRefund, recordOfflinePayment, sendBalanceLink, setTracking } from '@/lib/data/admin-orders'
import { expirePendingOrders, placeOrder, type CheckoutInput } from '@/lib/data/checkout'
import { dashboard } from '@/lib/data/dashboard'
import { activeLoad } from '@/lib/data/load'
import { balancePaymentLink, markPaymentPaid } from '@/lib/data/payments'
import { moveStage } from '@/lib/data/production'
import { seed, STAFF_EMAILS } from '../../prisma/seed-data'
import { customerWithQuote } from './helpers'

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

const razorpay = (amount: number) => ({ providerPaymentId: `pay_${randomUUID().slice(0, 14)}`, method: 'RAZORPAY' as const, amount })

/** An order for one quoted outfit at `price` (₹20,000 by default) whose advance (half) is paid. */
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

const setStage = (itemId: string, stage: Stage, extra: Record<string, unknown> = {}) =>
  db.orderItem.update({ where: { id: itemId }, data: { stage, ...extra } })

describe('money that arrives when nothing is owed', () => {
  it('closes open payment links once the money is taken at the counter', async () => {
    const { order } = await paidOrder()
    const link = await sendBalanceLink(order.id, sales)
    await recordOfflinePayment(order.id, { method: 'CASH', amount: 1000000 }, sales)
    expect((await db.payment.findUniqueOrThrow({ where: { id: link.paymentId } })).status).toBe('FAILED')
  })

  it('a link for a new balance closes the link for the old one', async () => {
    const { order } = await paidOrder()
    const old = await db.payment.create({ data: { orderId: order.id, purpose: 'BALANCE', method: 'TEST', amount: 1200000 } })
    const link = await balancePaymentLink(order.id)
    expect(link?.paymentId).not.toBe(old.id)
    expect((await db.payment.findUniqueOrThrow({ where: { id: old.id } })).status).toBe('FAILED')
  })

  it('keeps a late online payment, applies only what is owed, and lines up the rest to refund', async () => {
    const { order } = await paidOrder()
    const link = await sendBalanceLink(order.id, sales)
    await recordOfflinePayment(order.id, { method: 'CASH', amount: 400000 }, sales)
    // The customer had the Razorpay window open and finishes paying the old ₹10,000 link.
    expect(await markPaymentPaid(link.paymentId, razorpay(1000000))).toBe('APPLIED')

    const after = await db.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(after.amountPaid).toBe(after.total)
    expect((await db.payment.findUniqueOrThrow({ where: { id: link.paymentId } })).status).toBe('PAID')
    const refund = await db.refund.findFirstOrThrow({ where: { paymentId: link.paymentId } })
    expect(refund).toMatchObject({ amount: 400000, status: 'CREATED', staffId: null })
    expect(refund.reason).toMatch(/more than/i)
  })

  it('a late payment on a cancelled order is lined up to refund in full', async () => {
    const { order } = await paidOrder()
    const link = await sendBalanceLink(order.id, sales)
    await cancelOrder(order.id, owner, { reason: 'Wedding off', refund: 'CREDIT' })
    const before = await db.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(await markPaymentPaid(link.paymentId, razorpay(1000000))).toBe('APPLIED')
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).amountPaid).toBe(before.amountPaid)
    expect(await db.refund.findFirstOrThrow({ where: { paymentId: link.paymentId } })).toMatchObject({ amount: 1000000, status: 'CREATED' })
  })
})

describe('refunds staff can finish', () => {
  it('the owner sends a lined-up refund, or gives it as store credit; sales cannot', async () => {
    const { customer, order } = await paidOrder()
    const link = await sendBalanceLink(order.id, sales)
    await recordOfflinePayment(order.id, { method: 'CASH', amount: 1000000 }, sales)
    await markPaymentPaid(link.paymentId, razorpay(1000000))
    const refund = await db.refund.findFirstOrThrow({ where: { paymentId: link.paymentId } })

    await expect(processRefund(refund.id, sales, { as: 'REFUND' })).rejects.toMatchObject({ code: 'NOT_ALLOWED' })
    await processRefund(refund.id, owner, { as: 'CREDIT' })
    expect(await db.refund.findUniqueOrThrow({ where: { id: refund.id } })).toMatchObject({ status: 'PROCESSED', staffId: owner.id })
    expect(await db.creditLedger.findFirstOrThrow({ where: { customerId: customer.id, orderId: order.id } })).toMatchObject({ amount: 1000000, reason: 'REFUND_AS_CREDIT' })
    await expect(processRefund(refund.id, owner, { as: 'REFUND' })).rejects.toMatchObject({ code: 'ALREADY_DONE' })
  })

  it('waiting refunds show on the order page and the dashboard until the owner finishes them', async () => {
    const { order } = await paidOrder()
    const link = await sendBalanceLink(order.id, sales)
    await recordOfflinePayment(order.id, { method: 'CASH', amount: 1000000 }, sales)
    await markPaymentPaid(link.paymentId, razorpay(1000000))
    const refund = await db.refund.findFirstOrThrow({ where: { paymentId: link.paymentId } })

    const page = await getOrderForStaff(order.id)
    expect(page?.payments.flatMap((p) => p.refunds.map((r) => r.id))).toContain(refund.id)
    expect((await dashboard()).refundsToMake).toContainEqual(
      expect.objectContaining({ id: refund.id, amount: 1000000, status: 'CREATED', orderId: order.id, number: order.number, method: 'RAZORPAY' }),
    )

    await processRefund(refund.id, owner, { as: 'REFUND' })
    expect((await dashboard()).refundsToMake.map((r) => r.id)).not.toContain(refund.id)
  })

  it('retries a refund that failed, and records cash handed back', async () => {
    const { order } = await paidOrder()
    await recordOfflinePayment(order.id, { method: 'CASH', amount: 400000 }, sales)
    await cancelOrder(order.id, owner, { reason: 'Moved abroad', refund: 'REFUND' })
    const refunds = await db.refund.findMany({ where: { payment: { orderId: order.id } } })
    const cash = refunds.find((r) => r.status === 'CREATED')!
    expect(cash.amount).toBe(400000)
    await processRefund(cash.id, owner, { as: 'REFUND' })
    expect((await db.refund.findUniqueOrThrow({ where: { id: cash.id } })).status).toBe('PROCESSED')

    const failed = await db.refund.create({ data: { paymentId: cash.paymentId, amount: 100, reason: 'test', status: 'FAILED', staffId: owner.id } })
    await processRefund(failed.id, owner, { as: 'REFUND' })
    expect((await db.refund.findUniqueOrThrow({ where: { id: failed.id } })).status).toBe('PROCESSED')
  })
})

describe('dispatch with a balance', () => {
  it("doesn't send a courier order out unpaid, unless the owner overrides with a reason", async () => {
    const { order, item } = await paidOrder(2000000, {}, async (customerId) => {
      const address = await saveAddress(customerId, { name: 'A', phone: '9876543210', line1: '1 Road', city: 'Pune', stateCode: '27', postalCode: '411001', country: 'IN' })
      if (!address.ok) throw new Error('address')
      return { fulfilment: 'COURIER_IN', addressId: address.address.id }
    })
    await setStage(item.id, 'READY')
    const tracking = { courierName: 'Delhivery', trackingNumber: 'DL9', trackingUrl: '' }
    await expect(setTracking(order.id, tracking, sales)).rejects.toMatchObject({ code: 'BALANCE_DUE' })
    await expect(setTracking(order.id, tracking, owner, { override: true })).rejects.toMatchObject({ code: 'REASON_REQUIRED' })
    await setTracking(order.id, tracking, owner, { override: true, reason: 'Trusted customer, pays on delivery' })
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('DISPATCHED')
  })
})

describe('cancelling after work started', () => {
  it('keeps the advance and gives back what was paid beyond it', async () => {
    const { customer, order, item } = await paidOrder()
    await recordOfflinePayment(order.id, { method: 'CASH', amount: 600000 }, sales)
    await setStage(item.id, 'CUTTING', { measurementStatus: 'CONFIRMED' })
    await cancelOrder(order.id, owner, { reason: 'Changed their mind', refund: 'CREDIT' })
    expect(await db.creditLedger.findFirstOrThrow({ where: { customerId: customer.id, orderId: order.id } })).toMatchObject({ amount: 600000 })
  })
})

describe('unpaid orders', () => {
  it("don't count as work in the workshop", async () => {
    const before = await activeLoad()
    const { customer } = await customerWithQuote(2000000)
    const placed = await placeOrder(customer.id, { fulfilment: 'PICKUP', rush: false })
    expect(placed.ok).toBe(true)
    expect(await activeLoad()).toBe(before)
  })

  it('are cancelled after 48 hours, freeing the coupon and returning store credit', async () => {
    const coupon = await db.coupon.create({ data: { code: `E${randomUUID().slice(0, 8).toUpperCase()}`, kind: 'FLAT', value: 10000, usageLimit: 1 } })
    const { customer } = await customerWithQuote(2000000)
    await db.creditLedger.create({ data: { customerId: customer.id, amount: 300000, reason: 'ADJUST' } })
    const placed = await placeOrder(customer.id, { fulfilment: 'PICKUP', rush: false, couponCode: coupon.code, useCredit: true })
    if (!placed.ok) throw new Error(placed.code)
    const fresh = await customerWithQuote(2000000)
    const recent = await placeOrder(fresh.customer.id, { fulfilment: 'PICKUP', rush: false })
    if (!recent.ok) throw new Error(recent.code)
    await db.order.update({ where: { id: placed.orderId }, data: { createdAt: new Date(Date.now() - 49 * 3600_000) } })

    await expirePendingOrders(new Date())

    const expired = await db.order.findUniqueOrThrow({ where: { id: placed.orderId } })
    expect(expired).toMatchObject({ status: 'CANCELLED' })
    expect(expired.cancelReason).toMatch(/48 hours/)
    expect(await db.couponRedemption.count({ where: { couponId: coupon.id } })).toBe(0)
    expect(await db.payment.count({ where: { orderId: placed.orderId, status: 'CREATED' } })).toBe(0)
    const credit = await db.creditLedger.aggregate({ where: { customerId: customer.id }, _sum: { amount: true } })
    expect(credit._sum.amount).toBe(300000)
    expect((await db.order.findUniqueOrThrow({ where: { id: recent.orderId } })).status).toBe('PENDING_PAYMENT')
  })

  it('count as an earlier order for first-order coupons', async () => {
    const coupon = await db.coupon.create({ data: { code: `F${randomUUID().slice(0, 8).toUpperCase()}`, kind: 'FLAT', value: 10000, firstOrderOnly: true } })
    const { customer } = await customerWithQuote(2000000)
    const first = await placeOrder(customer.id, { fulfilment: 'PICKUP', rush: false, couponCode: coupon.code })
    expect(first.ok).toBe(true)
    const quote = await db.quote.create({ data: { customerId: customer.id, garmentType: 'KURTA_SET', description: 'Second', status: 'ACCEPTED', price: 500000, makingDays: 14, validUntil: new Date(Date.now() + 86_400_000) } })
    const cart = await db.cart.findUniqueOrThrow({ where: { customerId: customer.id } })
    await db.cartItem.create({ data: { cartId: cart.id, kind: 'QUOTE', quoteId: quote.id } })
    expect(await placeOrder(customer.id, { fulfilment: 'PICKUP', rush: false, couponCode: coupon.code })).toMatchObject({ ok: false, code: 'COUPON_FIRST_ORDER_ONLY' })
  })
})

describe('the desk', () => {
  it('delivery only goes through the hand-over, which issues the tax invoice', async () => {
    const { order, item } = await paidOrder()
    await recordOfflinePayment(order.id, { method: 'CASH', amount: 1000000 }, sales)
    const ready = await setStage(item.id, 'READY')
    await expect(moveStage(item.id, 'DELIVERED', owner, { expectedVersion: ready.version })).rejects.toMatchObject({ code: 'USE_HAND_OVER' })
  })

  it('takes counter payments in whole rupees', async () => {
    const { order } = await paidOrder()
    await expect(recordOfflinePayment(order.id, { method: 'CASH', amount: 400050 }, sales)).rejects.toMatchObject({ code: 'BAD_INPUT' })
  })
})
