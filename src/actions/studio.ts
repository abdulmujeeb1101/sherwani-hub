'use server'
// The design studio's buttons: the live price, Save / Share, and Add to cart.
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { hit } from '@/lib/auth/rate-limit'
import { getCustomer } from '@/lib/auth/session'
import { cartRefForAdding } from '@/lib/cart-session'
import { clientIp } from '@/lib/client-ip'
import { addItem, type CartErrorCode } from '@/lib/data/cart'
import { quoteDesign, saveDesignFor } from '@/lib/data/studio'
import type { DeadlineResult } from '@/lib/domain/deadline'
import type { ItemPrice } from '@/lib/domain/pricing'

export type StudioQuote =
  | { ok: true; price: ItemPrice; deadline?: DeadlineResult }
  | { ok: false; errors: Record<string, string> }

export type StudioActionResult<T = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string; errors?: Record<string, string> }

const QuoteOptions = z.object({
  eventDate: z.string().max(10).optional(),
  courier: z.enum(['NONE', 'IN', 'INTL']).optional(),
  rush: z.boolean().optional(),
})

/** The live price (and deadline, once there is an event date) for the studio. */
export async function quoteStudioDesign(design: unknown, options: unknown): Promise<StudioQuote> {
  const opts = QuoteOptions.safeParse(options ?? {})
  if (!opts.success) return { ok: false, errors: { design: 'Something went wrong. Please refresh the page.' } }
  const quote = await quoteDesign(design, opts.data)
  if (!quote.ok) return quote
  return { ok: true, price: quote.price, ...(quote.deadline ? { deadline: quote.deadline } : {}) }
}

const firstError = (errors: Record<string, string>) => Object.values(errors)[0] ?? 'Some choices need attention.'

async function visitorKey(customerId: string | undefined): Promise<string> {
  return customerId ? `customer:${customerId}` : `ip:${await clientIp()}`
}

/** Saves the design for its share link (into the account when signed in). */
export async function saveDesign(
  design: unknown,
  title: unknown,
  savedToken?: unknown,
): Promise<StudioActionResult<{ shareToken: string }>> {
  const customer = await getCustomer()
  if (!(await hit(`save-design:${await visitorKey(customer?.id)}`, 30, 3600))) {
    return { ok: false, error: 'Too many saves. Please try again in an hour.' }
  }
  const result = await saveDesignFor(
    customer?.id ?? null,
    design,
    typeof title === 'string' ? title : '',
    typeof savedToken === 'string' ? savedToken : undefined,
  )
  return result.ok ? result : { ok: false, error: firstError(result.errors), errors: result.errors }
}

const CART_ERRORS: Record<CartErrorCode, string> = {
  NO_CART: 'Something went wrong. Please refresh the page.',
  CART_FULL: 'Your cart is full (20 items). Check out or remove something first.',
  NOT_OFFERED: 'This is not offered yet.',
  INVALID_DESIGN: 'Some choices need attention.',
  PROFILE_NOT_FOUND: 'Those measurements could not be found.',
  QUOTE_NOT_AVAILABLE: 'This quote is no longer available.',
}

/** Puts the design in the visitor's cart (an anonymous cart until they sign in). */
export async function addDesignToCart(
  design: unknown,
  personName: unknown,
  measurementProfileId?: unknown,
): Promise<StudioActionResult> {
  const customer = await getCustomer()
  if (!(await hit(`cart-add:${await visitorKey(customer?.id)}`, 60, 3600))) {
    return { ok: false, error: 'Too many items added. Please try again in an hour.' }
  }
  const result = await addItem(await cartRefForAdding(), {
    kind: 'DESIGN',
    design,
    personName: typeof personName === 'string' ? personName : undefined,
    measurementProfileId: typeof measurementProfileId === 'string' && measurementProfileId ? measurementProfileId : undefined,
  })
  if (!result.ok) {
    return { ok: false, error: result.errors ? firstError(result.errors) : CART_ERRORS[result.code], errors: result.errors }
  }
  revalidatePath('/cart')
  return { ok: true }
}
