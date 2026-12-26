// Walk-in orders (design §5.12): staff build the outfits in the studio at the counter, take the
// measurements, and record the advance paid there. The same prices, rules and order code as the
// website (placeOrderFromItems), with source WALK_IN.
import { z } from 'zod'
import type { StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { can } from '@/lib/auth/permissions'
import { loginOrCreateCustomer } from '@/lib/auth/otp'
import { keepShopMeasurements } from '@/lib/data/account'
import { placeOrderFromItems, previewItems, type CheckoutErrorCode, type DirectItem } from '@/lib/data/checkout'
import { quoteDesign } from '@/lib/data/studio'
import type { DeadlineResult } from '@/lib/domain/deadline'
import { embroideryLevelOf } from '@/lib/domain/design'
import { validateMeasurements } from '@/lib/domain/measurements'
import type { OrderTotals } from '@/lib/domain/totals'
import { normalizePhone } from '@/lib/phone'

const Measurements = z.object({
  values: z.record(z.string(), z.number()),
  source: z.enum(['SHOP_MEASURED', 'STANDARD_SIZE', 'ESTIMATE', 'ENTERED']),
})

const Item = z.object({
  design: z.unknown(),
  personName: z.string().trim().max(60).optional(),
  measurements: Measurements.optional(),
})

const Draft = z.object({
  items: z.array(Item).min(1).max(10),
  eventDate: z.string().max(10).optional(),
  rush: z.boolean().default(false),
})

const WalkIn = Draft.extend({
  phone: z.string().trim().min(6).max(30),
  name: z.string().trim().min(1).max(80),
  advance: z.object({ method: z.enum(['CASH', 'UPI_COUNTER', 'CARD_COUNTER']), amount: z.number().int().positive() }),
})

export type WalkInDraft = z.input<typeof Draft>
export type WalkInInput = z.input<typeof WalkIn>

export type WalkInErrorCode = CheckoutErrorCode | 'NOT_ALLOWED' | 'BAD_INPUT' | 'INVALID_PHONE' | 'BAD_MEASUREMENTS'
type Failure = { ok: false; code: WalkInErrorCode; item?: number; errors?: Record<string, string> }

/** Prices each outfit like the studio does; the first problem is reported with its index. */
async function priceItems(draft: z.output<typeof Draft>): Promise<{ ok: true; items: DirectItem[] } | Failure> {
  const items: DirectItem[] = []
  for (const [n, i] of draft.items.entries()) {
    if (i.measurements) {
      const errors = validateMeasurements(i.measurements.values)
      if (Object.keys(errors).length > 0) return { ok: false, code: 'BAD_MEASUREMENTS', item: n, errors }
    }
    const chest = i.measurements?.values.chest
    const quote = await quoteDesign(i.design, { chestCm: chest, rush: draft.rush })
    if (!quote.ok) return { ok: false, code: 'ITEM_PROBLEM', item: n, errors: quote.errors }
    items.push({
      id: `walk-in-${n}`,
      kind: 'DESIGN',
      title: quote.title,
      personName: i.personName || null,
      measurementProfileId: null,
      quoteId: null,
      design: quote.design,
      garmentType: quote.design.garmentType,
      styleId: quote.styleId,
      spec: quote.spec,
      extraDays: quote.extraDays,
      baseDays: quote.baseDays,
      makingDays: null,
      hasEmbroidery: embroideryLevelOf(quote.design) !== 'NONE',
      price: quote.price,
      problem: null,
      ...(i.measurements ? { measurements: i.measurements } : {}),
    })
  }
  return { ok: true, items }
}

/** The order's totals and advance before the customer pays (no customer needed yet). */
export async function previewWalkIn(
  input: WalkInDraft,
): Promise<{ ok: true; totals: OrderTotals; deadline: DeadlineResult | null } | Failure> {
  const parsed = Draft.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT' }
  const priced = await priceItems(parsed.data)
  if (!priced.ok) return priced
  return previewItems('', priced.items, { fulfilment: 'PICKUP', rush: parsed.data.rush, eventDate: parsed.data.eventDate || undefined })
}

export async function createWalkInOrder(staff: StaffUser, input: WalkInInput): Promise<{ ok: true; orderId: string; number: string } | Failure> {
  if (!can(staff.role, 'orders.write')) return { ok: false, code: 'NOT_ALLOWED' }
  const parsed = WalkIn.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT' }
  const w = parsed.data
  const phone = normalizePhone(w.phone)
  if (!phone) return { ok: false, code: 'INVALID_PHONE' }
  const priced = await priceItems(w)
  if (!priced.ok) return priced

  // The same customer account as signing in on the website with this phone.
  const customer = await loginOrCreateCustomer(phone, { marketingWhatsapp: false })
  if (!customer.name) await db.customer.update({ where: { id: customer.id }, data: { name: w.name } })

  const placed = await placeOrderFromItems(
    customer.id,
    priced.items,
    { fulfilment: 'PICKUP', rush: w.rush, eventDate: w.eventDate || undefined },
    { source: 'WALK_IN', paidNow: { method: w.advance.method, amount: w.advance.amount, staffId: staff.id } },
  )
  if (!placed.ok) return placed

  // Keep the shop's measurements on the customer's account for the next order.
  for (const i of w.items) {
    if (i.measurements?.source !== 'SHOP_MEASURED') continue
    await keepShopMeasurements(customer.id, i.personName || w.name, i.measurements.values, staff.id)
  }
  await db.auditLog.create({
    data: { staffId: staff.id, action: 'order.walk_in', entity: 'Order', entityId: placed.orderId, after: { paid: w.advance.amount, method: w.advance.method } },
  })
  return { ok: true, orderId: placed.orderId, number: placed.number }
}
