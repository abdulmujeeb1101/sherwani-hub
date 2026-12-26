// Checkout (design §5.6): from the cart to an order waiting for its advance. One transaction
// prices nothing from the browser: items, coupon, delivery, GST and the advance are all worked out
// here, and the same code previews the totals on the review step.
import type { Address, Coupon, OrderSource, PaymentMethod, Prisma } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { creditBalance } from '@/lib/data/account'
import { priceCart, quoteOrdered, type PricedCartItem } from '@/lib/data/cart'
import { activeLoad } from '@/lib/data/load'
import { applyPayment, closeOtherLinks } from '@/lib/data/payments'
import { addDays, isCalendarDate, istDate } from '@/lib/dates'
import { checkDeadline, type DeadlineItem, type DeadlineResult } from '@/lib/domain/deadline'
import { embroideryLevelOf } from '@/lib/domain/design'
import { evaluateCoupon, type CouponRefusal, type Discount } from '@/lib/domain/discounts'
import type { TaxContext } from '@/lib/domain/gst'
import { computeOrderTotals, type OrderTotals } from '@/lib/domain/totals'
import { paymentProvider } from '@/lib/integrations/payments'
import { UNPAID_ORDER_HOURS } from '@/lib/policies'
import { getSettings } from '@/lib/settings'
import type { Settings } from '@/lib/settings-schema'

type Tx = Prisma.TransactionClient

export type Fulfilment = 'PICKUP' | 'COURIER_IN' | 'COURIER_INTL'

export type CheckoutInput = {
  fulfilment: Fulfilment
  /** Needed for courier: one of the customer's own addresses. */
  addressId?: string
  /** "YYYY-MM-DD", India time. With it, the deadline check runs. */
  eventDate?: string
  rush: boolean
  couponCode?: string
  /** Pay with store credit first. */
  useCredit?: boolean
  /** utm_source / utm_medium / utm_campaign from the visit that brought the customer. */
  utm?: Record<string, string>
}

export type CheckoutErrorCode =
  | 'EMPTY_CART'
  | 'ITEM_PROBLEM'
  | 'CART_CHANGED'
  | 'ADDRESS_REQUIRED'
  | 'ADDRESS_NOT_FOUND'
  | 'ADDRESS_COUNTRY'
  | 'BAD_EVENT_DATE'
  | 'DEADLINE_NOT_POSSIBLE'
  | 'COUPON_NOT_FOUND'
  | `COUPON_${CouponRefusal}`
  | 'ADVANCE_TOO_LOW'
  | 'ADVANCE_TOO_HIGH'

type Failure = { ok: false; code: CheckoutErrorCode; deadline?: DeadlineResult }

export type CheckoutPreview = {
  ok: true
  items: PricedCartItem[]
  totals: OrderTotals
  discounts: Discount[]
  deadline: DeadlineResult | null
  /** Store credit the customer has, and how much of it this order would use now. */
  creditAvailable: number
  creditToUse: number
  /** To pay now, after store credit. */
  amountDueNow: number
}

export type PlaceOrderResult =
  | { ok: true; orderId: string; number: string; paymentId: string | null; amountDue: number }
  | Failure

const COURIER: Record<Fulfilment, 'NONE' | 'IN' | 'INTL'> = { PICKUP: 'NONE', COURIER_IN: 'IN', COURIER_INTL: 'INTL' }

/** What a cart item means for the workshop's timing: its garment and embroidery. */
/** How the ready-date check sees an item: a quote's own making days, or the design's garment, embroidery and options. */
function deadlineItem(item: PricedCartItem): DeadlineItem | null {
  if (item.makingDays !== null) return { makingDays: item.makingDays }
  if (!item.garmentType) return null
  return {
    garmentType: item.garmentType,
    embroideryLevel: item.design ? embroideryLevelOf(item.design) : 'NONE',
    extraDays: item.extraDays,
    ...(item.baseDays === null ? {} : { baseDays: item.baseDays }),
  }
}

type Prepared = {
  items: DirectItem[]
  address: Address | null
  coupon: Coupon | null
  discounts: Discount[]
  totals: OrderTotals
  deadline: DeadlineResult | null
  today: string
  load: number
  settings: Settings
}

