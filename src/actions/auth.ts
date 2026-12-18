'use server'
// Sign in and out, for customers (phone + code) and staff (email + password + 2-step code).
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { safeNextPath } from '@/lib/auth/next-path'
import { devLastOtp, loginOrCreateCustomer, sendOtp, verifyOtp } from '@/lib/auth/otp'
import { createSession, destroySession } from '@/lib/auth/session'
import { verifyStaffLogin } from '@/lib/auth/staff'
import { mergeCartAtLogin } from '@/lib/cart-session'
import { clientIp } from '@/lib/client-ip'
import { normalizePhone } from '@/lib/phone'

export type CustomerLoginState = {
  step: 'phone' | 'code'
  phone?: string
  marketing?: boolean
  error?: string
  /** Development with the SMS stand-in only: the code, shown on screen. */
  devCode?: string | null
}

const PhoneForm = z.object({ phone: z.string().trim().min(1).max(30), marketing: z.literal('on').optional() })

export async function sendLoginOtp(_prev: CustomerLoginState, form: FormData): Promise<CustomerLoginState> {
  const parsed = PhoneForm.safeParse({ phone: form.get('phone'), marketing: form.get('marketing') ?? undefined })
  if (!parsed.success) return { step: 'phone', error: 'Enter your mobile number.' }

  const result = await sendOtp(parsed.data.phone, 'LOGIN', await clientIp())
  if (!result.ok) {
    return {
      step: 'phone',
      error:
        result.reason === 'INVALID_PHONE'
          ? 'Enter a 10-digit Indian mobile number, or your full number starting with +.'
          : 'Too many codes asked for. Please wait 10 minutes and try again.',
    }
  }
  const phone = normalizePhone(parsed.data.phone)!
  return { step: 'code', phone, marketing: parsed.data.marketing === 'on', devCode: await devLastOtp(phone) }
}

const CodeForm = z.object({
  phone: z.string().trim().min(1).max(30),
  code: z.string().trim().regex(/^\d{6}$/),
  marketing: z.enum(['on', 'off']).optional(),
  next: z.string().max(500).optional(),
})

const CODE_ERRORS = {
  INVALID: "That code isn't right. Check the SMS and try again.",
  EXPIRED: 'That code has expired. Ask for a new one.',
  TOO_MANY_ATTEMPTS: 'Too many tries with that code. Ask for a new one.',
} as const

export async function verifyLoginOtp(prev: CustomerLoginState, form: FormData): Promise<CustomerLoginState> {
  const parsed = CodeForm.safeParse({
    phone: form.get('phone'),
    code: form.get('code'),
    marketing: form.get('marketing') ?? undefined,
    next: form.get('next') ?? undefined,
  })
  if (!parsed.success) return { ...prev, step: 'code', error: 'Enter the 6-digit code from the SMS.' }

  const result = await verifyOtp(parsed.data.phone, parsed.data.code, 'LOGIN')
  if (!result.ok) return { ...prev, step: 'code', error: CODE_ERRORS[result.reason] }

  const customer = await loginOrCreateCustomer(result.phone, { marketingWhatsapp: parsed.data.marketing === 'on' })
  await createSession('CUSTOMER', customer.id)
  try {
    await mergeCartAtLogin(customer.id)
  } catch (err) {
    // Signing in matters more. The cart cookie stays, so the next sign-in tries again.
    console.error('Could not merge the cart at sign-in', err)
  }
  redirect(safeNextPath(parsed.data.next, '/account'))
}

export async function logout(): Promise<void> {
  await destroySession('CUSTOMER')
  redirect('/')
}

export type StaffLoginState = { error?: string; needTotp?: boolean; email?: string }

const StaffForm = z.object({
  email: z.email().max(200),
  password: z.string().min(1).max(200),
  totp: z.string().trim().max(10).optional(),
  next: z.string().max(500).optional(),
})

export async function staffLogin(_prev: StaffLoginState, form: FormData): Promise<StaffLoginState> {
  const parsed = StaffForm.safeParse({
    email: form.get('email'),
    password: form.get('password'),
    totp: form.get('totp') || undefined,
    next: form.get('next') ?? undefined,
  })
  if (!parsed.success) return { error: 'Enter your email and password.' }
  const { email, password, totp, next } = parsed.data

  const result = await verifyStaffLogin(email, password, totp)
  if (!result.ok) {
    if (result.reason === 'TOTP_REQUIRED') {
      return { needTotp: true, email, error: 'Enter the 6-digit code from your authenticator app.' }
    }
    return {
      email,
      needTotp: Boolean(totp),
      error:
        result.reason === 'RATE_LIMITED'
          ? 'Too many tries. Please wait 15 minutes.'
          : 'Wrong email, password or code.',
    }
  }
  await createSession('STAFF', result.staff.id)
  redirect(safeNextPath(next, '/admin'))
}

export async function staffLogout(): Promise<void> {
  await destroySession('STAFF')
  redirect('/admin/login')
}
