// Small helpers shared by the database tests.
import { randomBytes, randomInt } from 'node:crypto'
import type { OrderStatus, Stage } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import type { DesignConfig } from '@/lib/domain/types'

let orderSeq = 0

/** A bare order with one ₹1,000 item per stage given. */
export function newOrder(customerId: string, status: OrderStatus, stages: Stage[]) {
  orderSeq += 1
  return db.order.create({
    data: {
      number: `SH-TEST-${Date.now()}-${orderSeq}`,
      customerId,
      status,
      fulfilment: 'PICKUP',
      subtotal: 100000,
      taxTotal: 4762,
      total: 100000,
      advanceDue: 50000,
      advancePercent: 50,
      items: {
        create: stages.map((stage) => ({ kind: 'DESIGN' as const, title: 'Test outfit', priceBreakdown: {}, lineTotal: 100000, stage })),
      },
    },
    include: { items: true },
  })
}

/** A new customer with a fresh Indian mobile number. */
export function newCustomer() {
  return db.customer.create({
    data: {
      phone: `+919${String(randomInt(0, 1e9)).padStart(9, '0')}`,
      referralCode: randomBytes(5).toString('hex').toUpperCase(),
    },
  })
}

/** A new customer whose cart holds one accepted quote at `price` (an easy way to get exact totals). */
export async function customerWithQuote(price: number) {
  const customer = await newCustomer()
  const quote = await db.quote.create({
    data: {
      customerId: customer.id,
      garmentType: 'SHERWANI',
      description: 'Like the photo',
      status: 'ACCEPTED',
      price,
      makingDays: 21,
      validUntil: new Date(Date.now() + 24 * 60 * 60_000),
    },
  })
  const cart = await db.cart.upsert({ where: { customerId: customer.id }, create: { customerId: customer.id }, update: {} })
  await db.cartItem.create({ data: { cartId: cart.id, kind: 'QUOTE', quoteId: quote.id } })
  return { customer, quote }
}

/** A seeded style's own design: its default fabric and choices, no add-ons. */
export async function styleDesign(slug: string): Promise<DesignConfig> {
  const style = await db.style.findUniqueOrThrow({ where: { slug } })
  return {
    garmentType: style.garmentType,
    styleSlug: style.slug,
    fabric: style.defaultFabricId ? { kind: 'SHOP', fabricId: style.defaultFabricId } : { kind: 'OWN' },
    options: style.defaultOptions as DesignConfig['options'],
    addOns: [],
  }
}
