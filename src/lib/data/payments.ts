// Payments: marking one paid (safe to report any number of times), what that does to its order
// (amount paid, status, receipt, the "order confirmed" message), failures and trying again.
import type { PaymentMethod, Prisma } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { completeOrderIfDone } from '@/lib/data/completion'
import { issueReceipt } from '@/lib/data/documents'
import { deriveOrderStatus } from '@/lib/domain/stages'
import { enqueueMessage } from '@/lib/integrations/messaging/outbox'
import { paymentProvider } from '@/lib/integrations/payments'
import { formatINR } from '@/lib/money'

type Tx = Prisma.TransactionClient

export type PaymentErrorCode = 'NOT_FOUND' | 'AMOUNT_MISMATCH' | 'NOT_PAYABLE'

export class PaymentError extends Error {
  constructor(readonly code: PaymentErrorCode) {
    super(code)
    this.name = 'PaymentError'
  }
}

export type PaymentEvidence = {
  providerPaymentId?: string
  method: PaymentMethod
  /** Paise, as the provider reports it. Must match the payment exactly. */
  amount: number
  raw?: unknown
}

const appUrl = () => process.env.APP_URL ?? 'http://localhost:3000'

/**
 * Marks a payment paid and applies it to its order. Idempotent: the same payment reported again
 * (a webhook and the browser both, or twice at once) returns ALREADY_APPLIED and changes nothing.
 */
export async function markPaymentPaid(paymentId: string, evidence: PaymentEvidence): Promise<'APPLIED' | 'ALREADY_APPLIED'> {
  return db.$transaction(
    async (tx) => {
      const payment = await tx.payment.findUnique({ where: { id: paymentId } })
      if (!payment) throw new PaymentError('NOT_FOUND')
      if (payment.status === 'PAID') {
        if (evidence.providerPaymentId && payment.providerPaymentId && evidence.providerPaymentId !== payment.providerPaymentId) {
          // A second, different payment for something already paid: the money needs refunding.
          console.error(`Payment ${paymentId} was paid again by ${evidence.providerPaymentId}; refund it.`)
        }
        return 'ALREADY_APPLIED'
      }
      if (payment.status !== 'CREATED') throw new PaymentError('NOT_PAYABLE')
      if (evidence.amount !== payment.amount) throw new PaymentError('AMOUNT_MISMATCH')

      // Only one report can move it from CREATED; a second one waits for the row and finds it PAID.
      const { count } = await tx.payment.updateMany({
        where: { id: paymentId, status: 'CREATED' },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          method: evidence.method,
          providerPaymentId: evidence.providerPaymentId ?? null,
          ...(evidence.raw === undefined ? {} : { raw: evidence.raw as Prisma.InputJsonValue }),
        },
      })
      if (count === 0) {
        const now = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } })
        if (now.status === 'PAID') return 'ALREADY_APPLIED'
        throw new PaymentError('NOT_PAYABLE')
      }
      await applyPayment(tx, paymentId)
      return 'APPLIED'
    },
    { timeout: 15_000, maxWait: 10_000 },
  )
}

/**
 * What a paid payment does to its order: adds to the amount paid, moves the status on, issues the
 * receipt, and the first time the advance is covered, sends "order confirmed".
 */
export async function applyPayment(tx: Tx, paymentId: string): Promise<void> {
  const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } })
  // Gift-card and swatch-kit payments come with Task 27.
  if (!payment.orderId) return
  // An alteration is paid apart from the order: its money doesn't change the order's totals.
  if (payment.purpose === 'ALTERATION') {
    await issueReceipt(tx, payment.id)
    return
  }
  const before = await tx.order.findUniqueOrThrow({ where: { id: payment.orderId } })
  const order = await tx.order.update({
    where: { id: before.id },
    data: { amountPaid: { increment: payment.amount } },
    include: { items: { select: { stage: true } }, customer: true },
  })
  const status = deriveOrderStatus({
    cancelled: order.status === 'CANCELLED',
    amountPaid: order.amountPaid,
    advanceDue: order.advanceDue,
    total: order.total,
    fulfilment: order.fulfilment,
    dispatched: order.dispatchedAt !== null,
    items: order.items,
  })
  if (status !== order.status) {
    await tx.order.update({ where: { id: order.id }, data: { status, ...(status === 'COMPLETED' ? { completedAt: new Date() } : {}) } })
  }
  await issueReceipt(tx, payment.id)
  await completeOrderIfDone(order.id, tx)

  if (before.status === 'PENDING_PAYMENT' && status !== 'PENDING_PAYMENT' && !order.customer.deletedAt) {
    await enqueueMessage(
      {
        channel: 'WHATSAPP',
        to: order.customer.phone,
        template: 'ORDER_CONFIRMED',
        vars: { number: order.number, amount: formatINR(order.amountPaid), link: `${appUrl()}/account/orders/${order.number}` },
        customerId: order.customerId,
        orderId: order.id,
      },
      { tx },
    )
  }
}

