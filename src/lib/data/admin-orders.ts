// The order desk: lists and details for staff, payments at the counter, balance links, dispatch,
// handing over, and cancelling. Every action checks the staff member's role and is audit-logged.
import { z } from 'zod'
import type { OrderStatus, PaymentMethod, Prisma, StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { can } from '@/lib/auth/permissions'
import { completeOrderIfDone } from '@/lib/data/completion'
import { issueTaxInvoice } from '@/lib/data/documents'
import { applyPayment, balancePaymentLink } from '@/lib/data/payments'
import { alterationsUntil, OrderActionError } from '@/lib/data/production'
import { canTransition, deriveOrderStatus, STAGES } from '@/lib/domain/stages'
import { enqueueMessage } from '@/lib/integrations/messaging/outbox'
import { paymentProvider } from '@/lib/integrations/payments'
import { trackingLinkFor } from '@/lib/integrations/shipping/manual'
import { formatINR } from '@/lib/money'
import { getSettings } from '@/lib/settings'

type Tx = Prisma.TransactionClient

const appUrl = () => process.env.APP_URL ?? 'http://localhost:3000'

function audit(tx: Tx, staff: StaffUser, action: string, orderId: string, after?: Record<string, unknown>) {
  return tx.auditLog.create({
    data: { staffId: staff.id, action, entity: 'Order', entityId: orderId, ...(after ? { after: after as Prisma.InputJsonObject } : {}) },
  })
}

function requireCan(staff: StaffUser, permission: Parameters<typeof can>[1]) {
  if (!can(staff.role, permission)) throw new OrderActionError('NOT_ALLOWED')
}

// ─── Reading ──────────────────────────────────────────────────────────────────

export const STATUS_FILTERS: { value: OrderStatus | 'OPEN' | 'ALL'; label: string }[] = [
  { value: 'OPEN', label: 'Open' },
  { value: 'PENDING_PAYMENT', label: 'Waiting for payment' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'IN_PRODUCTION', label: 'Being made' },
  { value: 'READY', label: 'Ready' },
  { value: 'READY_FOR_PICKUP', label: 'Ready to collect' },
  { value: 'DISPATCHED', label: 'Dispatched' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'ALL', label: 'All' },
]

export async function listOrdersForStaff(f: { status?: string; q?: string }) {
  const q = f.q?.trim()
  const status = STATUS_FILTERS.some((s) => s.value === f.status) ? f.status : 'OPEN'
  return db.order.findMany({
    where: {
      ...(status === 'ALL'
        ? {}
        : status === 'OPEN'
          ? { status: { notIn: ['COMPLETED', 'CANCELLED', 'DELIVERED'] } }
          : { status: status as OrderStatus }),
      ...(q
        ? {
            OR: [
              { number: { contains: q, mode: 'insensitive' } },
              { customer: { phone: { contains: q.replace(/[\s-]/g, '') } } },
              { customer: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true,
      number: true,
      status: true,
      total: true,
      amountPaid: true,
      eventDate: true,
      deadlineStatus: true,
      fulfilment: true,
      createdAt: true,
      customer: { select: { name: true, phone: true } },
      items: { select: { title: true, stage: true } },
    },
  })
}

export function getOrderForStaff(id: string) {
  return db.order.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, name: true, phone: true, email: true } },
      coupon: { select: { code: true } },
      items: {
        orderBy: { createdAt: 'asc' },
        include: { stageEvents: { orderBy: { createdAt: 'desc' }, take: 5, include: { staff: { select: { name: true } } } } },
      },
      lines: true,
      payments: { orderBy: { createdAt: 'asc' } },
      invoices: { orderBy: { issuedAt: 'asc' }, select: { id: true, kind: true, number: true, issuedAt: true } },
    },
  })
}

// ─── Money at the desk ────────────────────────────────────────────────────────

const OFFLINE_METHODS = ['CASH', 'UPI_COUNTER', 'CARD_COUNTER'] as const satisfies readonly PaymentMethod[]

