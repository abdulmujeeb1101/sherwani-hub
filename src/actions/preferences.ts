'use server'
// Visitor preferences kept in cookies (no account needed).
import { cookies } from 'next/headers'
import { z } from 'zod'
import { DISPLAY_CURRENCIES } from '@/lib/money'

const Currency = z.enum(['INR', ...DISPLAY_CURRENCIES] as [string, ...string[]])

/** Shows prices with a rough amount in another currency. Customers are always charged in ₹. */
export async function setCurrency(currency: string): Promise<void> {
  const value = Currency.parse(currency)
  const jar = await cookies()
  jar.set('currency', value, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
}
