// The contact form: stored as an Enquiry for staff (Admin → Enquiries). Rate limited per address;
// a hidden "website" field catches simple bots, which get a normal "thank you" and nothing stored.
import { z } from 'zod'
import { db } from '@/lib/db'
import { hit } from '@/lib/auth/rate-limit'
import { normalizePhone } from '@/lib/phone'

const Enquiry = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(6).max(30),
  email: z.union([z.email().max(200), z.literal('')]).optional(),
  message: z.string().trim().min(5).max(2000),
  website: z.string().max(200).optional(),
})

export type EnquiryInput = z.input<typeof Enquiry>

export async function submitEnquiry(input: EnquiryInput, ip: string): Promise<{ ok: true } | { ok: false; code: 'BAD_INPUT' | 'RATE_LIMITED'; field?: string }> {
  const parsed = Enquiry.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT', field: String(parsed.error.issues[0]?.path[0] ?? '') }
  const e = parsed.data
  const phone = normalizePhone(e.phone)
  if (!phone) return { ok: false, code: 'BAD_INPUT', field: 'phone' }
  if (!(await hit(`enquiry:ip:${ip}`, 5, 3600))) return { ok: false, code: 'RATE_LIMITED' }
  if (e.website) return { ok: true }
  await db.enquiry.create({ data: { name: e.name, phone, email: e.email || null, message: e.message } })
  return { ok: true }
}