/**
 * Everything both the preview and the real order need. With `tx`, the coupon row is locked and its
 * uses counted inside the transaction, so a limited coupon can't be used twice at once.
 */
async function prepare(customerId: string, input: CheckoutInput, items: DirectItem[], tx?: Tx): Promise<Prepared | Failure> {
  const client = tx ?? db
  if (items.length === 0) return { ok: false, code: 'EMPTY_CART' }
  if (items.some((i) => i.price === null)) return { ok: false, code: 'ITEM_PROBLEM' }
  const settings = await getSettings()

  let address: Address | null = null
  if (input.fulfilment !== 'PICKUP') {
    if (!input.addressId) return { ok: false, code: 'ADDRESS_REQUIRED' }
    address = await client.address.findFirst({ where: { id: input.addressId, customerId } })
    if (!address) return { ok: false, code: 'ADDRESS_NOT_FOUND' }
    if ((input.fulfilment === 'COURIER_IN') !== (address.country === 'IN')) return { ok: false, code: 'ADDRESS_COUNTRY' }
  }

  const today = istDate(new Date())
  const load = await activeLoad()
  let deadline: DeadlineResult | null = null
  if (input.eventDate !== undefined) {
    if (!isCalendarDate(input.eventDate)) return { ok: false, code: 'BAD_EVENT_DATE' }
    const timed = items.map(deadlineItem).filter((i) => i !== null)
    if (timed.length > 0) {
      deadline = checkDeadline(
        { today, eventDate: input.eventDate, items: timed, courier: COURIER[input.fulfilment], rush: input.rush, activeLoad: load },
        settings.deadline,
        settings.shipping,
      )
      if (deadline.status === 'NOT_POSSIBLE') return { ok: false, code: 'DEADLINE_NOT_POSSIBLE', deadline }
    }
  }

  const goods = items.reduce((s, i) => s + (i.price?.total ?? 0), 0)
  let coupon: Coupon | null = null
  const discounts: Discount[] = []
  const code = input.couponCode?.trim().toUpperCase()
  if (code) {
    coupon = await client.coupon.findUnique({ where: { code } })
    if (!coupon || (coupon.customerId !== null && coupon.customerId !== customerId)) return { ok: false, code: 'COUPON_NOT_FOUND' }
    if (tx) await tx.$queryRaw`SELECT "id" FROM "Coupon" WHERE "id" = ${coupon.id} FOR UPDATE`
    const [usedTotal, usedByCustomer, earlierOrders] = await Promise.all([
      client.couponRedemption.count({ where: { couponId: coupon.id } }),
      client.couponRedemption.count({ where: { couponId: coupon.id, customerId } }),
      // An unpaid order counts too, or two unpaid orders could both use a first-order coupon.
      client.order.count({ where: { customerId, status: { not: 'CANCELLED' } } }),
    ])
    const verdict = evaluateCoupon(coupon, { subtotal: goods, now: new Date(), isFirstOrder: earlierOrders === 0, usedByCustomer, usedTotal })
    if (!verdict.ok) return { ok: false, code: `COUPON_${verdict.reason}` }
    discounts.push({
      kind: 'COUPON',
      label: `Coupon ${coupon.code}`,
      amount: verdict.amount,
      ...(coupon.kind === 'PERCENT' ? { percent: coupon.value, ...(coupon.maxDiscount != null ? { max: coupon.maxDiscount } : {}) } : {}),
    })
  }
  // Wedding-group discounts come with Task 26; referral and points with Task 27.

  const shipping =
    input.fulfilment === 'COURIER_IN' ? settings.shipping.india : input.fulfilment === 'COURIER_INTL' ? settings.shipping.international : 0
  const ctx: TaxContext = {
    deliveryStateCode: input.fulfilment === 'COURIER_IN' ? (address?.stateCode ?? null) : null,
    international: input.fulfilment === 'COURIER_INTL',
  }
  const totals = computeOrderTotals({ items: items.map((i) => i.price!), discounts, shipping, ctx, settings })
  return { items, address, coupon, discounts, totals, deadline, today, load, settings }
}

