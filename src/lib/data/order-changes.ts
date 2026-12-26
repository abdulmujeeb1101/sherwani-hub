// Changing an order after the advance (design §5.7). Until cutting, the customer or staff can
// change an outfit's design and measurements; after that, only staff, and only by adding paid
// extras. Staff can also change a price, within their role's limit, with a reason. Every change
// reprices the whole order (lines, GST, discounts), settles the money (a rise goes on the balance,
// a drop below what was paid becomes store credit), is kept in ItemChange, and tells the customer.
import type { Coupon, Order, Prisma, StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { can } from '@/lib/auth/permissions'
import { keepShopMeasurements } from '@/lib/data/account'
import { OrderActionError } from '@/lib/data/production'
import { checkReferenceFiles, quoteDesign } from '@/lib/data/studio'
import { embroideryLevelOf } from '@/lib/domain/design'
import type { Discount } from '@/lib/domain/discounts'
import type { TaxContext } from '@/lib/domain/gst'
import { validateMeasurements } from '@/lib/domain/measurements'
import {
  addToOutfit,
  adjustmentAllowed,
  effectiveItemPrice,
  rediscount,
  type Adjustment,
  type Extra,
} from '@/lib/domain/order-change'
import type { ItemPrice } from '@/lib/domain/pricing'
import { deriveOrderStatus, isCustomerEditable } from '@/lib/domain/stages'
import { computeOrderTotals } from '@/lib/domain/totals'
import { DesignConfigSchema, type DesignConfig } from '@/lib/domain/types'
import { enqueueMessage } from '@/lib/integrations/messaging/outbox'
import { formatINR } from '@/lib/money'
import { getSettings } from '@/lib/settings'

export { completeOrderIfDone } from '@/lib/data/completion'

type Tx = Prisma.TransactionClient

const appUrl = () => process.env.APP_URL ?? 'http://localhost:3000'

export type ChangeActor = { kind: 'CUSTOMER'; customerId: string } | { kind: 'STAFF'; staff: StaffUser }

export type MeasurementSource = 'ENTERED' | 'STANDARD_SIZE' | 'ESTIMATE' | 'SHOP_MEASURED'

export type ChangePatch = {
  design?: unknown
  /** In cm. */
  measurements?: { values: Record<string, number>; source: MeasurementSource }
  /** Paid extras agreed with the customer, e.g. more embroidery at the trial. */
  extras?: Extra[]
  /** A manual price change for this outfit: negative is money off. */
  priceAdjustment?: Adjustment
}

export type ChangeResult = { totalDelta: number; balance: number; credit: number }

const MEASUREMENT_STATUS = {
  SHOP_MEASURED: 'CONFIRMED',
  STANDARD_SIZE: 'STANDARD_SIZE',
  ESTIMATE: 'ESTIMATE',
  ENTERED: 'PENDING',
} as const

/** What an item stores as its price: the base price, plus extras and manual changes. */
export type StoredPrice = ItemPrice & { quoteId?: string; extras?: Extra[]; adjustments?: Adjustment[] }

export function storedPrice(json: Prisma.JsonValue): StoredPrice | null {
  const p = json as Partial<StoredPrice> | null
  return p && Array.isArray(p.lines) && typeof p.total === 'number' ? (p as StoredPrice) : null
}

/** The price an item counts at now. */
export function currentPrice(p: StoredPrice): ItemPrice {
  return effectiveItemPrice(p, p.extras, p.adjustments) ?? p
}

const isRupees = (paise: number) => Number.isInteger(paise) && paise % 100 === 0
const chestOf = (values: unknown) => {
  const chest = (values as Record<string, unknown> | null)?.chest
  return typeof chest === 'number' ? chest : undefined
}

export async function changeItem(itemId: string, patch: ChangePatch, actor: ChangeActor, expectedVersion: number): Promise<ChangeResult> {
  if (actor.kind === 'STAFF' && !can(actor.staff.role, 'orders.write')) throw new OrderActionError('NOT_ALLOWED')
  if (actor.kind === 'CUSTOMER' && (patch.extras || patch.priceAdjustment)) throw new OrderActionError('NOT_ALLOWED')
  if (actor.kind === 'CUSTOMER' && patch.measurements?.source === 'SHOP_MEASURED') throw new OrderActionError('NOT_ALLOWED')
  if (patch.design === undefined && !patch.measurements && !patch.extras?.length && !patch.priceAdjustment) {
    throw new OrderActionError('BAD_INPUT')
  }
  const settings = await getSettings()

  return db.$transaction(
    async (tx) => {
      const found = await tx.orderItem.findUnique({ where: { id: itemId }, select: { orderId: true } })
      if (!found) throw new OrderActionError('NOT_FOUND')
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${found.orderId} FOR UPDATE`
      const item = await tx.orderItem.findUniqueOrThrow({ where: { id: itemId }, include: { order: { include: { customer: true } } } })
      const order = item.order
      if (actor.kind === 'CUSTOMER' && order.customerId !== actor.customerId) throw new OrderActionError('NOT_FOUND')
      // A screen loaded before someone else's change is told to reload first.
      if (item.version !== expectedVersion) throw new OrderActionError('STALE')
      if (order.status === 'CANCELLED') throw new OrderActionError('ORDER_CANCELLED')
      if (order.status === 'PENDING_PAYMENT') throw new OrderActionError('AWAITING_PAYMENT')
      if (item.stage === null || item.stage === 'DELIVERED') throw new OrderActionError('NOT_EDITABLE')
      const reshaping = patch.design !== undefined || patch.measurements !== undefined
      if (reshaping && !isCustomerEditable(item.stage)) throw new OrderActionError('NOT_EDITABLE')

      const before = storedPrice(item.priceBreakdown)
      if (!before) throw new OrderActionError('NOT_EDITABLE')
      let base: ItemPrice = { lines: before.lines, total: before.total, parts: before.parts }
      const oldDesign = item.design ? DesignConfigSchema.safeParse(item.design) : null
      let design: DesignConfig | null = oldDesign?.success ? oldDesign.data : null
      let measurements = (item.measurements ?? null) as Record<string, number> | null
      let measurementStatus = item.measurementStatus

      // New measurements: checked, and the fabric re-priced if the size changes it.
      if (patch.measurements) {
        if (Object.keys(validateMeasurements(patch.measurements.values)).length > 0) throw new OrderActionError('BAD_INPUT')
        const newChest = chestOf(patch.measurements.values)
        if (design && patch.design === undefined && newChest !== chestOf(measurements)) {
          const [was, now] = await Promise.all([
            quoteDesign(design, { chestCm: chestOf(measurements), rush: order.rush }),
            quoteDesign(design, { chestCm: newChest, rush: order.rush }),
          ])
          if (was.ok && now.ok) base = addToOutfit(base, now.price.total - was.price.total)
        }
        measurements = patch.measurements.values
        measurementStatus = MEASUREMENT_STATUS[patch.measurements.source]
      }

      // A new design is priced from today's catalogue, like the studio.
      if (patch.design !== undefined) {
        if (item.kind !== 'DESIGN' || !design) throw new OrderActionError('BAD_INPUT')
        const quote = await quoteDesign(patch.design, { chestCm: chestOf(measurements), rush: order.rush })
        if (!quote.ok || quote.design.garmentType !== design.garmentType) throw new OrderActionError('BAD_INPUT')
        if (actor.kind === 'CUSTOMER' && (await checkReferenceFiles(actor.customerId, quote.design.referenceFileIds))) {
          throw new OrderActionError('BAD_MEDIA')
        }
        design = quote.design
        base = quote.price
      }

      const extras = [...(before.extras ?? [])]
      for (const e of patch.extras ?? []) {
        const label = e.label?.trim() ?? ''
        if (!label || label.length > 80 || !isRupees(e.amount) || e.amount <= 0 || e.amount > 100_000_000) throw new OrderActionError('BAD_INPUT')
        extras.push({ label, amount: e.amount })
      }
      const adjustments = [...(before.adjustments ?? [])]
      if (patch.priceAdjustment) {
        const { amount } = patch.priceAdjustment
        const reason = patch.priceAdjustment.reason?.trim() ?? ''
        if (!isRupees(amount) || amount === 0) throw new OrderActionError('BAD_INPUT')
        if (!reason) throw new OrderActionError('REASON_REQUIRED')
        const role = actor.kind === 'STAFF' ? actor.staff.role : 'TAILOR'
        const priceBefore = effectiveItemPrice(base, extras)?.total ?? item.lineTotal
        if (!adjustmentAllowed(role, amount, adjustments, priceBefore, settings.policies.salesMaxDiscountPercent)) throw new OrderActionError('LIMIT')
        adjustments.push({ amount, reason: reason.slice(0, 300) })
      }

      const price = effectiveItemPrice(base, extras, adjustments)
      if (!price) throw new OrderActionError('BAD_INPUT')
      const stored: StoredPrice = {
        ...base,
        ...(before.quoteId ? { quoteId: before.quoteId } : {}),
        ...(extras.length ? { extras } : {}),
        ...(adjustments.length ? { adjustments } : {}),
      }
      const { count } = await tx.orderItem.updateMany({
        where: { id: itemId, version: expectedVersion },
        data: {
          ...(design ? { design: design as Prisma.InputJsonObject, hasEmbroidery: embroideryLevelOf(design) !== 'NONE' } : {}),
          ...(patch.measurements ? { measurements: measurements as Prisma.InputJsonObject, measurementStatus } : {}),
          priceBreakdown: stored as unknown as Prisma.InputJsonObject,
          lineTotal: price.total,
          version: { increment: 1 },
        },
      })
      if (count === 0) throw new OrderActionError('STALE')

      const result = await repriceOrder(tx, order.id, settings)
      await tx.itemChange.create({
        data: {
          orderItemId: itemId,
          actorKind: actor.kind,
          actorId: actor.kind === 'STAFF' ? actor.staff.id : actor.customerId,
          before: { design: item.design, measurements: item.measurements, lineTotal: item.lineTotal } as Prisma.InputJsonObject,
          after: {
            ...(patch.design !== undefined ? { design } : {}),
            ...(patch.measurements ? { measurements, measurementStatus } : {}),
            ...(patch.extras?.length ? { extras: patch.extras } : {}),
            ...(patch.priceAdjustment ? { priceAdjustment: patch.priceAdjustment.amount } : {}),
            lineTotal: price.total,
          } as Prisma.InputJsonObject,
          priceDelta: result.totalDelta,
          reason: patch.priceAdjustment?.reason?.trim() || null,
        },
      })
      if (actor.kind === 'STAFF') {
        await tx.auditLog.create({
          data: { staffId: actor.staff.id, action: 'order.change', entity: 'Order', entityId: order.id, after: { itemId, totalDelta: result.totalDelta } },
        })
      }
      if (result.totalDelta !== 0 && !order.customer.deletedAt) {
        await enqueueMessage(
          {
            channel: 'WHATSAPP',
            to: order.customer.phone,
            template: 'PRICE_CHANGED',
            vars: {
              number: order.number,
              total: formatINR(order.total + result.totalDelta),
              balance: formatINR(result.balance),
              link: `${appUrl()}/account/orders/${order.number}`,
            },
            customerId: order.customerId,
            orderId: order.id,
          },
          { tx },
        )
      }
      return result
    },
    { timeout: 20_000, maxWait: 10_000 },
  )
}

/** Shop-measured numbers: the outfit's measurements become CONFIRMED, so cutting can start. */
/** Staff confirm an outfit's measurements; they're also kept on the customer's account for next time. */
export async function confirmMeasurements(itemId: string, values: Record<string, number>, staff: StaffUser): Promise<ChangeResult> {
  const item = await db.orderItem.findUnique({
    where: { id: itemId },
    select: { version: true, personName: true, order: { select: { customerId: true, customer: { select: { name: true, deletedAt: true } } } } },
  })
  if (!item) throw new OrderActionError('NOT_FOUND')
  const result = await changeItem(itemId, { measurements: { values, source: 'SHOP_MEASURED' } }, { kind: 'STAFF', staff }, item.version)
  const { customer, customerId } = item.order
  if (!customer.deletedAt) {
    await keepShopMeasurements(customerId, item.personName?.trim() || customer.name?.trim() || 'Measured at the shop', values, staff.id)
  }
  return result
}

/** The order's discounts as they were placed, so percentage ones can be re-applied. */
function placedDiscounts(order: Order & { coupon: Coupon | null }): Discount[] {
  if (order.discountTotal <= 0) return []
  const label = order.coupon ? `Coupon ${order.coupon.code}` : 'Discount'
  if (order.coupon?.kind === 'PERCENT') {
    return [
      {
        kind: 'COUPON',
        label,
        amount: order.discountTotal,
        percent: order.coupon.value,
        ...(order.coupon.maxDiscount != null ? { max: order.coupon.maxDiscount } : {}),
      },
    ]
  }
  return [{ kind: 'COUPON', label, amount: order.discountTotal }]
}

/**
 * Works the order's totals out again from its items' prices, rewrites its lines, and settles the
 * money: what was paid beyond the new total becomes store credit (and leaves the order's paid
 * amount), and open balance links for the old amount are closed.
 */
async function repriceOrder(tx: Tx, orderId: string, settings: Awaited<ReturnType<typeof getSettings>>): Promise<ChangeResult> {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { coupon: true, items: { orderBy: { createdAt: 'asc' } } },
  })
  const priced = order.items.map((i) => ({ item: i, price: storedPrice(i.priceBreakdown) })).filter((p) => p.price !== null)
  const prices = priced.map((p) => currentPrice(p.price!))
  const subtotal = prices.reduce((s, p) => s + p.total, 0)
  const ctx: TaxContext = {
    deliveryStateCode: order.fulfilment === 'COURIER_IN' ? order.deliveryStateCode : null,
    international: order.fulfilment === 'COURIER_INTL',
  }
  const totals = computeOrderTotals({
    items: prices,
    discounts: rediscount(placedDiscounts(order), subtotal),
    shipping: order.shippingTotal,
    ctx,
    settings,
  })

  await tx.orderLine.deleteMany({ where: { orderId } })
  let at = 0
  for (const [n, p] of priced.entries()) {
    const taxed = totals.lines.slice(at, at + prices[n]!.lines.length)
    at += prices[n]!.lines.length
    await tx.orderLine.createMany({ data: taxed.map((l) => ({ ...l, orderId, orderItemId: p.item.id })) })
  }
  const rest = totals.lines.slice(at)
  if (rest.length > 0) await tx.orderLine.createMany({ data: rest.map((l) => ({ ...l, orderId })) })

  const credit = Math.max(0, order.amountPaid - totals.total)
  const amountPaid = order.amountPaid - credit
  const advanceDue = Math.min(order.advanceDue, totals.total)
  const status = deriveOrderStatus({
    cancelled: false,
    amountPaid,
    advanceDue,
    total: totals.total,
    fulfilment: order.fulfilment,
    dispatched: order.dispatchedAt !== null,
    items: order.items,
  })
  await tx.order.update({
    where: { id: orderId },
    data: {
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      taxTotal: totals.taxTotal,
      total: totals.total,
      advanceDue,
      amountPaid,
      creditIssued: { increment: credit },
      status,
    },
  })
  if (credit > 0) await tx.creditLedger.create({ data: { customerId: order.customerId, amount: credit, reason: 'PRICE_DROP', orderId } })
  await tx.couponRedemption.updateMany({ where: { orderId }, data: { amount: totals.discountTotal } })
  // A link sent for the old balance would now take the wrong amount.
  await tx.payment.updateMany({ where: { orderId, purpose: 'BALANCE', status: 'CREATED' }, data: { status: 'FAILED' } })

  return { totalDelta: totals.total - order.total, balance: Math.max(0, totals.total - amountPaid), credit }
}

/** The change history of an order's outfits, newest first (for the order pages). */
export function orderChanges(orderId: string) {
  return db.itemChange.findMany({
    where: { orderItem: { orderId } },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: { orderItem: { select: { title: true } } },
  })
}
