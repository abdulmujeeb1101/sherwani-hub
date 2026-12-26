// Phone sign-in with a one-time code (no passwords for customers).
import { createHash, randomInt, timingSafeEqual } from 'node:crypto'
import type { Customer, OtpPurpose } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { hit } from '@/lib/auth/rate-limit'
import { enqueueMessage } from '@/lib/integrations/messaging/outbox'
import { normalizePhone } from '@/lib/phone'
import { getSettings } from '@/lib/settings'

const CODE_TTL_MS = 10 * 60_000
const MAX_ATTEMPTS = 5
const PER_PHONE = 3 // codes per 10 minutes
const PER_PHONE_DAY = 10 // codes per 24 hours, for any purpose
const PER_IP = 10 // codes per hour
// Every code is a paid SMS. A ceiling for the whole shop limits the bill if someone sends codes to
// many numbers from many addresses ("SMS pumping"); real customers need a few dozen an hour at most.
const SHOP_PER_HOUR = 300

function hashCode(phone: string, purpose: OtpPurpose, code: string): string {
  const pepper = process.env.OTP_PEPPER
  if (!pepper) throw new Error('OTP_PEPPER is not set. Run `npm run setup`.')
  return createHash('sha256').update(`${phone}|${purpose}|${code}|${pepper}`).digest('hex')
}

export async function sendOtp(
  rawPhone: string,
  purpose: OtpPurpose,
  ip: string,
): Promise<{ ok: true } | { ok: false; reason: 'INVALID_PHONE' | 'RATE_LIMITED' }> {
  const phone = normalizePhone(rawPhone)
  if (!phone) return { ok: false, reason: 'INVALID_PHONE' }

  const [recent, today] = await Promise.all([
    db.otpCode.count({ where: { phone, purpose, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } }),
    db.otpCode.count({ where: { phone, createdAt: { gt: new Date(Date.now() - 24 * 3600_000) } } }),
  ])
  if (recent >= PER_PHONE || today >= PER_PHONE_DAY) return { ok: false, reason: 'RATE_LIMITED' }
  if (!(await hit(`otp:ip:${ip}`, PER_IP, 3600))) return { ok: false, reason: 'RATE_LIMITED' }
  if (!(await hit('otp:all', SHOP_PER_HOUR, 3600))) {
    console.error(`Sign-in codes stopped: more than ${SHOP_PER_HOUR} were asked for this hour. Check for abuse.`)
    return { ok: false, reason: 'RATE_LIMITED' }
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  await db.$transaction([
    // Only the newest code works.
    db.otpCode.updateMany({ where: { phone, purpose, consumedAt: null }, data: { consumedAt: new Date() } }),
    db.otpCode.create({
      data: { phone, purpose, codeHash: hashCode(phone, purpose, code), expiresAt: new Date(Date.now() + CODE_TTL_MS) },
    }),
  ])
  const { shop } = await getSettings()
  await enqueueMessage({ channel: 'SMS', to: phone, template: 'OTP', vars: { code, shop: shop.name }, immediate: true })
  return { ok: true }
}

export async function verifyOtp(
  rawPhone: string,
  code: string,
  purpose: OtpPurpose,
): Promise<{ ok: true; phone: string } | { ok: false; reason: 'INVALID' | 'EXPIRED' | 'TOO_MANY_ATTEMPTS' }> {
  const phone = normalizePhone(rawPhone)
  const typed = code.trim()
  if (!phone || !/^\d{6}$/.test(typed)) return { ok: false, reason: 'INVALID' }

  const row = await db.otpCode.findFirst({
    where: { phone, purpose, consumedAt: null },
    orderBy: { createdAt: 'desc' },
  })
  if (!row) return { ok: false, reason: 'INVALID' }
  if (row.expiresAt.getTime() <= Date.now()) return { ok: false, reason: 'EXPIRED' }

  // Count the try before comparing, atomically, so parallel guesses can't get extra tries.
  const counted = await db.otpCode.updateMany({
    where: { id: row.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  })
  if (counted.count === 0) return { ok: false, reason: 'TOO_MANY_ATTEMPTS' }

  const expected = Buffer.from(row.codeHash, 'hex')
  const given = Buffer.from(hashCode(phone, purpose, typed), 'hex')
  if (!timingSafeEqual(expected, given)) return { ok: false, reason: 'INVALID' }

  const used = await db.otpCode.updateMany({ where: { id: row.id, consumedAt: null }, data: { consumedAt: new Date() } })
  return used.count === 1 ? { ok: true, phone } : { ok: false, reason: 'INVALID' }
}

const REFERRAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const referralCode = () => Array.from({ length: 8 }, () => REFERRAL_ALPHABET[randomInt(0, REFERRAL_ALPHABET.length)]).join('')

/** The customer with this (verified) phone, created on first sign-in. */
export async function loginOrCreateCustomer(
  phone: string,
  opts: { marketingWhatsapp: boolean },
): Promise<Customer> {
  let customer = await db.customer.findUnique({ where: { phone } })
  for (let tries = 0; !customer && tries < 5; tries++) {
    try {
      customer = await db.customer.create({ data: { phone, referralCode: referralCode() } })
    } catch (e) {
      if ((e as { code?: string }).code !== 'P2002') throw e
      // Either the referral code was taken (try another) or the customer was just created.
      customer = await db.customer.findUnique({ where: { phone } })
    }
  }
  if (!customer) throw new Error('Could not create the customer account')

  if (opts.marketingWhatsapp && !customer.marketingWhatsapp) {
    const id = customer.id
    customer = await db.$transaction(async (tx) => {
      await tx.consentRecord.create({
        data: { customerId: id, kind: 'MARKETING_WHATSAPP', granted: true, source: 'login' },
      })
      return tx.customer.update({ where: { id }, data: { marketingWhatsapp: true } })
    })
  }
  return customer
}

/** Development only: the last code sent to a number, read from the outbox. */
export async function devLastOtp(rawPhone: string): Promise<string | null> {
  if (process.env.NODE_ENV === 'production' || (process.env.SMS_PROVIDER ?? 'test') !== 'test') return null
  const phone = normalizePhone(rawPhone)
  if (!phone) return null
  const n = await db.notification.findFirst({ where: { to: phone, template: 'OTP' }, orderBy: { createdAt: 'desc' } })
  return (n?.vars as { code?: string } | undefined)?.code ?? null
}
