'use server'
// Staff buttons for orders and production. Each checks the signed-in staff member's role; the
// services check it again and write the audit log.
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { Stage } from '@/generated/prisma/client'
import { requireStaff } from '@/lib/auth/session'
import { cancelOrder, markDelivered, processRefund, recordOfflinePayment, sendBalanceLink, setTracking } from '@/lib/data/admin-orders'
import { moveAlteration, priceAlteration, requestAlteration } from '@/lib/data/alterations'
import { changeItem, confirmMeasurements, type ChangePatch } from '@/lib/data/order-changes'
import { assignItem, moveStage, OrderActionError } from '@/lib/data/production'
import { db } from '@/lib/db'
import { MEASUREMENT_FIELDS, validateMeasurements } from '@/lib/domain/measurements'
import { formatINR, wholeRupeesToPaise } from '@/lib/money'
import { STAFF_MESSAGES as MESSAGES } from '@/lib/order-messages'
import { STAGES } from '@/lib/domain/stages'

export type ActionState = { ok?: string; error?: string }


async function run(paths: string[], work: () => Promise<string>): Promise<ActionState> {
  try {
    const ok = await work()
    for (const p of paths) revalidatePath(p)
    return { ok }
  } catch (e) {
    if (e instanceof OrderActionError) return { error: MESSAGES[e.code] }
    throw e
  }
}

const Move = z.object({
  itemId: z.string().min(1).max(40),
  to: z.enum(STAGES),
  expectedVersion: z.number().int().min(1),
  note: z.string().max(500).optional(),
  reason: z.string().max(500).optional(),
  override: z.boolean().optional(),
  mediaFileIds: z.array(z.string().max(40)).max(10).optional(),
})

/** Moves one outfit to another stage (tailors may only move forward). */
export async function moveItemStage(input: unknown): Promise<ActionState> {
  const staff = await requireStaff()
  const parsed = Move.safeParse(input)
  if (!parsed.success) return { error: MESSAGES.BAD_INPUT }
  const { itemId, to, ...opts } = parsed.data
  return run(['/admin/production', '/admin/orders'], async () => {
    await moveStage(itemId, to as Stage, staff, opts)
    return 'Moved.'
  })
}

const OfflineMethod = z.enum(['CASH', 'UPI_COUNTER', 'CARD_COUNTER'])

export async function recordPaymentAction(orderId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const method = OfflineMethod.safeParse(form.get('method'))
  if (!method.success) return { error: MESSAGES.BAD_INPUT }
  const amount = wholeRupeesToPaise(form.get('rupees'))
  if (amount === null) return { error: 'Enter the amount in whole rupees, without paise.' }
  return run([`/admin/orders/${orderId}`], async () => {
    await recordOfflinePayment(orderId, { method: method.data, amount }, staff)
    return 'Payment recorded.'
  })
}

export async function sendBalanceLinkAction(orderId: string): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  return run([`/admin/orders/${orderId}`], async () => {
    const { url } = await sendBalanceLink(orderId, staff)
    return `Sent on WhatsApp: ${url}`
  })
}

export async function setTrackingAction(orderId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  return run([`/admin/orders/${orderId}`], async () => {
    await setTracking(
      orderId,
      {
        courierName: String(form.get('courierName') ?? ''),
        trackingNumber: String(form.get('trackingNumber') ?? ''),
        trackingUrl: String(form.get('trackingUrl') ?? ''),
      },
      staff,
      { override: form.get('override') === 'on', reason: String(form.get('reason') ?? '') || undefined },
    )
    return 'Marked as dispatched. The customer has the tracking link.'
  })
}

export async function markDeliveredAction(orderId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  return run([`/admin/orders/${orderId}`], async () => {
    await markDelivered(orderId, staff, {
      override: form.get('override') === 'on',
      reason: String(form.get('reason') ?? '') || undefined,
    })
    return 'Handed over. The tax invoice is ready.'
  })
}

export async function cancelOrderAction(orderId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER')
  if (form.get('confirm') !== 'on') return { error: 'Tick the box to confirm.' }
  return run([`/admin/orders/${orderId}`], async () => {
    await cancelOrder(orderId, staff, { reason: String(form.get('cancelReason') ?? ''), refund: form.get('refund') === 'REFUND' ? 'REFUND' : 'CREDIT' })
    return 'Order cancelled.'
  })
}

const RefundAs = z.enum(['REFUND', 'CREDIT'])

/** Owner only: makes a waiting or failed refund (back to how they paid), or gives it as store credit. */
export async function processRefundAction(orderId: string, refundId: string, as: string): Promise<ActionState> {
  const staff = await requireStaff('OWNER')
  const kind = RefundAs.safeParse(as)
  if (!kind.success) return { error: MESSAGES.BAD_INPUT }
  const refund = await db.refund.findFirst({ where: { id: refundId, payment: { orderId } }, select: { id: true } })
  if (!refund) return { error: MESSAGES.NOT_FOUND }
  return run([`/admin/orders/${orderId}`, '/admin'], async () => {
    await processRefund(refundId, staff, { as: kind.data })
    return kind.data === 'CREDIT' ? "Given as store credit. It's on the customer's account now." : 'Refund made.'
  })
}

// ─── Changes to an outfit (Task 22) ──────────────────────────────────────────

const itemPaths = (orderId: string) => [`/admin/orders/${orderId}`, '/admin/production']

