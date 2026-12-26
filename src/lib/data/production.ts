// Production (design §5.7): moving outfits through the stages, the tailor's view of a job (no
// customer contact details or money), and the board. Every move is checked by canTransition and
// guarded by the item's version, so two screens can't both move the same outfit.
import type { GarmentType, MeasurementStatus, Stage, StaffUser, Texture } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { can } from '@/lib/auth/permissions'
import { loadStudioCatalog } from '@/lib/data/studio'
import { balancePaymentLink } from '@/lib/data/payments'
import { addDays, isCalendarDate, istDate } from '@/lib/dates'
import { designSummary } from '@/lib/domain/design'
import { canTransition, CUSTOMER_STAGE_LABELS, deriveOrderStatus, nextStages, STAGES, type TransitionRefusal } from '@/lib/domain/stages'
import { DesignConfigSchema } from '@/lib/domain/types'
import { fileUrl, mediaOf, type MediaKind } from '@/lib/files'
import { enqueueMessage } from '@/lib/integrations/messaging/outbox'
import { formatINR } from '@/lib/money'

export type OrderActionCode =
  | TransitionRefusal
  | 'NOT_FOUND'
  | 'STALE'
  | 'AWAITING_PAYMENT'
  | 'ORDER_CANCELLED'
  | 'BAD_MEDIA'
  | 'NOT_COURIER'
  | 'NOT_READY'
  | 'OVERPAY'
  | 'NOTHING_DUE'
  | 'BAD_INPUT'
  | 'NOT_EDITABLE'
  | 'LIMIT'
  | 'USE_HAND_OVER'
  | 'ALREADY_DONE'
  | 'REFUND_FAILED'

export class OrderActionError extends Error {
  constructor(readonly code: OrderActionCode) {
    super(code)
    this.name = 'OrderActionError'
  }
}

const appUrl = () => process.env.APP_URL ?? 'http://localhost:3000'

export type MoveOptions = {
  note?: string
  /** Needed to go a step back, or for the owner's delivery override. */
  reason?: string
  override?: boolean
  /** Stage photos or clips the staff member uploaded (shown to the customer). */
  mediaFileIds?: string[]
  /** The item's version when the screen was loaded. */
  expectedVersion: number
}

export async function moveStage(itemId: string, to: Stage, actor: StaffUser, opts: MoveOptions): Promise<void> {
  const done = await db.$transaction(async (tx) => {
    const item = await tx.orderItem.findUnique({ where: { id: itemId }, include: { order: { include: { customer: true } } } })
    if (!item?.stage) throw new OrderActionError('NOT_FOUND')
    // A screen loaded before someone else's move is told to reload before any other rule applies.
    if (item.version !== opts.expectedVersion) throw new OrderActionError('STALE')
    const order = item.order
    if (order.status === 'CANCELLED') throw new OrderActionError('ORDER_CANCELLED')
    if (order.status === 'PENDING_PAYMENT') throw new OrderActionError('AWAITING_PAYMENT')
    // Delivery goes through the hand-over (markDelivered), which issues the GST tax invoice.
    if (to === 'DELIVERED') throw new OrderActionError('USE_HAND_OVER')
    const check = canTransition(item.stage, to, {
      role: actor.role,
      hasEmbroidery: item.hasEmbroidery,
      measurementStatus: item.measurementStatus,
      balanceDue: Math.max(0, order.total - order.amountPaid),
      reason: opts.reason,
      override: opts.override,
    })
    if (!check.ok) throw new OrderActionError(check.reason)
    const forward = nextStages(item.stage, item.hasEmbroidery).includes(to)

    // Only files staff uploaded, not already someone else's, can become stage media.
    const mediaIds = [...new Set(opts.mediaFileIds ?? [])]
    if (mediaIds.length > 0) {
      const files = await tx.file.findMany({ where: { id: { in: mediaIds } } })
      const fine = files.length === mediaIds.length && files.every((f) => f.staffId !== null && (f.customerId === null || f.customerId === order.customerId))
      if (!fine) throw new OrderActionError('BAD_MEDIA')
    }

    const { count } = await tx.orderItem.updateMany({
      where: { id: itemId, version: opts.expectedVersion },
      data: { stage: to, version: { increment: 1 } },
    })
    if (count === 0) throw new OrderActionError('STALE')

    const event = await tx.stageEvent.create({
      data: {
        orderItemId: itemId,
        fromStage: item.stage,
        toStage: to,
        staffId: actor.id,
        note: opts.note?.trim() || opts.reason?.trim() || null,
        // A step back is a correction inside the shop, not news for the customer.
        customerVisible: forward,
      },
    })
    if (mediaIds.length > 0) {
      // The customer may then see them on their order page (canReadFile checks customerId).
      await tx.file.updateMany({ where: { id: { in: mediaIds } }, data: { customerId: order.customerId } })
      await tx.stageMedia.createMany({ data: mediaIds.map((fileId) => ({ stageEventId: event.id, fileId })) })
    }

    const items = await tx.orderItem.findMany({ where: { orderId: order.id }, select: { stage: true } })
    const status = deriveOrderStatus({
      cancelled: false,
      amountPaid: order.amountPaid,
      advanceDue: order.advanceDue,
      total: order.total,
      fulfilment: order.fulfilment,
      dispatched: order.dispatchedAt !== null,
      items,
    })
    const allDelivered = items.every((i) => i.stage === null || i.stage === 'DELIVERED')
    await tx.order.update({
      where: { id: order.id },
      data: { status, ...(allDelivered && !order.deliveredAt ? { deliveredAt: new Date() } : {}) },
    })
    return {
      order,
      forward,
      becameReady: (status === 'READY' || status === 'READY_FOR_PICKUP') && order.status !== status,
      message: forward && !order.customer.deletedAt,
    }
  })

  if (!done.message) return
  const { order } = done
  const orderLink = `${appUrl()}/account/orders/${order.number}`
  const send = (template: 'STAGE_UPDATE' | 'TRIAL_READY' | 'ORDER_READY', vars: Record<string, string>) =>
    enqueueMessage({ channel: 'WHATSAPP', to: order.customer.phone, template, vars, customerId: order.customerId, orderId: order.id })

  if (done.becameReady) {
    const link = await balancePaymentLink(order.id)
    if (link) return void (await send('ORDER_READY', { number: order.number, balance: formatINR(link.balance), link: link.url }))
  }
  if (to === 'TRIAL_READY') return void (await send('TRIAL_READY', { number: order.number, link: `${appUrl()}/book?type=TRIAL` }))
  await send('STAGE_UPDATE', { number: order.number, stage: CUSTOMER_STAGE_LABELS[to], link: orderLink })
}