/** The provider reported a failed or cancelled payment. */
export async function markPaymentFailed(paymentId: string, raw?: unknown): Promise<void> {
  await db.payment.updateMany({
    where: { id: paymentId, status: 'CREATED' },
    data: { status: 'FAILED', ...(raw === undefined ? {} : { raw: raw as Prisma.InputJsonValue }) },
  })
}

/** What is still due now on an order: the rest of the advance. */
function dueNow(order: { advanceDue: number; amountPaid: number }): number {
  return Math.max(0, order.advanceDue - order.amountPaid)
}

/**
 * A payment to try again with, for an order still waiting for its advance: the open one if there
 * is one, otherwise a new one for what is due.
 */
export async function retryPayment(
  orderId: string,
  customerId: string,
): Promise<{ ok: true; paymentId: string } | { ok: false; code: 'NOT_FOUND' | 'NOTHING_DUE' }> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`
    const order = await tx.order.findFirst({ where: { id: orderId, customerId } })
    if (!order) return { ok: false, code: 'NOT_FOUND' }
    const due = dueNow(order)
    if (order.status !== 'PENDING_PAYMENT' || due === 0) return { ok: false, code: 'NOTHING_DUE' }
    const open = await tx.payment.findFirst({ where: { orderId, status: 'CREATED', amount: due }, orderBy: { createdAt: 'desc' } })
    if (open) return { ok: true, paymentId: open.id }
    const payment = await tx.payment.create({
      data: {
        orderId,
        purpose: order.advanceDue >= order.total ? 'FULL' : 'ADVANCE',
        method: paymentProvider().name,
        amount: due,
      },
    })
    return { ok: true, paymentId: payment.id }
  })
}

/**
 * A payment for the whole balance and the link to pay it: the shop's own /pay page, which opens
 * Razorpay (or the stand-in), so it works without Razorpay payment links. Reuses an open one.
 */
export async function balancePaymentLink(orderId: string): Promise<{ paymentId: string; url: string; balance: number } | null> {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } })
  const balance = order.total - order.amountPaid
  if (balance <= 0 || order.status === 'CANCELLED') return null
  const open = await db.payment.findFirst({
    where: { orderId, purpose: 'BALANCE', status: 'CREATED', amount: balance },
    orderBy: { createdAt: 'desc' },
  })
  const payment =
    open ?? (await db.payment.create({ data: { orderId, purpose: 'BALANCE', method: paymentProvider().name, amount: balance } }))
  return { paymentId: payment.id, url: `${appUrl()}/pay/${payment.id}`, balance }
}

/** A payment of one of this customer's own orders, or null. */
export function customerPayment(paymentId: string, customerId: string) {
  return db.payment.findFirst({ where: { id: paymentId, order: { customerId } }, include: { order: true } })
}

/** Starts the payment with the provider the first time it is opened (Razorpay needs an order id). */
export async function ensureProviderOrder(paymentId: string): Promise<{ providerOrderId: string }> {
  const payment = await db.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: { select: { number: true } } } })
  if (payment.providerOrderId) return { providerOrderId: payment.providerOrderId }
  const { providerOrderId } = await paymentProvider().createIntent({
    paymentId,
    amount: payment.amount,
    receipt: payment.order?.number ?? paymentId,
  })
  await db.payment.updateMany({ where: { id: paymentId, providerOrderId: null }, data: { providerOrderId } })
  const saved = await db.payment.findUniqueOrThrow({ where: { id: paymentId } })
  return { providerOrderId: saved.providerOrderId ?? providerOrderId }
}
