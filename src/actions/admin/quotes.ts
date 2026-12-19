'use server'
// Staff answer quote requests: a price, making days and a note, or close a request they can't make.
import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/actions/admin/orders'
import { requireStaff } from '@/lib/auth/session'
import { answerQuote, closeQuote, type QuoteErrorCode } from '@/lib/data/quotes'
import { formatINR } from '@/lib/money'

const MESSAGES: Partial<Record<QuoteErrorCode, string>> = {
  NOT_ALLOWED: "Your role can't price quotes.",
  BAD_INPUT: 'Enter a price (₹1 or more) and the making days (1 to 365).',
  NOT_FOUND: 'That request no longer exists or is already closed.',
  NOT_QUOTED: 'This quote was already accepted or closed.',
}

export async function answerQuoteAction(id: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const price = Math.round(Number(form.get('rupees')) * 100)
  const r = await answerQuote(id, { price, makingDays: Number(form.get('makingDays')), staffNote: String(form.get('staffNote') ?? '') }, staff)
  if (!r.ok) return { error: MESSAGES[r.code] ?? 'Please check the details.' }
  revalidatePath('/admin/quotes')
  return { ok: `Sent: ${formatINR(price)}. The customer has been told.` }
}

export async function closeQuoteAction(id: string): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const r = await closeQuote(id, staff)
  if (!r.ok) return { error: MESSAGES[r.code] ?? 'Please check the details.' }
  revalidatePath('/admin/quotes')
  return { ok: 'Closed.' }
}