/** Gives an outfit to a tailor and sets its trial date. Fields are named per item (several per page). */
export async function assignItemAction(orderId: string, itemId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const item = await db.orderItem.findFirst({ where: { id: itemId, orderId }, select: { id: true } })
  if (!item) return { error: MESSAGES.NOT_FOUND }
  const tailorId = String(form.get(`tailor-${itemId}`) ?? '').trim()
  const trialDate = String(form.get(`trial-${itemId}`) ?? '').trim()
  return run(itemPaths(orderId), async () => {
    await assignItem(itemId, { tailorId: tailorId || null, trialDate: trialDate || null }, staff)
    return 'Saved.'
  })
}

function describeChange(r: { totalDelta: number; balance: number; credit: number }): string {
  const parts = [r.totalDelta === 0 ? 'Saved. The total is the same.' : `Saved. Total ${r.totalDelta > 0 ? '+' : '−'}${formatINR(Math.abs(r.totalDelta))}.`]
  if (r.credit > 0) parts.push(`${formatINR(r.credit)} went to the customer's store credit.`)
  else if (r.balance > 0) parts.push(`Balance now ${formatINR(r.balance)}.`)
  return parts.join(' ')
}

async function changeAs(orderId: string, itemId: string, version: number, patch: ChangePatch): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const item = await db.orderItem.findFirst({ where: { id: itemId, orderId }, select: { id: true } })
  if (!item) return { error: MESSAGES.NOT_FOUND }
  return run(itemPaths(orderId), async () => describeChange(await changeItem(itemId, patch, { kind: 'STAFF', staff }, version)))
}

const Rupees = z.coerce.number().positive().max(1_000_000)

export async function addExtraAction(orderId: string, itemId: string, version: number, _prev: ActionState, form: FormData): Promise<ActionState> {
  const label = z.string().trim().min(1).max(80).safeParse(form.get('label'))
  const rupees = Rupees.safeParse(form.get('rupees'))
  if (!label.success || !rupees.success) return { error: MESSAGES.BAD_INPUT }
  return changeAs(orderId, itemId, version, { extras: [{ label: label.data, amount: Math.round(rupees.data) * 100 }] })
}

export async function adjustPriceAction(orderId: string, itemId: string, version: number, _prev: ActionState, form: FormData): Promise<ActionState> {
  const rupees = Rupees.safeParse(form.get('rupees'))
  if (!rupees.success) return { error: MESSAGES.BAD_INPUT }
  const sign = form.get('direction') === 'ADD' ? 1 : -1
  return changeAs(orderId, itemId, version, {
    priceAdjustment: { amount: sign * Math.round(rupees.data) * 100, reason: String(form.get('reason') ?? '') },
  })
}

/** The studio's "Save changes" when staff change an ordered outfit's design. */
export async function staffChangeDesign(orderId: string, itemId: string, version: number, design: unknown): Promise<ActionState> {
  return changeAs(orderId, itemId, version, { design })
}

export async function confirmMeasurementsAction(orderId: string, itemId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const values: Record<string, number> = {}
  for (const field of MEASUREMENT_FIELDS) {
    const raw = String(form.get(`m_${field}`) ?? '').trim()
    if (!raw) continue
    const n = Number(raw)
    if (!Number.isFinite(n)) return { error: `${field}: enter a number.` }
    values[field] = n
  }
  if (Object.keys(values).length === 0) return { error: 'Enter the measurements first.' }
  const errors = validateMeasurements(values)
  const first = Object.entries(errors)[0]
  if (first) return { error: `${first[0]}: ${first[1]}` }
  const item = await db.orderItem.findFirst({ where: { id: itemId, orderId }, select: { id: true } })
  if (!item) return { error: MESSAGES.NOT_FOUND }
  return run(itemPaths(orderId), async () => {
    const r = await confirmMeasurements(itemId, values, staff)
    return `Measurements confirmed. ${r.totalDelta === 0 ? 'The price is the same.' : describeChange(r)}`
  })
}

// ─── Alterations (Task 22) ───────────────────────────────────────────────────

export async function createAlterationAction(orderId: string, itemId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const description = z.string().trim().min(3).max(1000).safeParse(form.get('description'))
  if (!description.success) return { error: 'Describe the alteration.' }
  const item = await db.orderItem.findFirst({ where: { id: itemId, orderId }, select: { id: true } })
  if (!item) return { error: MESSAGES.NOT_FOUND }
  return run(itemPaths(orderId), async () => {
    const job = await requestAlteration(itemId, { kind: 'STAFF', staff }, description.data)
    return job.free ? 'Alteration added (free: within the window).' : 'Alteration added. It is past the free window: set its price.'
  })
}

export async function priceAlterationAction(orderId: string, jobId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const rupees = Rupees.safeParse(form.get('rupees'))
  if (!rupees.success) return { error: MESSAGES.BAD_INPUT }
  return run(itemPaths(orderId), async () => {
    const { url } = await priceAlteration(jobId, Math.round(rupees.data) * 100, staff)
    return `Price set. Payment link sent on WhatsApp: ${url}`
  })
}

const AlterationStep = z.enum(['IN_PROGRESS', 'READY', 'DONE', 'CANCELLED'])

/** Moves an alteration job on (board and order page). */
export async function moveAlterationAction(jobId: string, to: string): Promise<ActionState> {
  const staff = await requireStaff()
  const step = AlterationStep.safeParse(to)
  if (!step.success) return { error: MESSAGES.BAD_INPUT }
  return run(['/admin/production', '/admin/orders'], async () => {
    await moveAlteration(jobId, step.data, staff)
    return 'Moved.'
  })
}
