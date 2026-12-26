// The cart: designs and accepted quotes waiting for checkout. Prices are never stored here; they
// are worked out again from today's catalogue every time the cart is shown or ordered.
import type { CartItem, ItemKind, Prisma } from '@/generated/prisma/client'
import type { RenderSpec } from '@/components/garment/spec'
import { db } from '@/lib/db'
import { checkReferenceFiles, quoteDesign } from '@/lib/data/studio'
import { embroideryLevelOf } from '@/lib/domain/design'
import type { ItemPrice } from '@/lib/domain/pricing'
import { GARMENT_LABELS, type DesignConfig, type GarmentType } from '@/lib/domain/types'
import { roundToRupee } from '@/lib/money'

export const MAX_CART_ITEMS = 20

/** Whose cart: a signed-in customer's, or an anonymous visitor's (the sh_cart cookie). */
export type CartRef = { customerId?: string | null; anonId?: string | null }

export type NewCartItem = {
  kind: ItemKind
  /** A DesignConfig; checked by quoteDesign. */
  design?: unknown
  /** Who the outfit is for, e.g. "Father". */
  personName?: string
  measurementProfileId?: string
  quoteId?: string
  giftCard?: { amount: number; recipientName: string; recipientPhone: string; message?: string }
  swatchFabricIds?: string[]
  groupMemberId?: string
}

export type CartErrorCode =
  | 'NO_CART'
  | 'CART_FULL'
  | 'NOT_OFFERED'
  | 'INVALID_DESIGN'
  | 'PROFILE_NOT_FOUND'
  | 'QUOTE_NOT_AVAILABLE'

export type AddItemResult =
  | { ok: true; itemId: string }
  | { ok: false; code: CartErrorCode; errors?: Record<string, string> }

export type PricedCartItem = {
  id: string
  kind: ItemKind
  title: string
  personName: string | null
  /** Null when there is none, or the profile has since been deleted. */
  measurementProfileId: string | null
  quoteId: string | null
  design: DesignConfig | null
  garmentType: GarmentType | null
  styleId: string | null
  spec: RenderSpec | null
  /** Making days the design's chosen options add. */
  extraDays: number
  /** The style's own base days (it has its own making days); null otherwise. */
  baseDays: number | null
  /** A quote's own making days (they replace the garment's usual ones); null for designs. */
  makingDays: number | null
  /** Gets the embroidery stage in the workshop. */
  hasEmbroidery: boolean
  /** Null when the item can't be ordered as it is; `problem` says why. */
  price: ItemPrice | null
  problem: string | null
}

export type PricedCart = {
  items: PricedCartItem[]
  /** Items that can be ordered, including GST, before delivery and discounts. */
  subtotal: number
  /** True when there is at least one item and every item can be ordered. */
  ok: boolean
}

type CartKey = { customerId: string } | { anonId: string }

function cartKey(ref: CartRef): CartKey | null {
  if (ref.customerId) return { customerId: ref.customerId }
  if (ref.anonId) return { anonId: ref.anonId }
  return null
}

export async function getCart(ref: CartRef) {
  const key = cartKey(ref)
  if (!key) return null
  return db.cart.findUnique({
    where: key,
    include: { items: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } },
  })
}

/** Whether a quote is already part of an order that wasn't cancelled (its id is kept in the item's price breakdown). */
export async function quoteOrdered(client: Prisma.TransactionClient, quoteId: string): Promise<boolean> {
  const count = await client.orderItem.count({
    where: { priceBreakdown: { path: ['quoteId'], equals: quoteId }, order: { status: { not: 'CANCELLED' } } },
  })
  return count > 0
}

/** An accepted, unexpired quote with a price, belonging to this customer, not ordered yet. */
async function usableQuote(quoteId: string, customerId: string) {
  const quote = await db.quote.findFirst({
    where: {
      id: quoteId,
      customerId,
      status: 'ACCEPTED',
      price: { not: null },
      OR: [{ validUntil: null }, { validUntil: { gte: new Date() } }],
    },
  })
  return quote && !(await quoteOrdered(db, quote.id)) ? quote : null
}

export async function addItem(ref: CartRef, item: NewCartItem): Promise<AddItemResult> {
  const key = cartKey(ref)
  if (!key) return { ok: false, code: 'NO_CART' }
  // Gift cards, swatch kits and wedding groups come in round 2.
  if (item.kind === 'GIFT_CARD' || item.kind === 'SWATCH_KIT' || item.groupMemberId) {
    return { ok: false, code: 'NOT_OFFERED' }
  }

  let data: Omit<Prisma.CartItemUncheckedCreateInput, 'cartId'>
  if (item.kind === 'DESIGN') {
    const quote = await quoteDesign(item.design)
    if (!quote.ok) return { ok: false, code: 'INVALID_DESIGN', errors: quote.errors }
    const photoError = await checkReferenceFiles(ref.customerId, quote.design.referenceFileIds)
    if (photoError) return { ok: false, code: 'INVALID_DESIGN', errors: { referenceFileIds: photoError } }
    if (item.measurementProfileId) {
      const profile = ref.customerId
        ? await db.measurementProfile.findFirst({ where: { id: item.measurementProfileId, customerId: ref.customerId } })
        : null
      if (!profile) return { ok: false, code: 'PROFILE_NOT_FOUND' }
    }
    data = {
      kind: 'DESIGN',
      design: quote.design as Prisma.InputJsonObject,
      personName: item.personName?.trim().slice(0, 60) || null,
      measurementProfileId: item.measurementProfileId ?? null,
    }
  } else {
    const quote = item.quoteId && ref.customerId ? await usableQuote(item.quoteId, ref.customerId) : null
    if (!quote) return { ok: false, code: 'QUOTE_NOT_AVAILABLE' }
    data = { kind: 'QUOTE', quoteId: quote.id }
  }

  return db.$transaction(async (tx): Promise<AddItemResult> => {
    // Touching the cart also restarts its idle time (for the round-2 abandoned-cart reminder).
    const cart = await tx.cart.upsert({ where: key, create: key, update: { reminderSentAt: null } })
    if (data.quoteId) {
      const existing = await tx.cartItem.findFirst({ where: { cartId: cart.id, quoteId: data.quoteId } })
      if (existing) return { ok: true, itemId: existing.id }
    }
    if ((await tx.cartItem.count({ where: { cartId: cart.id } })) >= MAX_CART_ITEMS) {
      return { ok: false, code: 'CART_FULL' }
    }
    const created = await tx.cartItem.create({ data: { ...data, cartId: cart.id } })
    return { ok: true, itemId: created.id }
  })
}

