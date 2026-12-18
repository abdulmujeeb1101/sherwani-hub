'use server'
// The account pages' buttons. Every action works only on the signed-in customer's own rows.
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { destroySession, getCustomer, requireCustomer } from '@/lib/auth/session'
import {
  deleteAddress,
  deleteMeasurementProfile,
  deleteMyAccount,
  deleteSavedDesign,
  saveAddress,
  saveMeasurementProfile,
  setConsent,
  toggleWishlist,
} from '@/lib/data/account'

export type FormResult = { ok: true } | { ok: false; errors: Record<string, string> }

const Id = z.string().min(1).max(40)

export async function saveMeasurements(input: unknown): Promise<FormResult> {
  const customer = await requireCustomer('/account/measurements')
  const result = await saveMeasurementProfile(customer.id, input)
  if (!result.ok) return result
  revalidatePath('/account/measurements')
  return { ok: true }
}

export async function removeMeasurements(id: unknown): Promise<void> {
  const customer = await requireCustomer('/account/measurements')
  const parsed = Id.safeParse(id)
  if (parsed.success) await deleteMeasurementProfile(customer.id, parsed.data)
  revalidatePath('/account/measurements')
}

export async function saveAddressForm(input: unknown): Promise<FormResult> {
  const customer = await requireCustomer('/account/addresses')
  const result = await saveAddress(customer.id, input)
  if (!result.ok) return result
  revalidatePath('/account/addresses')
  return { ok: true }
}

export async function removeAddress(id: unknown): Promise<void> {
  const customer = await requireCustomer('/account/addresses')
  const parsed = Id.safeParse(id)
  if (parsed.success) await deleteAddress(customer.id, parsed.data)
  revalidatePath('/account/addresses')
}

export async function removeSavedDesign(id: unknown): Promise<void> {
  const customer = await requireCustomer('/account/designs')
  const parsed = Id.safeParse(id)
  if (parsed.success) await deleteSavedDesign(customer.id, parsed.data)
  revalidatePath('/account/designs')
}

/** The heart on styles. Signed-out visitors are sent to sign in by the button. */
export async function toggleWishlistStyle(styleId: unknown): Promise<{ ok: true; saved: boolean } | { ok: false; signIn: true }> {
  const customer = await getCustomer()
  if (!customer) return { ok: false, signIn: true }
  const parsed = Id.safeParse(styleId)
  if (!parsed.success) return { ok: true, saved: false }
  const saved = await toggleWishlist(customer.id, parsed.data)
  revalidatePath('/account/wishlist')
  return { ok: true, saved }
}

const MarketingKind = z.enum(['MARKETING_WHATSAPP', 'MARKETING_EMAIL'])

export async function setMarketingConsent(kind: unknown, granted: unknown): Promise<void> {
  const customer = await requireCustomer('/account/privacy')
  const parsed = MarketingKind.safeParse(kind)
  if (!parsed.success) return
  await setConsent(customer.id, parsed.data, granted === true, 'account')
  revalidatePath('/account/privacy')
}

/** "Delete my account": the customer types DELETE to confirm. Signs them out on success. */
export async function deleteAccount(confirmation: unknown): Promise<{ ok: false; error: string }> {
  const customer = await requireCustomer('/account/privacy')
  if (typeof confirmation !== 'string' || confirmation.trim().toUpperCase() !== 'DELETE') {
    return { ok: false, error: 'Type DELETE to confirm.' }
  }
  const result = await deleteMyAccount(customer.id)
  if (!result.ok) {
    return {
      ok: false,
      error: 'You have an order that is still being made or delivered. You can delete your account once it is with you, or call us.',
    }
  }
  await destroySession('CUSTOMER')
  redirect('/?account=deleted')
}
