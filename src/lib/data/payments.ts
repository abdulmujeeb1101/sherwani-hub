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
 *
 * A Razorpay capture for a payment we had already closed (money taken at the counter, the order
 * changed or cancelled while the customer's payment window was open) is still real money: it is
 * kept, and applyPayment lines up a refund for whatever the order no longer needs.
 */
export async function markPaymentPaid(paymentId: string, evidence: PaymentEvidence): Promise<'APPLIED' | 'ALREADY_APPLIED'> {
  return db.$transaction(
    async (tx) => {
      const found = await tx.payment.findUnique({ where: { id: paymentId }, select: { orderId: true } })
      if (!found) throw new PaymentError('NOT_FOUND')
      // The order first, then the payment: the same order as the counter and cancel paths, so two
      // of them at once wait for each other instead of deadlocking.
      if (found.orderId) await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${found.orderId} FOR UPDATE`
      const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } })
      if (payment.status === 'PAID') {
        if (evidence.providerPaymentId && payment.providerPaymentId && evidence.providerPaymentId !== payment.providerPaymentId) {
          // A second, different payment for something already paid: the money needs refunding.
          console.error(`Payment ${paymentId} was paid again by ${evidence.providerPaymentId}; refund it.`)
        }
        return 'ALREADY_APPLIED'
      }
      const lateCapture = payment.status === 'FAILED' && evidence.method === 'RAZORPAY' && Boolean(evidence.providerPaymentId)
      if (payment.status !== 'CREATED' && !lateCapture) throw new PaymentError('NOT_PAYABLE')
      if (evidence.amount !== payment.amount) throw new PaymentError('AMOUNT_MISMATCH')

      // Only one report can move it on; a second one waits for the row and finds it PAID.
      const { count } = await tx.payment.updateMany({
        where: { id: paymentId, status: payment.status },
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
  await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${payment.orderId} FOR UPDATE`
  const before = await tx.order.findUniqueOrThrow({ where: { id: payment.orderId } })
  // Never more than the order still needs: the rest is lined up as a refund for the owner to send
  // (Admin → the order → Refunds), e.g. an old link paid after the money was taken at the counter.
  const owed = before.status === 'CANCELLED' ? 0 : Math.max(0, before.total - before.amountPaid)
  const kept = Math.min(payment.amount, owed)
  if (kept < payment.amount) {
    await tx.refund.create({
      data: {
        paymentId: payment.id,
        amount: payment.amount - kept,
        reason: before.status === 'CANCELLED' ? 'Paid after the order was cancelled' : 'Paid more than was owed',
        status: 'CREATED',
      },
    })
  }
  const order = await tx.order.update({
    where: { id: before.id },
    data: { amountPaid: { increment: kept } },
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

  if (before.status === 'PENDING_PAYMENT' && status !== 'PENDING_PAYMENT' && status !== 'CANCELLED' && !order.customer.deletedAt) {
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
    const payment =
      open ??
      (await tx.payment.create({
        data: {
          orderId,
          purpose: order.advanceDue >= order.total ? 'FULL' : 'ADVANCE',
          method: paymentProvider().name,
          amount: due,
        },
      }))
    await closeOtherLinks(tx, orderId, payment.id)
    return { ok: true, paymentId: payment.id }
  })
}

/**
 * A payment for the whole balance and the link to pay it: the shop's own /pay page, which opens
 * Razorpay (or the stand-in), so it works without Razorpay payment links. Reuses an open one.
 */
export async function balancePaymentLink(orderId: string): Promise<{ paymentId: string; url: string; balance: number } | null> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } })
    const balance = order.total - order.amountPaid
    if (balance <= 0 || order.status === 'CANCELLED') return null
    const open = await tx.payment.findFirst({
      where: { orderId, purpose: 'BALANCE', status: 'CREATED', amount: balance },
      orderBy: { createdAt: 'desc' },
    })
    const payment =
      open ?? (await tx.payment.create({ data: { orderId, purpose: 'BALANCE', method: paymentProvider().name, amount: balance } }))
    await closeOtherLinks(tx, orderId, payment.id)
    return { paymentId: payment.id, url: `${appUrl()}/pay/${payment.id}`, balance }
  })
}

/**
 * Closes an order's open payment links (except `keep`), so an old link for an old amount can't be
 * paid as well. A customer who pays one anyway still gets their money applied or refunded
 * (markPaymentPaid). Alteration payments are separate and stay open.
 */
export async function closeOtherLinks(tx: Tx, orderId: string, keep?: string): Promise<void> {
  await tx.payment.updateMany({
    where: { orderId, status: 'CREATED', purpose: { not: 'ALTERATION' }, ...(keep ? { id: { not: keep } } : {}) },
    data: { status: 'FAILED' },
  })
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