export type TailorItem = {
  id: string
  version: number
  orderNumber: string
  customerFirstName: string | null
  personName: string | null
  title: string
  garmentType: GarmentType | null
  stage: Stage | null
  nextStages: Stage[]
  dueDate: string | null
  trialDate: string | null
  /** The tailor this outfit is given to (staff name only). */
  tailorName: string | null
  eventDate: string | null
  rush: boolean
  hasEmbroidery: boolean
  measurementStatus: MeasurementStatus
  /** In cm. */
  measurements: Record<string, number> | null
  design: { label: string; value: string }[]
  fabric: { name: string; colourHex: string; texture: Texture } | 'OWN' | null
  quoteNote: string | null
  referencePhotos: string[]
  /** Stage photos and short clips. */
  stageMedia: { stage: Stage; url: string; kind: MediaKind }[]
  history: { from: Stage | null; to: Stage; at: string; by: string | null; note: string | null }[]
}

const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null)

/** What a tailor needs for one outfit, and nothing about how to reach the customer or what they paid. */
export async function tailorItemView(itemId: string): Promise<TailorItem> {
  const item = await db.orderItem.findUnique({
    where: { id: itemId },
    include: {
      order: { select: { number: true, rush: true, eventDate: true, customer: { select: { name: true } } } },
      tailor: { select: { name: true } },
      stageEvents: { orderBy: { createdAt: 'asc' }, include: { staff: { select: { name: true } }, media: { include: { file: true } } } },
    },
  })
  if (!item) throw new OrderActionError('NOT_FOUND')

  const parsed = DesignConfigSchema.safeParse(item.design)
  const design = parsed.success ? parsed.data : null
  const catalog = design ? await loadStudioCatalog(design.garmentType) : null
  let fabric: TailorItem['fabric'] = null
  if (design?.fabric.kind === 'OWN') fabric = 'OWN'
  else if (design?.fabric.kind === 'SHOP') {
    const f = await db.fabric.findUnique({ where: { id: design.fabric.fabricId }, select: { name: true, colourHex: true, texture: true } })
    fabric = f ?? null
  }
  const designPhotos = design?.referenceFileIds?.length
    ? await db.file.findMany({ where: { id: { in: design.referenceFileIds } } })
    : []
  const quoteId = (item.priceBreakdown as { quoteId?: unknown } | null)?.quoteId
  const quote =
    typeof quoteId === 'string'
      ? await db.quote.findUnique({ where: { id: quoteId }, select: { description: true, files: { include: { file: true } } } })
      : null

  return {
    id: item.id,
    version: item.version,
    orderNumber: item.order.number,
    customerFirstName: item.order.customer.name?.trim().split(/\s+/)[0] ?? null,
    personName: item.personName,
    title: item.title,
    garmentType: item.garmentType,
    stage: item.stage,
    nextStages: item.stage ? nextStages(item.stage, item.hasEmbroidery) : [],
    dueDate: dayOf(item.dueDate),
    trialDate: dayOf(item.trialDate),
    tailorName: item.tailor?.name ?? null,
    eventDate: dayOf(item.order.eventDate),
    rush: item.order.rush,
    hasEmbroidery: item.hasEmbroidery,
    measurementStatus: item.measurementStatus,
    measurements: (item.measurements ?? null) as Record<string, number> | null,
    design: design && catalog ? designSummary(design, catalog) : [],
    fabric,
    quoteNote: quote?.description ?? null,
    referencePhotos: [...designPhotos, ...(quote?.files.map((f) => f.file) ?? [])].map((f) => fileUrl(f)),
    stageMedia: item.stageEvents.flatMap((e) => e.media.map((m) => ({ stage: e.toStage, ...mediaOf(m.file) }))),
    history: item.stageEvents.map((e) => ({ from: e.fromStage, to: e.toStage, at: e.createdAt.toISOString(), by: e.staff?.name ?? null, note: e.note })),
  }
}

