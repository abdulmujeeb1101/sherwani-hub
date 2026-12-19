// Alterations after delivery (design §5.7): a job on a delivered outfit, requested by the customer
// from their account or by staff at the counter. Free within the alteration window; after it,
// staff set a price and the customer pays by link. Steps: REQUESTED → IN_PROGRESS → READY → DONE.
import type { AlterationStatus, StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { can } from '@/lib/auth/permissions'
import type { ChangeActor } from '@/lib/data/order-changes'
import { OrderActionError } from '@/lib/data/production'
import { addDays, istDate } from '@/lib/dates'
import { enqueueMessage } from '@/lib/integrations/messaging/outbox'
import { paymentProvider } from '@/lib/integrations/payments'
import { formatINR } from '@/lib/money'
import { getSettings } from '@/lib/settings'

const appUrl = () => process.env.APP_URL ?? 'http://localhost:3000'

export const ALTERATION_LABELS: Record<AlterationStatus, string> = {
  REQUESTED: 'Requested',
  IN_PROGRESS: 'Being altered',
  READY: 'Ready to collect',
  DONE: 'Done',
  CANCELLED: 'Cancelled',
}

const NEXT: Record<AlterationStatus, AlterationStatus[]> = {
  REQUESTED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['READY', 'CANCELLED'],
  READY: ['DONE', 'CANCELLED'],
  DONE: [],
  CANCELLED: [],
}

export function nextAlterationSteps(status: AlterationStatus): AlterationStatus[] {
  return NEXT[status]
}

/** Whether an alteration asked for today, on an outfit delivered then, is free. */
export function alterationIsFree(deliveredAt: Date, now: Date, alterationDays: number): boolean {
  return istDate(now) <= addDays(istDate(deliveredAt), alterationDays)
}

async function tell(orderId: string, status: string, link?: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { customer: true } })
  if (order.customer.deletedAt) return
  await enqueueMessage({
    channel: 'WHATSAPP',
    to: order.customer.phone,
    template: 'ALTERATION_UPDATE',
    vars: { number: order.number, status, link: link ?? `${appUrl()}/account/orders/${order.number}` },
    customerId: order.customerId,
    orderId,
  })
}

export async function requestAlteration(itemId: string, actor: ChangeActor, description: string) {
  if (actor.kind === 'STAFF' && !can(actor.staff.role, 'orders.write')) throw new OrderActionError('NOT_ALLOWED')
  const text = description?.trim() ?? ''
  if (!text || text.length > 1000) throw new OrderActionError('BAD_INPUT')
  const item = await db.orderItem.findUnique({ where: { id: itemId }, include: { order: true } })
  if (!item || (actor.kind === 'CUSTOMER' && item.order.customerId !== actor.customerId)) throw new OrderActionError('NOT_FOUND')
  if (item.stage !== 'DELIVERED') throw new OrderActionError('NOT_READY')
  const open = await db.alterationJob.count({ where: { orderItemId: itemId, status: { notIn: ['DONE', 'CANCELLED'] } } })
  if (open > 0 && actor.kind === 'CUSTOMER') throw new OrderActionError('BAD_INPUT')

  const { policies } = await getSettings()
  const free = alterationIsFree(item.order.deliveredAt ?? new Date(), new Date(), policies.alterationDays)
  const job = await db.alterationJob.create({ data: { orderItemId: itemId, description: text, free, requestedBy: actor.kind } })
  if (actor.kind === 'STAFF') {
    await db.auditLog.create({ data: { staffId: actor.staff.id, action: 'alteration.create', entity: 'Order', entityId: item.orderId, after: { jobId: job.id, free } } })
  }
  await tell(item.orderId, free ? 'received (free, within your alteration window)' : 'received; we will send you the price')
  return job
}

