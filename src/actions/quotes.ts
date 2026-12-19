'use server'
// The customer's quote buttons: ask for a quote from photos, accept (into the cart) or decline.
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getCustomer } from '@/lib/auth/session'
import { acceptQuote, declineQuote, requestQuote, type QuoteErrorCode, type QuoteRequest } from '@/lib/data/quotes'

export type QuoteState = { error?: string }

const MESSAGES: Partial<Record<QuoteErrorCode, string>> = {
  BAD_INPUT: 'Please describe what you would like (at least a few words), and check the budget.',
  FILE_NOT_ALLOWED: 'One of the photos could not be used. Please upload it again.',
  TOO_MANY: 'You already have 5 requests waiting for an answer. We will reply soon.',
  NOT_FOUND: 'We could not find that quote.',
  NOT_QUOTED: 'This quote is not open to accept.',
  EXPIRED: 'This quote has expired. Please ask us for a new one.',
  CART_FULL: 'Your cart is full. Please remove something first.',
  QUOTE_NOT_AVAILABLE: 'This quote can no longer be ordered.',
}

const explain = (code: QuoteErrorCode) => MESSAGES[code] ?? 'Something went wrong. Please try again.'

const text = (form: FormData, key: string) => {
  const v = form.get(key)
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined
}
const paise = (form: FormData, key: string) => {
  const v = text(form, key)
  return v === undefined ? undefined : Math.round(Number(v) * 100)
}

export async function requestQuoteAction(_prev: QuoteState, form: FormData): Promise<QuoteState> {
  const customer = await getCustomer()
  if (!customer) return { error: 'Please sign in first.' }
  const r = await requestQuote(customer.id, {
    description: text(form, 'description') ?? '',
    fileIds: form.getAll('fileId').filter((v): v is string => typeof v === 'string'),
    garmentType: text(form, 'garmentType') as QuoteRequest['garmentType'],
    budgetMin: paise(form, 'budgetMin'),
    budgetMax: paise(form, 'budgetMax'),
    eventDate: text(form, 'eventDate'),
  })
  if (!r.ok) return { error: explain(r.code) }
  redirect(`/quotes/${r.quoteId}`)
}

export async function acceptQuoteAction(id: string): Promise<QuoteState> {
  const customer = await getCustomer()
  if (!customer) return { error: 'Please sign in first.' }
  const r = await acceptQuote(id, customer.id)
  if (!r.ok) {
    revalidatePath(`/quotes/${id}`)
    return { error: explain(r.code) }
  }
  redirect('/cart')
}

export async function declineQuoteAction(id: string): Promise<QuoteState> {
  const customer = await getCustomer()
  if (!customer) return { error: 'Please sign in first.' }
  const r = await declineQuote(id, customer.id)
  if (!r.ok) return { error: explain(r.code) }
  revalidatePath(`/quotes/${id}`)
  return {}
}
