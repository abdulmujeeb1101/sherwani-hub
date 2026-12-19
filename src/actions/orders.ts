'use server'
// Customers' order buttons: change an outfit before cutting, use other measurements, ask for an
// alteration, and track an order as a guest. Every action works only on the customer's own orders.
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { requireCustomer } from '@/lib/auth/session'
import { clientIp } from '@/lib/client-ip'
import { requestAlteration } from '@/lib/data/alterations'
import { changeItem, type MeasurementSource } from '@/lib/data/order-changes'
import { balancePaymentLink } from '@/lib/data/payments'
import { OrderActionError } from '@/lib/data/production'
import { requestTrackingCode, trackOrder, type OrderTimeline } from '@/lib/data/tracking'
import { db } from '@/lib/db'
import { formatINR } from '@/lib/money'
import { CUSTOMER_MESSAGES } from '@/lib/order-messages'

export type OrderFormState = { ok?: string; error?: string }

const Id = z.string().min(1).max(40)
const Version = z.number().int().min(1)

async function ownItem(itemId: string, customerId: string) {
  return db.orderItem.findFirst({ where: { id: itemId, order: { customerId } }, select: { id: true, order: { select: { number: true } } } })
}

function refusal(e: unknown): OrderFormState {
  if (e instanceof OrderActionError) return { error: CUSTOMER_MESSAGES[e.code] }
  throw e
}

function describe(r: { totalDelta: number; balance: number; credit: number }): string {
  if (r.credit > 0) return `Saved. The price went down; ${formatINR(r.credit)} is now store credit in your account.`
  if (r.totalDelta > 0) return `Saved. The total went up by ${formatINR(r.totalDelta)}; ${formatINR(r.balance)} is left to pay.`
  if (r.totalDelta < 0) return `Saved. The total went down by ${formatINR(-r.totalDelta)}.`
  return 'Saved. The price is the same.'
}

/** The studio's "Save changes" in edit mode. */
export async function changeMyDesign(itemId: string, version: number, design: unknown): Promise<OrderFormState> {
  const customer = await requireCustomer('/account')
  if (!Id.safeParse(itemId).success || !Version.safeParse(version).success) return { error: CUSTOMER_MESSAGES.BAD_INPUT }
  const own = await ownItem(itemId, customer.id)
  if (!own) return { error: CUSTOMER_MESSAGES.NOT_FOUND }
  try {
    const result = await changeItem(itemId, { design }, { kind: 'CUSTOMER', customerId: customer.id }, version)
    revalidatePath(`/account/orders/${own.order.number}`)
    return { ok: describe(result) }
  } catch (e) {
    return refusal(e)
  }
}

/** Use one of the customer's saved measurement profiles for an outfit. */
export async function applyMyMeasurements(itemId: string, version: number, _prev: OrderFormState, form: FormData): Promise<OrderFormState> {
  const customer = await requireCustomer('/account')
  const profileId = Id.safeParse(form.get('profileId'))
  if (!profileId.success) return { error: 'Choose whose measurements to use.' }
  const [own, profile] = await Promise.all([
    ownItem(itemId, customer.id),
    db.measurementProfile.findFirst({ where: { id: profileId.data, customerId: customer.id } }),
  ])
  if (!own || !profile) return { error: CUSTOMER_MESSAGES.NOT_FOUND }
  // A customer's own copy of shop-taken numbers still counts as confirmed only if the shop took them.
  const source: MeasurementSource = profile.source === 'SHOP_MEASURED' ? 'ENTERED' : profile.source
  try {
    const result = await changeItem(
      itemId,
      { measurements: { values: profile.values as Record<string, number>, source } },
      { kind: 'CUSTOMER', customerId: customer.id },
      version,
    )
    revalidatePath(`/account/orders/${own.order.number}`)
    return { ok: describe(result) }
  } catch (e) {
    return refusal(e)
  }
}

export async function requestMyAlteration(itemId: string, _prev: OrderFormState, form: FormData): Promise<OrderFormState> {
  const customer = await requireCustomer('/account')
  const description = z.string().trim().min(3).max(1000).safeParse(form.get('description'))
  if (!description.success) return { error: 'Tell us what needs changing (a few words is fine).' }
  const own = await ownItem(itemId, customer.id)
  if (!own) return { error: CUSTOMER_MESSAGES.NOT_FOUND }
  try {
    const job = await requestAlteration(itemId, { kind: 'CUSTOMER', customerId: customer.id }, description.data)
    revalidatePath(`/account/orders/${own.order.number}`)
    return {
      ok: job.free
        ? "Thank you. It's free, as it's within your alteration window. We'll message you when to bring it in."
        : "Thank you. It's past the free alteration window, so we'll send you the price first.",
    }
  } catch (e) {
    return refusal(e)
  }
}

// ─── Guest tracking ──────────────────────────────────────────────────────────

export type TrackState =
  | { step: 'ASK'; error?: string; number?: string; phone?: string }
  | { step: 'CODE'; number: string; phone: string; error?: string }
  | { step: 'DONE'; timeline: OrderTimeline }

const TrackForm = z.object({ number: z.string().trim().min(3).max(30), phone: z.string().trim().min(6).max(30) })

export async function trackStep(prev: TrackState, form: FormData): Promise<TrackState> {
  const parsed = TrackForm.safeParse({ number: form.get('number'), phone: form.get('phone') })
  if (!parsed.success) return { step: 'ASK', error: 'Enter your order number and the phone number you ordered with.' }
  const { number, phone } = parsed.data
  const code = String(form.get('code') ?? '').trim()

  if (prev.step === 'CODE' && code) {
    const timeline = await trackOrder(number, phone, code)
    if (timeline) return { step: 'DONE', timeline }
    return { step: 'CODE', number, phone, error: "That code didn't work. Check it, or ask for a new one." }
  }
  const sent = await requestTrackingCode(number, phone, await clientIp())
  if (!sent.ok) {
    return {
      step: 'ASK',
      number,
      phone,
      error: sent.reason === 'INVALID_PHONE' ? 'Enter a valid phone number, with the country code if not Indian.' : 'Too many tries. Please wait a while.',
    }
  }
  return { step: 'CODE', number, phone }
}

/** "Pay the balance" on the account order page: a payment for what is left, then its pay page. */
export async function payMyBalance(orderNumber: string): Promise<void> {
  const customer = await requireCustomer('/account')
  const order = await db.order.findFirst({ where: { number: orderNumber, customerId: customer.id }, select: { id: true } })
  if (!order) redirect('/account')
  const link = await balancePaymentLink(order.id)
  redirect(link ? `/pay/${link.paymentId}` : `/account/orders/${orderNumber}`)
}