/** The review step: the order's totals as they would be now. Saves nothing. */
export async function previewOrder(customerId: string, input: CheckoutInput): Promise<CheckoutPreview | Failure> {
  const cart = await priceCart({ customerId }, { rush: input.rush })
  const prepared = await prepare(customerId, input, cart.items)
  if ('ok' in prepared) return prepared
  const creditAvailable = await creditBalance(customerId)
  const creditToUse = input.useCredit ? Math.min(creditAvailable, prepared.totals.advanceDue) : 0
  return {
    ok: true,
    items: prepared.items,
    totals: prepared.totals,
    discounts: prepared.discounts,
    deadline: prepared.deadline,
    creditAvailable,
    creditToUse,
    amountDueNow: prepared.totals.advanceDue - creditToUse,
  }
}

/** Places the order for everything in the customer's cart. */
export async function placeOrder(customerId: string, input: CheckoutInput): Promise<PlaceOrderResult> {
  const cart = await priceCart({ customerId }, { rush: input.rush })
  return placeOrderFromItems(customerId, cart.items, input, { fromCart: true })
}

/** An item priced outside a cart (walk-in), with the measurements the shop took, if any. */
export type DirectItem = PricedCartItem & { measurements?: { values: Record<string, number>; source: keyof typeof MEASUREMENT_STATUS } }

export type PlaceOptions = {
  /** The items are the customer's cart items: check they're still there, then empty the cart. */
  fromCart?: boolean
  source?: OrderSource
  /** Paid at the counter now (walk-in): at least the advance, at most the total. */
  paidNow?: { method: Extract<PaymentMethod, 'CASH' | 'UPI_COUNTER' | 'CARD_COUNTER'>; amount: number; staffId: string }
}

/** Places an order for already-priced items: the cart's, or a walk-in's (R14). */
export async function placeOrderFromItems(
  customerId: string,
  items: DirectItem[],
  input: CheckoutInput,
  opts: PlaceOptions = {},
): Promise<PlaceOrderResult> {
  return db.$transaction(
    async (tx) => {
      // One checkout at a time per customer: store credit and the cart can't be used twice.
      await tx.$queryRaw`SELECT "id" FROM "Customer" WHERE "id" = ${customerId} FOR UPDATE`
      const ids = items.map((i) => i.id)
      if (opts.fromCart && ids.length > 0 && (await tx.cartItem.count({ where: { id: { in: ids } } })) !== ids.length) {
        return { ok: false, code: 'CART_CHANGED' }
      }
      for (const item of items) {
        if (item.quoteId && (await quoteOrdered(tx, item.quoteId))) return { ok: false, code: 'ITEM_PROBLEM' }
      }
      const prepared = await prepare(customerId, input, items, tx)
      if ('ok' in prepared) return prepared
      return createOrder(tx, customerId, input, prepared, opts)
    },
    { timeout: 20_000, maxWait: 15_000 },
  )
}

/** The totals an order of these items would have now (the walk-in screen's summary). Saves nothing. */
export async function previewItems(customerId: string, items: DirectItem[], input: CheckoutInput): Promise<{ ok: true; totals: OrderTotals; deadline: DeadlineResult | null } | Failure> {
  const prepared = await prepare(customerId, input, items)
  if ('ok' in prepared) return prepared
  return { ok: true, totals: prepared.totals, deadline: prepared.deadline }
}

/** The next order number for this year, e.g. SH-2026-00042. Callers hold the transaction. */
async function nextOrderNumber(tx: Tx, prefix: string, today: string): Promise<string> {
  // Serialises numbering across servers; released when the transaction ends.
  await tx.$queryRaw`SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(hashtext('order-number'))) AS l`
  const start = `${prefix}-${today.slice(0, 4)}-`
  const last = await tx.order.findFirst({ where: { number: { startsWith: start } }, orderBy: { number: 'desc' }, select: { number: true } })
  const seq = last ? Number(last.number.slice(start.length)) + 1 : 1
  return `${start}${String(seq).padStart(5, '0')}`
}