/** Removes one item, only from this visitor's own cart. True when something was removed. */
export async function removeItem(ref: CartRef, itemId: string): Promise<boolean> {
  const key = cartKey(ref)
  if (!key) return false
  const { count } = await db.cartItem.deleteMany({ where: { id: itemId, cart: key } })
  if (count > 0) await db.cart.update({ where: key, data: { reminderSentAt: null } })
  return count > 0
}

/** At sign-in: moves the anonymous cart's items into the customer's cart, then drops it. */
export async function mergeAnonCart(anonId: string, customerId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const anon = await tx.cart.findUnique({ where: { anonId } })
    if (!anon) return
    const target = await tx.cart.upsert({
      where: { customerId },
      create: { customerId },
      update: { reminderSentAt: null },
    })
    await tx.cartItem.updateMany({ where: { cartId: anon.id }, data: { cartId: target.id } })
    await tx.cart.delete({ where: { id: anon.id } })
  })
}

/** Prices every item from today's catalogue. `rush` adds the rush fee to designs. */
export async function priceCart(ref: CartRef, opts: { rush?: boolean } = {}): Promise<PricedCart> {
  const cart = await getCart(ref)
  if (!cart) return { items: [], subtotal: 0, ok: false }
  const items = await Promise.all(cart.items.map((item) => priceCartItem(item, cart.customerId, opts.rush ?? false)))
  return {
    items,
    subtotal: items.reduce((sum, i) => sum + (i.price?.total ?? 0), 0),
    ok: items.length > 0 && items.every((i) => i.price !== null),
  }
}

async function priceCartItem(item: CartItem, customerId: string | null, rush: boolean): Promise<PricedCartItem> {
  const base = {
    id: item.id,
    kind: item.kind,
    personName: item.personName,
    measurementProfileId: null,
    quoteId: item.quoteId,
    design: null,
    garmentType: null,
    styleId: null,
    spec: null,
    extraDays: 0,
    baseDays: null,
    makingDays: null,
    hasEmbroidery: false,
    price: null,
    problem: null,
  }

  if (item.kind === 'DESIGN') {
    const profile =
      item.measurementProfileId && customerId
        ? await db.measurementProfile.findFirst({ where: { id: item.measurementProfileId, customerId } })
        : null
    const quote = await quoteDesign(item.design, { chestCm: chestOf(profile?.values), rush })
    if (!quote.ok) {
      return {
        ...base,
        title: await designTitle(item.design),
        problem: 'Some choices for this outfit are no longer available. Please remove it and design it again.',
      }
    }
    return {
      ...base,
      title: quote.title,
      measurementProfileId: profile?.id ?? null,
      design: quote.design,
      garmentType: quote.design.garmentType,
      styleId: quote.styleId,
      spec: quote.spec,
      extraDays: quote.extraDays,
      baseDays: quote.baseDays,
      hasEmbroidery: embroideryLevelOf(quote.design) !== 'NONE',
      price: quote.price,
    }
  }

  if (item.kind === 'QUOTE') {
    const quote = item.quoteId && customerId ? await usableQuote(item.quoteId, customerId) : null
    if (!quote?.price) {
      return { ...base, title: 'Quoted outfit', problem: 'This quote has expired or been withdrawn. Please ask us for a new one.' }
    }
    // The quoted price stands as it is: it already includes GST, and the rush fee doesn't apply.
    const garment = quote.garmentType ? GARMENT_LABELS[quote.garmentType] : 'Outfit'
    const amount = roundToRupee(quote.price)
    return {
      ...base,
      title: `Your quoted ${garment.toLowerCase()}`,
      garmentType: quote.garmentType,
      makingDays: quote.makingDays,
      hasEmbroidery: quote.hasEmbroidery,
      price: {
        lines: [{ kind: 'OUTFIT', label: garment, amount, taxClass: 'APPAREL' }],
        total: amount,
        parts: { stitching: amount, fabric: 0, options: 0, addOns: 0, rush: 0 },
      },
    }
  }

  return { ...base, title: 'Item', problem: 'This item is not offered yet.' }
}

/** The chest (cm) from a measurement profile's values, if it has one. */
function chestOf(values: Prisma.JsonValue | undefined): number | undefined {
  const chest = values && typeof values === 'object' && !Array.isArray(values) ? values.chest : undefined
  return typeof chest === 'number' ? chest : undefined
}

/** A name for a design that can no longer be priced: its style's name, or the garment. */
async function designTitle(design: Prisma.JsonValue): Promise<string> {
  const d = design && typeof design === 'object' && !Array.isArray(design) ? design : {}
  if (typeof d.styleSlug === 'string') {
    const style = await db.style.findUnique({ where: { slug: d.styleSlug }, select: { name: true } })
    if (style) return style.name
  }
  const garment = typeof d.garmentType === 'string' ? GARMENT_LABELS[d.garmentType as GarmentType] : undefined
  return garment ?? 'Outfit'
}
