'use server'
// Staff buttons for orders and production. Each checks the signed-in staff member's role; the
// services check it again and write the audit log.
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { Stage } from '@/generated/prisma/client'
import { requireStaff } from '@/lib/auth/session'
import { cancelOrder, markDelivered, recordOfflinePayment, sendBalanceLink, setTracking } from '@/lib/data/admin-orders'
import { moveStage, OrderActionError, type OrderActionCode } from '@/lib/data/production'
import { STAGES } from '@/lib/domain/stages'

export type ActionState = { ok?: string; error?: string }

const MESSAGES: Record<OrderActionCode, string> = {
  NOT_ALLOWED: "Your role can't do this.",
  MEASUREMENTS_NOT_CONFIRMED: 'Confirm the measurements before cutting.',
  BALANCE_DUE: 'The balance must be paid first. Only the owner can override, with a reason.',
  REASON_REQUIRED: 'Please give a reason.',
  SKIP_NOT_ALLOWED: "That stage can't be skipped.",
  NOT_FOUND: 'Not found. Please reload the page.',
  STALE: 'Someone else just changed this. Please reload the page.',
  AWAITING_PAYMENT: 'Waiting for the advance. Work starts once it is paid.',
  ORDER_CANCELLED: 'This order is cancelled.',
  BAD_MEDIA: 'Those photos could not be attached. Please upload them again.',
  NOT_COURIER: 'This order is collected from the shop.',
  NOT_READY: 'Not everything is ready yet.',
  OVERPAY: 'That is more than is still owed.',
  NOTHING_DUE: 'Nothing is due on this order.',
  BAD_INPUT: 'Please check the details and try again.',
}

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

const Money = z.object({ method: z.enum(['CASH', 'UPI_COUNTER', 'CARD_COUNTER']), rupees: z.coerce.number().positive().max(10_000_000) })

export async function recordPaymentAction(orderId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const parsed = Money.safeParse({ method: form.get('method'), rupees: form.get('rupees') })
  if (!parsed.success) return { error: MESSAGES.BAD_INPUT }
  return run([`/admin/orders/${orderId}`], async () => {
    await recordOfflinePayment(orderId, { method: parsed.data.method, amount: Math.round(parsed.data.rupees * 100) }, staff)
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
    await cancelOrder(orderId, staff, { reason: String(form.get('reason') ?? ''), refund: form.get('refund') === 'REFUND' ? 'REFUND' : 'CREDIT' })
    return 'Order cancelled.'
  })
}
