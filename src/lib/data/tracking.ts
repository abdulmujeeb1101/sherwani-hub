// The customer's view of an order's progress (design §5.7): a timeline of the stages the
// customer may see, with stage photos, the trial and event dates and the courier link. Guests can
// see it too, with the order number and a code sent to the order's phone. It never holds contact
// details, money or staff notes.
import type { OrderStatus, Stage } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { hit } from '@/lib/auth/rate-limit'
import { sendOtp, verifyOtp } from '@/lib/auth/otp'
import { CUSTOMER_STAGE_LABELS, ORDER_STATUS_LABELS } from '@/lib/domain/stages'
import { mediaOf, type MediaKind } from '@/lib/files'
import { normalizePhone } from '@/lib/phone'

export type TimelineEvent = { stage: Stage; label: string; at: string; media: { url: string; kind: MediaKind }[] }

export type OrderTimeline = {
  number: string
  status: OrderStatus
  statusLabel: string
  placedAt: string
  eventDate: string | null
  courier: { name: string; trackingNumber: string; url: string | null } | null
  items: {
    id: string
    title: string
    personName: string | null
    stage: Stage | null
    stageLabel: string | null
    trialDate: string | null
    dueDate: string | null
    events: TimelineEvent[]
  }[]
}

const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null)

export async function orderTimeline(orderId: string): Promise<OrderTimeline | null> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        orderBy: { createdAt: 'asc' },
        include: {
          stageEvents: { where: { customerVisible: true }, orderBy: { createdAt: 'asc' }, include: { media: { include: { file: true } } } },
        },
      },
    },
  })
  if (!order) return null
  return {
    number: order.number,
    status: order.status,
    statusLabel: ORDER_STATUS_LABELS[order.status],
    placedAt: order.createdAt.toISOString(),
    eventDate: dayOf(order.eventDate),
    courier: order.courierName && order.trackingNumber ? { name: order.courierName, trackingNumber: order.trackingNumber, url: order.trackingUrl } : null,
    items: order.items.map((i) => ({
      id: i.id,
      title: i.title,
      personName: i.personName,
      stage: i.stage,
      stageLabel: i.stage ? CUSTOMER_STAGE_LABELS[i.stage] : null,
      trialDate: dayOf(i.trialDate),
      dueDate: dayOf(i.dueDate),
      events: i.stageEvents.map((e) => ({
        stage: e.toStage,
        label: CUSTOMER_STAGE_LABELS[e.toStage],
        at: e.createdAt.toISOString(),
        media: e.media.map((m) => mediaOf(m.file)),
      })),
    })),
  }
}

async function orderForPhone(number: string, rawPhone: string) {
  const phone = normalizePhone(rawPhone)
  if (!phone) return null
  const order = await db.order.findUnique({ where: { number: number.trim().toUpperCase() }, include: { customer: true } })
  if (!order || order.customer.deletedAt || order.customer.phone !== phone) return null
  return { order, phone }
}

/**
 * Sends a tracking code to the order's phone when the number and phone match. The answer is the
 * same either way, so it can't be used to find out which orders or phones exist.
 */
export async function requestTrackingCode(number: string, rawPhone: string, ip: string): Promise<{ ok: true } | { ok: false; reason: 'INVALID_PHONE' | 'RATE_LIMITED' }> {
  if (!normalizePhone(rawPhone)) return { ok: false, reason: 'INVALID_PHONE' }
  if (!(await hit(`track:ip:${ip}`, 20, 3600))) return { ok: false, reason: 'RATE_LIMITED' }
  const match = await orderForPhone(number, rawPhone)
  if (match) await sendOtp(match.phone, 'TRACK', ip)
  return { ok: true }
}

/** The order's timeline for a guest with the right number, phone and code; otherwise null. */
export async function trackOrder(number: string, rawPhone: string, code: string): Promise<OrderTimeline | null> {
  const match = await orderForPhone(number, rawPhone)
  if (!match) return null
  const verified = await verifyOtp(match.phone, code, 'TRACK')
  if (!verified.ok) return null
  return orderTimeline(match.order.id)
}