const MEASUREMENT_STATUS = {
  SHOP_MEASURED: 'CONFIRMED',
  STANDARD_SIZE: 'STANDARD_SIZE',
  ESTIMATE: 'ESTIMATE',
  ENTERED: 'PENDING',
} as const

async function createOrder(tx: Tx, customerId: string, input: CheckoutInput, p: Prepared, opts: PlaceOptions = {}): Promise<PlaceOrderResult> {
  const { totals, settings } = p
  if (opts.paidNow && opts.paidNow.amount < totals.advanceDue) return { ok: false, code: 'ADVANCE_TOO_LOW' }
  if (opts.paidNow && opts.paidNow.amount > totals.total) return { ok: false, code: 'ADVANCE_TOO_HIGH' }
  const number = await nextOrderNumber(tx, settings.shop.invoicePrefix, p.today)
  const fullUpFront = totals.advanceDue >= totals.total
  const order = await tx.order.create({
    data: {
      number,
      customerId,
      status: 'PENDING_PAYMENT',
      fulfilment: input.fulfilment,
      address: p.address
        ? {
            label: p.address.label,
            name: p.address.name,
            phone: p.address.phone,
            line1: p.address.line1,
            line2: p.address.line2,
            city: p.address.city,
            state: p.address.state,
            stateCode: p.address.stateCode,
            postalCode: p.address.postalCode,
            country: p.address.country,
          }
        : undefined,
      deliveryStateCode: input.fulfilment === 'COURIER_IN' ? p.address?.stateCode : null,
      eventDate: input.eventDate ? new Date(`${input.eventDate}T00:00:00Z`) : null,
      deadlineStatus: p.deadline?.status ?? null,
      rush: input.rush,
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      shippingTotal: totals.shippingTotal,
      taxTotal: totals.taxTotal,
      total: totals.total,
      advanceDue: totals.advanceDue,
      advancePercent: settings.payments.advancePercent,
      couponId: p.coupon?.id ?? null,
      source: opts.source ?? (p.items.every((i) => i.kind === 'QUOTE') ? 'QUOTE' : 'WEB'),
      ...(input.utm && Object.keys(input.utm).length > 0 ? { utm: input.utm } : {}),
    },
  })

  // Items, each with its own copy of the design and measurements, and their taxed lines.
  let lineIndex = 0
  for (const item of p.items) {
    const price = item.price!
    const timed = deadlineItem(item)
    const ready = timed
      ? checkDeadline(
          {
            today: p.today,
            eventDate: input.eventDate ?? addDays(p.today, 365),
            items: [timed],
            courier: COURIER[input.fulfilment],
            rush: input.rush,
            activeLoad: p.load,
          },
          settings.deadline,
          settings.shipping,
        ).readyDate
      : null
    const profile = item.measurementProfileId
      ? await tx.measurementProfile.findFirst({ where: { id: item.measurementProfileId, customerId } })
      : null
    const created = await tx.orderItem.create({
      data: {
        orderId: order.id,
        kind: item.kind,
        garmentType: item.garmentType,
        styleId: item.styleId,
        title: item.title,
        personName: item.personName,
        design: item.design ? (item.design as Prisma.InputJsonObject) : undefined,
        measurements: item.measurements
          ? (item.measurements.values as Prisma.InputJsonObject)
          : profile
            ? (profile.values as Prisma.InputJsonValue)
            : undefined,
        measurementStatus: item.measurements
          ? MEASUREMENT_STATUS[item.measurements.source]
          : profile
            ? MEASUREMENT_STATUS[profile.source]
            : 'PENDING',
        priceBreakdown: { ...price, ...(item.quoteId ? { quoteId: item.quoteId } : {}) } as unknown as Prisma.InputJsonObject,
        lineTotal: price.total,
        stage: 'NEW',
        dueDate: ready ? new Date(`${ready}T00:00:00Z`) : null,
        hasEmbroidery: item.hasEmbroidery,
      },
    })
    const taxed = totals.lines.slice(lineIndex, lineIndex + price.lines.length)
    lineIndex += price.lines.length
    await tx.orderLine.createMany({ data: taxed.map((l) => ({ ...l, orderId: order.id, orderItemId: created.id })) })
  }
  // What is left is the delivery line.
  const rest = totals.lines.slice(lineIndex)
  if (rest.length > 0) await tx.orderLine.createMany({ data: rest.map((l) => ({ ...l, orderId: order.id })) })

  if (p.coupon) {
    await tx.couponRedemption.create({ data: { couponId: p.coupon.id, orderId: order.id, customerId, amount: totals.discountTotal } })
  }

  // Paid at the counter (walk-in): recorded as paid now, through the same applyPayment as online
  // payments (status, receipt, "order confirmed").
  if (opts.paidNow) {
    const paid = await tx.payment.create({
      data: {
        orderId: order.id,
        purpose: opts.paidNow.amount >= totals.total ? 'FULL' : 'ADVANCE',
        method: opts.paidNow.method,
        amount: opts.paidNow.amount,
        status: 'PAID',
        paidAt: new Date(),
        recordedById: opts.paidNow.staffId,
      },
    })
    await applyPayment(tx, paid.id)
    return { ok: true, orderId: order.id, number, paymentId: paid.id, amountDue: 0 }
  }

  // Store credit pays first; the provider is asked only for the rest.
  const purpose = fullUpFront ? 'FULL' : 'ADVANCE'
  let creditUsed = 0
  if (input.useCredit) {
    const balance = (await tx.creditLedger.aggregate({ where: { customerId }, _sum: { amount: true } }))._sum.amount ?? 0
    creditUsed = Math.min(Math.max(0, balance), totals.advanceDue)
    if (creditUsed > 0) {
      const credit = await tx.payment.create({
        data: { orderId: order.id, purpose, method: 'STORE_CREDIT', amount: creditUsed, status: 'PAID', paidAt: new Date() },
      })
      await tx.creditLedger.create({ data: { customerId, amount: -creditUsed, reason: 'REDEEM', orderId: order.id } })
      await applyPayment(tx, credit.id)
    }
  }
  const amountDue = totals.advanceDue - creditUsed
  const payment =
    amountDue > 0
      ? await tx.payment.create({ data: { orderId: order.id, purpose, method: paymentProvider().name, amount: amountDue } })
      : null

  if (opts.fromCart) await tx.cartItem.deleteMany({ where: { id: { in: p.items.map((i) => i.id) } } })
  return { ok: true, orderId: order.id, number, paymentId: payment?.id ?? null, amountDue }
}

