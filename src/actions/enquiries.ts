'use server'
// The contact page's form.
import { clientIp } from '@/lib/client-ip'
import { submitEnquiry } from '@/lib/data/enquiries'

export type EnquiryState = { sent?: boolean; error?: string }

const FIELD_ERRORS: Record<string, string> = {
  name: 'Please tell us your name.',
  phone: 'Please give a phone number we can call or WhatsApp (with the country code if not Indian).',
  email: 'That email address doesn’t look right.',
  message: 'Please write a short message.',
}

export async function submitEnquiryAction(_prev: EnquiryState, form: FormData): Promise<EnquiryState> {
  const text = (k: string) => {
    const v = form.get(k)
    return typeof v === 'string' ? v : ''
  }
  const r = await submitEnquiry(
    { name: text('name'), phone: text('phone'), email: text('email'), message: text('message'), website: text('website') || undefined },
    await clientIp(),
  )
  if (r.ok) return { sent: true }
  if (r.code === 'RATE_LIMITED') return { error: 'You have sent several messages already. Please call or WhatsApp us instead.' }
  return { error: FIELD_ERRORS[r.field ?? ''] ?? 'Please check the details.' }
}
