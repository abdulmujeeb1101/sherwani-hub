import { createHmac, randomBytes } from 'node:crypto'
import { NextRequest } from 'next/server'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { POST as razorpayWebhook } from '@/app/api/webhooks/razorpay/route'
import { placeOrder } from '@/lib/data/checkout'
import { issueTaxInvoice } from '@/lib/data/documents'
import { markPaymentFailed, markPaymentPaid, retryPayment } from '@/lib/data/payments'
import { razorpayProvider } from '@/lib/integrations/payments/razorpay'
import { testProvider } from '@/lib/integrations/payments/test'
import { seed } from '../../prisma/seed-data'
import { customerWithQuote } from './helpers'

beforeAll(async () => {
  await seed(db, { log: () => {} })
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

const savedEnv = { ...process.env }
afterEach(() => {
  process.env = { ...savedEnv }
})

/** A placed order for `price`, waiting for its advance. */
async function pendingOrder(price = 2857500) {
  const { customer } = await customerWithQuote(price)
  const result = await placeOrder(customer.id, { fulfilment: 'PICKUP', rush: false })
  if (!result.ok || !result.paymentId) throw new Error('expected an order waiting for payment')
  const payment = await db.payment.findUniqueOrThrow({ where: { id: result.paymentId } })
  return { customer, orderId: result.orderId, payment }
}

const evidence = (amount: number) => ({ providerPaymentId: `test_pay_${randomBytes(6).toString('hex')}`, method: 'TEST' as const, amount })

describe('markPaymentPaid', () => {
  it('applies a payment once, however often it is reported', async () => {
    const { orderId, payment } = await pendingOrder()
    const proof = evidence(payment.amount)

    expect(await markPaymentPaid(payment.id, proof)).toBe('APPLIED')
    expect(await markPaymentPaid(payment.id, proof)).toBe('ALREADY_APPLIED')

    expect(await db.order.findUniqueOrThrow({ where: { id: orderId } })).toMatchObject({ amountPaid: 1428800, status: 'CONFIRMED' })
    expect(await db.invoice.count({ where: { paymentId: payment.id, kind: 'RECEIPT' } })).toBe(1)
    expect(await db.notification.count({ where: { orderId, template: 'ORDER_CONFIRMED' } })).toBe(1)
  })

  it('applies it once when two reports arrive at the same moment', async () => {
    const { orderId, payment } = await pendingOrder()
    const proof = evidence(payment.amount)
    const results = await Promise.all([markPaymentPaid(payment.id, proof), markPaymentPaid(payment.id, proof)])
    expect(results.sort()).toEqual(['ALREADY_APPLIED', 'APPLIED'])
    expect((await db.order.findUniqueOrThrow({ where: { id: orderId } })).amountPaid).toBe(1428800)
  })

  it('refuses the wrong amount', async () => {
    const { orderId, payment } = await pendingOrder()
    await expect(markPaymentPaid(payment.id, evidence(payment.amount - 100))).rejects.toMatchObject({ code: 'AMOUNT_MISMATCH' })
    expect((await db.order.findUniqueOrThrow({ where: { id: orderId } })).amountPaid).toBe(0)
  })

  it('numbers receipts one after another in the financial year', async () => {
    const a = await pendingOrder(200000)
    const b = await pendingOrder(200000)
    await markPaymentPaid(a.payment.id, evidence(a.payment.amount))
    await markPaymentPaid(b.payment.id, evidence(b.payment.amount))
    const [ra, rb] = await Promise.all([
      db.invoice.findFirstOrThrow({ where: { paymentId: a.payment.id } }),
      db.invoice.findFirstOrThrow({ where: { paymentId: b.payment.id } }),
    ])
    // Receipts are their own series ("SHR/…"), apart from GST tax invoices ("SH/…").
    expect(ra.number).toMatch(/^SHR\/\d{4}-\d{2}\/\d{4}$/)
    const seq = (n: string) => Number(n.split('/').at(-1))
    expect(seq(rb.number)).toBe(seq(ra.number) + 1)
  })

  it('lets the customer try again after a failed payment', async () => {
    const { customer, orderId, payment } = await pendingOrder()
    await markPaymentFailed(payment.id)
    await expect(markPaymentPaid(payment.id, evidence(payment.amount))).rejects.toMatchObject({ code: 'NOT_PAYABLE' })

    const retry = await retryPayment(orderId, customer.id)
    expect(retry).toMatchObject({ ok: true })
    const next = await db.payment.findUniqueOrThrow({ where: { id: retry.ok ? retry.paymentId : '' } })
    expect(next).toMatchObject({ status: 'CREATED', amount: 1428800 })
    expect(await markPaymentPaid(next.id, evidence(next.amount))).toBe('APPLIED')
  })
})

describe('payment providers', () => {
  it('the test provider accepts only its own signature', () => {
    const p = testProvider()
    expect(p.verifyCheckout({ providerOrderId: 'test_order_1', providerPaymentId: 'test_pay_1', signature: 'test_sig' })).toBe(true)
    expect(p.verifyCheckout({ providerOrderId: 'test_order_1', providerPaymentId: 'test_pay_1', signature: 'forged' })).toBe(false)
  })

  it('Razorpay checks the checkout and webhook signatures', () => {
    const p = razorpayProvider({ keyId: 'rzp_test_x', keySecret: 'key-secret', webhookSecret: 'hook-secret' })
    const signature = createHmac('sha256', 'key-secret').update('order_1|pay_1').digest('hex')
    expect(p.verifyCheckout({ providerOrderId: 'order_1', providerPaymentId: 'pay_1', signature })).toBe(true)
    expect(p.verifyCheckout({ providerOrderId: 'order_1', providerPaymentId: 'pay_2', signature })).toBe(false)
    const body = '{"event":"payment.captured"}'
    expect(p.verifyWebhook(body, createHmac('sha256', 'hook-secret').update(body).digest('hex'))).toBe(true)
    expect(p.verifyWebhook(body, 'nope')).toBe(false)
  })
})

describe('the Razorpay webhook', () => {
  function webhook(body: string, signature: string) {
    return razorpayWebhook(
      new NextRequest('http://localhost/api/webhooks/razorpay', { method: 'POST', body, headers: { 'x-razorpay-signature': signature } }),
    )
  }
  function useRazorpayEnv() {
    process.env.RAZORPAY_KEY_ID = 'rzp_test_x'
    process.env.RAZORPAY_KEY_SECRET = 'key-secret'
    process.env.RAZORPAY_WEBHOOK_SECRET = 'hook-secret'
  }

  it('refuses a bad signature', async () => {
    useRazorpayEnv()
    const res = await webhook('{"event":"payment.captured"}', 'bad-signature')
    expect(res.status).toBe(401)
  })

  it('applies a captured payment that is properly signed', async () => {
    useRazorpayEnv()
    const { orderId, payment } = await pendingOrder()
    await db.payment.update({ where: { id: payment.id }, data: { providerOrderId: `order_${randomBytes(6).toString('hex')}` } })
    const withOrder = await db.payment.findUniqueOrThrow({ where: { id: payment.id } })
    const body = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: `pay_${randomBytes(6).toString('hex')}`, order_id: withOrder.providerOrderId, amount: payment.amount, status: 'captured', method: 'upi' } } },
    })

    const res = await webhook(body, createHmac('sha256', 'hook-secret').update(body).digest('hex'))

    expect(res.status).toBe(200)
    expect(await db.payment.findUniqueOrThrow({ where: { id: payment.id } })).toMatchObject({ status: 'PAID', method: 'RAZORPAY' })
    expect((await db.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe('CONFIRMED')
  })
})

describe('issueTaxInvoice', () => {
  it('issues one tax invoice per order, with its GST lines', async () => {
    const { orderId, payment } = await pendingOrder(1000000)
    await markPaymentPaid(payment.id, evidence(payment.amount))

    const first = await issueTaxInvoice(orderId)
    const again = await issueTaxInvoice(orderId)

    expect(again.id).toBe(first.id)
    expect(first.kind).toBe('TAX_INVOICE')
    const data = first.data as { lines: { hsn: string; taxable: number }[]; total: number }
    expect(data.total).toBe(1000000)
    expect(data.lines[0]).toMatchObject({ hsn: '6203' })
  })
})