export type BoardItem = {
  id: string
  title: string
  stage: Stage
  personName: string | null
  customerFirstName: string | null
  orderNumber: string
  dueDate: string | null
  trialDate: string | null
  tailorName: string | null
  late: boolean
  rush: boolean
  measurementStatus: MeasurementStatus
}

/**
 * Every outfit being made, by stage, soonest due first. `tailorId` shows one tailor's outfits, or
 * 'NONE' the ones not given to anyone yet (design §5.12, "filter by tailor").
 */
export async function productionBoard(filter: { tailorId?: string | 'NONE' } = {}): Promise<Record<Stage, BoardItem[]>> {
  const today = istDate(new Date())
  const items = await db.orderItem.findMany({
    where: {
      stage: { in: STAGES.filter((s) => s !== 'DELIVERED') },
      order: { status: { notIn: ['CANCELLED', 'PENDING_PAYMENT'] } },
      ...(filter.tailorId === 'NONE' ? { tailorId: null } : filter.tailorId ? { tailorId: filter.tailorId } : {}),
    },
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      title: true,
      stage: true,
      personName: true,
      dueDate: true,
      trialDate: true,
      measurementStatus: true,
      tailor: { select: { name: true } },
      order: { select: { number: true, rush: true, customer: { select: { name: true } } } },
    },
  })
  const board = Object.fromEntries(STAGES.map((s) => [s, [] as BoardItem[]])) as Record<Stage, BoardItem[]>
  for (const i of items) {
    if (!i.stage) continue
    const due = dayOf(i.dueDate)
    board[i.stage].push({
      id: i.id,
      title: i.title,
      stage: i.stage,
      personName: i.personName,
      customerFirstName: i.order.customer.name?.trim().split(/\s+/)[0] ?? null,
      orderNumber: i.order.number,
      dueDate: due,
      trialDate: dayOf(i.trialDate),
      tailorName: i.tailor?.name ?? null,
      late: due !== null && due < today && i.stage !== 'READY',
      rush: i.order.rush,
      measurementStatus: i.measurementStatus,
    })
  }
  return board
}

/** Active staff with the tailor role: who outfits can be given to, and the board's filter. */
export function activeTailors(): Promise<{ id: string; name: string }[]> {
  return db.staffUser.findMany({ where: { role: 'TAILOR', active: true }, orderBy: { name: 'asc' }, select: { id: true, name: true } })
}

/**
 * Owner or sales give an outfit to a tailor (an active staff member with the tailor role) and set
 * its trial date ("YYYY-MM-DD"); null clears either. Shown on the board, the job card, the tailor's
 * page and the customer's tracker (the trial date).
 */
export async function assignItem(itemId: string, input: { tailorId: string | null; trialDate: string | null }, staff: StaffUser): Promise<void> {
  if (!can(staff.role, 'orders.write')) throw new OrderActionError('NOT_ALLOWED')
  if (input.trialDate !== null && !isCalendarDate(input.trialDate)) throw new OrderActionError('BAD_INPUT')
  if (input.tailorId !== null) {
    const tailor = await db.staffUser.findUnique({ where: { id: input.tailorId }, select: { role: true, active: true } })
    if (!tailor || !tailor.active || tailor.role !== 'TAILOR') throw new OrderActionError('BAD_INPUT')
  }
  await db.$transaction(async (tx) => {
    const item = await tx.orderItem.findUnique({ where: { id: itemId }, select: { stage: true, order: { select: { status: true } } } })
    if (!item?.stage) throw new OrderActionError('NOT_FOUND')
    if (item.order.status === 'CANCELLED') throw new OrderActionError('ORDER_CANCELLED')
    await tx.orderItem.update({
      where: { id: itemId },
      data: { tailorId: input.tailorId, trialDate: input.trialDate ? new Date(`${input.trialDate}T00:00:00Z`) : null },
    })
    await tx.auditLog.create({
      data: { staffId: staff.id, action: 'item.assign', entity: 'OrderItem', entityId: itemId, after: { tailorId: input.tailorId, trialDate: input.trialDate } },
    })
  })
}

/** The last day of free alterations after delivery, e.g. "20 Dec 2026". */
export function alterationsUntil(deliveredAt: Date, days: number): string {
  const until = addDays(istDate(deliveredAt), days)
  return new Date(`${until}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
}