/** Cash, or UPI/card at the counter. Never more than is still owed. */
export async function recordOfflinePayment(
  orderId: string,
  input: { method: (typeof OFFLINE_METHODS)[number]; amount: number },
  staff: StaffUser,
): Promise<void> {
  requireCan(staff, 'orders.write')
  if (!OFFLINE_METHODS.includes(input.method) || !Number.isInteger(input.amount) || input.amount <= 0) {
    throw new OrderActionError('BAD_INPUT')
  }
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`
    const order = await tx.order.findUnique({ where: { id: orderId } })
    if (!order) throw new OrderActionError('NOT_FOUND')
    if (order.status === 'CANCELLED') throw new OrderActionError('ORDER_CANCELLED')
    if (input.amount > order.total - order.amountPaid) throw new OrderActionError('OVERPAY')
    const payment = await tx.payment.create({
      data: {
        orderId,
        purpose: order.amountPaid < order.advanceDue ? 'ADVANCE' : 'BALANCE',
        method: input.method,
        amount: input.amount,
        status: 'PAID',
        paidAt: new Date(),
        recordedById: staff.id,
      },
    })
    await applyPayment(tx, payment.id)
    await audit(tx, staff, 'payment.record', orderId, { method: input.method, amount: input.amount })
  })
}

/** Sends the customer a link to pay the whole balance (on WhatsApp). */
export async function sendBalanceLink(orderId: string, staff: StaffUser): Promise<{ paymentId: string; url: string }> {
  requireCan(staff, 'orders.write')
  const order = await db.order.findUnique({ where: { id: orderId }, include: { customer: true } })
  if (!order) throw new OrderActionError('NOT_FOUND')
  const link = await balancePaymentLink(orderId)
  if (!link) throw new OrderActionError('NOTHING_DUE')
  await db.$transaction(async (tx) => {
    if (!order.customer.deletedAt) {
      await enqueueMessage(
        {
          channel: 'WHATSAPP',
          to: order.customer.phone,
          template: 'BALANCE_LINK',
          vars: { number: order.number, balance: formatINR(link.balance), link: link.url },
          customerId: order.customerId,
          orderId,
        },
        { tx },
      )
    }
    await audit(tx, staff, 'payment.link', orderId, { amount: link.balance })
  })
  return { paymentId: link.paymentId, url: link.url }
}

// ─── Dispatch and hand-over ───────────────────────────────────────────────────

const Tracking = z.object({
  courierName: z.string().trim().min(1).max(60),
  trackingNumber: z.string().trim().min(1).max(60),
  trackingUrl: z.union([z.literal(''), z.url().max(300)]).optional(),
})

/** A courier order goes out: tracking details, status DISPATCHED, and a message with the link. */
export async function setTracking(orderId: string, input: z.input<typeof Tracking>, staff: StaffUser): Promise<void> {
  requireCan(staff, 'orders.write')
  const parsed = Tracking.safeParse(input)
  if (!parsed.success) throw new OrderActionError('BAD_INPUT')
  const t = parsed.data
  const trackingUrl = t.trackingUrl || trackingLinkFor(t.courierName, t.trackingNumber)

  const order = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: { select: { stage: true } }, customer: true } })
    if (!order) throw new OrderActionError('NOT_FOUND')
    if (order.status === 'CANCELLED') throw new OrderActionError('ORDER_CANCELLED')
    if (order.fulfilment === 'PICKUP') throw new OrderActionError('NOT_COURIER')
    if (!order.items.every((i) => i.stage === null || i.stage === 'READY')) throw new OrderActionError('NOT_READY')
    const status = deriveOrderStatus({
      cancelled: false,
      amountPaid: order.amountPaid,
      advanceDue: order.advanceDue,
      total: order.total,
      fulfilment: order.fulfilment,
      dispatched: true,
      items: order.items,
    })
    await tx.order.update({
      where: { id: orderId },
      data: { courierName: t.courierName, trackingNumber: t.trackingNumber, trackingUrl, dispatchedAt: new Date(), status },
    })
    if (!order.customer.deletedAt) {
      await enqueueMessage(
        {
          channel: 'WHATSAPP',
          to: order.customer.phone,
          template: 'DISPATCHED',
          vars: { number: order.number, courier: t.courierName, link: trackingUrl ?? `${appUrl()}/account/orders/${order.number}` },
          customerId: order.customerId,
          orderId,
        },
        { tx },
      )
    }
    await audit(tx, staff, 'order.dispatch', orderId, { courierName: t.courierName, trackingNumber: t.trackingNumber })
    return order
  })
  void order
}

/**
 * The customer has their outfits: every ready item becomes DELIVERED, the GST tax invoice is issued
 * and the alteration window starts. With a balance due, only the owner can do this, with a reason.
 */
export async function markDelivered(orderId: string, staff: StaffUser, opts: { override?: boolean; reason?: string } = {}): Promise<void> {
  requireCan(staff, 'orders.write')
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, customer: true } })
    if (!order) throw new OrderActionError('NOT_FOUND')
    if (order.status === 'CANCELLED') throw new OrderActionError('ORDER_CANCELLED')
    const made = order.items.filter((i) => i.stage !== null)
    if (made.some((i) => i.stage !== 'READY' && i.stage !== 'DELIVERED') || made.every((i) => i.stage === 'DELIVERED')) {
      throw new OrderActionError('NOT_READY')
    }
    const balanceDue = Math.max(0, order.total - order.amountPaid)
    for (const item of made.filter((i) => i.stage === 'READY')) {
      const check = canTransition('READY', 'DELIVERED', {
        role: staff.role,
        hasEmbroidery: item.hasEmbroidery,
        measurementStatus: item.measurementStatus,
        balanceDue,
        reason: opts.reason,
        override: opts.override,
      })
      if (!check.ok) throw new OrderActionError(check.reason)
    }
    const now = new Date()
    for (const item of made.filter((i) => i.stage === 'READY')) {
      await tx.orderItem.update({ where: { id: item.id }, data: { stage: 'DELIVERED', version: { increment: 1 } } })
      await tx.stageEvent.create({
        data: { orderItemId: item.id, fromStage: 'READY', toStage: 'DELIVERED', staffId: staff.id, note: opts.reason?.trim() || null },
      })
    }
    const status = deriveOrderStatus({
      cancelled: false,
      amountPaid: order.amountPaid,
      advanceDue: order.advanceDue,
      total: order.total,
      fulfilment: order.fulfilment,
      dispatched: order.dispatchedAt !== null,
      items: order.items.map((i) => ({ stage: i.stage === null ? null : ('DELIVERED' as const) })),
    })
    await tx.order.update({
      where: { id: orderId },
      data: { status, deliveredAt: now, ...(status === 'COMPLETED' ? { completedAt: now } : {}) },
    })
    await audit(tx, staff, 'order.deliver', orderId, balanceDue > 0 ? { override: true, reason: opts.reason, balanceDue } : undefined)
    return { order, deliveredAt: now }
  })

  await issueTaxInvoice(orderId)
  await completeOrderIfDone(orderId)
  const { order } = result
  if (!order.customer.deletedAt) {
    const { policies } = await getSettings()
    await enqueueMessage({
      channel: 'WHATSAPP',
      to: order.customer.phone,
      template: 'DELIVERED',
      vars: { number: order.number, until: alterationsUntil(result.deliveredAt, policies.alterationDays), link: `${appUrl()}/account/orders/${order.number}` },
      customerId: order.customerId,
      orderId,
    })
  }
}

// ─── Cancelling ───────────────────────────────────────────────────────────────

/**
 * Owner only. Before the "free cancellation" stage (cutting, by default) what was paid goes back,
 * as a refund or as store credit; after it, the advance is kept. The coupon use is freed.
 */
export async function cancelOrder(orderId: string, staff: StaffUser, opts: { reason: string; refund: 'CREDIT' | 'REFUND' }): Promise<void> {
  if (staff.role !== 'OWNER') throw new OrderActionError('NOT_ALLOWED')
  const reason = opts.reason?.trim()
  if (!reason) throw new OrderActionError('REASON_REQUIRED')
  const { policies } = await getSettings()
  const freeBefore = STAGES.indexOf(policies.freeCancelBefore)

  const refunds = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, payments: true } })
    if (!order) throw new OrderActionError('NOT_FOUND')
    if (order.status === 'CANCELLED') throw new OrderActionError('ORDER_CANCELLED')
    if (order.status === 'DELIVERED' || order.status === 'COMPLETED') throw new OrderActionError('NOT_ALLOWED')
    const started = order.items.some((i) => i.stage !== null && STAGES.indexOf(i.stage) >= freeBefore)

    const toRefund: { paymentId: string; providerPaymentId: string | null; amount: number }[] = []
    if (!started && order.amountPaid > 0) {
      // Give back what the order still holds: a price drop may already have turned part of what was
      // paid into store credit (amountPaid went down then). Store credit goes back as credit first.
      let left = order.amountPaid
      let creditBack = 0
      const paid = order.payments
        .filter((x) => x.status === 'PAID' && x.purpose !== 'ALTERATION')
        .sort((a, b) => Number(b.method === 'STORE_CREDIT') - Number(a.method === 'STORE_CREDIT'))
      for (const p of paid) {
        const amount = Math.min(p.amount, left)
        if (amount <= 0) break
        left -= amount
        if (opts.refund === 'CREDIT' || p.method === 'STORE_CREDIT') {
          creditBack += amount
          continue
        }
        await tx.refund.create({
          data: { paymentId: p.id, amount, reason, staffId: staff.id, status: p.method === 'TEST' ? 'PROCESSED' : 'CREATED' },
        })
        if (p.method === 'RAZORPAY' && p.providerPaymentId) toRefund.push({ paymentId: p.id, providerPaymentId: p.providerPaymentId, amount })
        else await tx.payment.update({ where: { id: p.id }, data: { status: 'REFUNDED' } })
      }
      if (creditBack > 0) await tx.creditLedger.create({ data: { customerId: order.customerId, amount: creditBack, reason: 'REFUND_AS_CREDIT', orderId } })
    }
    await tx.payment.updateMany({ where: { orderId, status: 'CREATED' }, data: { status: 'FAILED' } })
    await tx.couponRedemption.deleteMany({ where: { orderId } })
    await tx.order.update({ where: { id: orderId }, data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: reason } })
    await audit(tx, staff, 'order.cancel', orderId, { reason, refund: started ? 'NONE (work had started)' : opts.refund })
    return toRefund
  })

  // Online payments are refunded through Razorpay after the order is safely cancelled.
  for (const r of refunds) {
    try {
      const { id } = await paymentProvider().refund({ providerPaymentId: r.providerPaymentId!, amount: r.amount })
      await db.refund.updateMany({ where: { paymentId: r.paymentId, status: 'CREATED' }, data: { status: 'PROCESSED', providerRefundId: id } })
      await db.payment.update({ where: { id: r.paymentId }, data: { status: 'REFUNDED' } })
    } catch (e) {
      console.error(`Refund for payment ${r.paymentId} failed; it is marked FAILED for staff to retry.`, e)
      await db.refund.updateMany({ where: { paymentId: r.paymentId, status: 'CREATED' }, data: { status: 'FAILED' } })
    }
  }
}