/** The price of an alteration outside the free window, and a link for the customer to pay it. */
export async function priceAlteration(jobId: string, price: number, staff: StaffUser): Promise<{ paymentId: string; url: string }> {
  if (!can(staff.role, 'orders.write')) throw new OrderActionError('NOT_ALLOWED')
  if (!Number.isInteger(price) || price <= 0 || price % 100 !== 0 || price > 10_000_000) throw new OrderActionError('BAD_INPUT')
  const payment = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "AlterationJob" WHERE "id" = ${jobId} FOR UPDATE`
    const job = await tx.alterationJob.findUnique({ where: { id: jobId }, include: { orderItem: true, payments: true } })
    if (!job) throw new OrderActionError('NOT_FOUND')
    if (job.free || job.status === 'DONE' || job.status === 'CANCELLED') throw new OrderActionError('BAD_INPUT')
    if (job.payments.some((p) => p.status === 'PAID')) throw new OrderActionError('NOTHING_DUE')
    await tx.payment.updateMany({ where: { alterationJobId: jobId, status: 'CREATED' }, data: { status: 'FAILED' } })
    await tx.alterationJob.update({ where: { id: jobId }, data: { price } })
    await tx.auditLog.create({ data: { staffId: staff.id, action: 'alteration.price', entity: 'Order', entityId: job.orderItem.orderId, after: { jobId, price } } })
    return tx.payment.create({
      data: { orderId: job.orderItem.orderId, alterationJobId: jobId, purpose: 'ALTERATION', method: paymentProvider().name, amount: price },
    })
  })
  const url = `${appUrl()}/pay/${payment.id}`
  await tell(payment.orderId!, `${formatINR(price)} to pay`, url)
  return { paymentId: payment.id, url }
}

/** Moves a job on. Tailors do the work steps; handing back and cancelling are for the front desk. */
export async function moveAlteration(jobId: string, to: AlterationStatus, staff: StaffUser): Promise<void> {
  const frontDesk = to === 'DONE' || to === 'CANCELLED'
  if (!can(staff.role, frontDesk ? 'orders.write' : 'production.write')) throw new OrderActionError('NOT_ALLOWED')
  const job = await db.alterationJob.findUnique({ where: { id: jobId }, include: { orderItem: true, payments: true } })
  if (!job) throw new OrderActionError('NOT_FOUND')
  if (!NEXT[job.status].includes(to)) throw new OrderActionError('SKIP_NOT_ALLOWED')
  if (to === 'DONE' && !job.free && !job.payments.some((p) => p.status === 'PAID')) throw new OrderActionError('BALANCE_DUE')

  const { count } = await db.alterationJob.updateMany({ where: { id: jobId, status: job.status }, data: { status: to } })
  if (count === 0) throw new OrderActionError('STALE')
  if (to === 'CANCELLED') {
    await db.payment.updateMany({ where: { alterationJobId: jobId, status: 'CREATED' }, data: { status: 'FAILED' } })
  }
  await db.auditLog.create({ data: { staffId: staff.id, action: 'alteration.move', entity: 'Order', entityId: job.orderItem.orderId, after: { jobId, to } } })
  if (to === 'READY' || to === 'CANCELLED') await tell(job.orderItem.orderId, ALTERATION_LABELS[to].toLowerCase())
}

export type AlterationCard = {
  id: string
  status: AlterationStatus
  description: string
  free: boolean
  price: number
  paid: boolean
  itemId: string
  itemTitle: string
  orderNumber: string
  customerFirstName: string | null
  createdAt: Date
}

/** Open alteration jobs for the production board, oldest first. No contact details or totals. */
export async function openAlterations(): Promise<AlterationCard[]> {
  const jobs = await db.alterationJob.findMany({
    where: { status: { in: ['REQUESTED', 'IN_PROGRESS', 'READY'] } },
    orderBy: { createdAt: 'asc' },
    include: {
      payments: { select: { status: true } },
      orderItem: { select: { id: true, title: true, order: { select: { number: true, customer: { select: { name: true } } } } } },
    },
  })
  return jobs.map((j) => ({
    id: j.id,
    status: j.status,
    description: j.description,
    free: j.free,
    price: j.price,
    paid: j.payments.some((p) => p.status === 'PAID'),
    itemId: j.orderItem.id,
    itemTitle: j.orderItem.title,
    orderNumber: j.orderItem.order.number,
    customerFirstName: j.orderItem.order.customer.name?.trim().split(/\s+/)[0] ?? null,
    createdAt: j.createdAt,
  }))
}

/** An order's alteration jobs, newest first. */
export function alterationsForOrder(orderId: string) {
  return db.alterationJob.findMany({
    where: { orderItem: { orderId } },
    orderBy: { createdAt: 'desc' },
    include: { payments: { select: { id: true, status: true, amount: true } }, orderItem: { select: { id: true, title: true } } },
  })
}
