// Which cart a visitor is using: the signed-in customer's, or an anonymous one named by the sh_cart
// cookie (16 random bytes, 30 days) until they sign in, when it merges into theirs.
import { randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { getCustomer } from '@/lib/auth/session'
import { mergeAnonCart, type CartRef } from '@/lib/data/cart'

export const CART_COOKIE = 'sh_cart'
const CART_COOKIE_MAX_AGE = 30 * 24 * 60 * 60
/** 16 bytes in base64url. Anything else in the cookie is ignored. */
const ANON_ID = /^[A-Za-z0-9_-]{22}$/

async function anonIdFromCookie(): Promise<string | null> {
  const value = (await cookies()).get(CART_COOKIE)?.value
  return value && ANON_ID.test(value) ? value : null
}

/** The visitor's cart, creating nothing (for showing it). */
export async function currentCartRef(): Promise<CartRef> {
  const customer = await getCustomer()
  if (customer) return { customerId: customer.id }
  const anonId = await anonIdFromCookie()
  return anonId ? { anonId } : {}
}

/** The visitor's cart, first giving an anonymous visitor a cart cookie. Server actions only. */
export async function cartRefForAdding(): Promise<CartRef> {
  const ref = await currentCartRef()
  if (ref.customerId || ref.anonId) return ref
  const anonId = randomBytes(16).toString('base64url')
  ;(await cookies()).set(CART_COOKIE, anonId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: CART_COOKIE_MAX_AGE,
  })
  return { anonId }
}

/** At sign-in: moves the anonymous cart into the customer's, then forgets the cookie. */
export async function mergeCartAtLogin(customerId: string): Promise<void> {
  const anonId = await anonIdFromCookie()
  if (anonId) await mergeAnonCart(anonId, customerId)
  ;(await cookies()).delete(CART_COOKIE)
}