/**
 * The job that cancels online orders whose advance was never paid, so they don't hold coupon uses
 * or the customer's store credit for ever. Walk-in orders are left for staff. Store credit used on
 * the order goes back. Returns how many were cancelled.
 */
export async function expirePendingOrders(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - UNPAID_ORDER_HOURS * 3600_000)
  const stale = await db.order.findMany({
    where: { status: 'PENDING_PAYMENT', source: { not: 'WALK_IN' }, createdAt: { lt: cutoff } },
    select: { id: true },
    take: 200,
  })
  let cancelled = 0
  for (const { id } of stale) {
    const done = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`
      const order = await tx.order.findUnique({ where: { id }, include: { payments: true } })
      if (!order || order.status !== 'PENDING_PAYMENT') return false
      const paid = order.payments.filter((p) => p.status === 'PAID')
      // Real money on it (not just store credit) is for staff to sort out, not a job.
      if (paid.some((p) => p.method !== 'STORE_CREDIT')) return false
      const credit = paid.reduce((s, p) => s + p.amount, 0)
      if (credit > 0) await tx.creditLedger.create({ data: { customerId: order.customerId, amount: credit, reason: 'REFUND_AS_CREDIT', orderId: id } })
      await closeOtherLinks(tx, id)
      await tx.couponRedemption.deleteMany({ where: { orderId: id } })
      await tx.order.update({
        where: { id },
        data: { status: 'CANCELLED', cancelledAt: now, cancelReason: `Not paid within ${UNPAID_ORDER_HOURS} hours` },
      })
      await tx.auditLog.create({ data: { action: 'order.expire', entity: 'Order', entityId: id, after: { creditBack: credit } } })
      return true
    })
    if (done) cancelled += 1
  }
  return cancelled
}
