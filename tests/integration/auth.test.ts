import { createHash, randomBytes, randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { Secret, TOTP } from 'otpauth'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db'
import { loginOrCreateCustomer, sendOtp, verifyOtp } from '@/lib/auth/otp'
import { can } from '@/lib/auth/permissions'
import { hit } from '@/lib/auth/rate-limit'
import { createSessionRecord, findSession } from '@/lib/auth/session'
import { verifyStaffLogin } from '@/lib/auth/staff'

/** A fresh Indian mobile number (10 digits, starts with 9) per call. */
const mobile = () => `9${String(randomInt(0, 1e9)).padStart(9, '0')}`
const ip = () => `10.${randomInt(0, 255)}.${randomInt(0, 255)}.${randomInt(1, 254)}`

async function lastCode(phone: string): Promise<string> {
  const n = await db.notification.findFirstOrThrow({
    where: { to: phone, template: 'OTP' },
    orderBy: { createdAt: 'desc' },
  })
  return (n.vars as { code: string }).code
}
const otherThan = (code: string) => (code === '111111' ? '222222' : '111111')

afterEach(() => {
  vi.useRealTimers()
})

afterAll(async () => {
  await db.$disconnect()
})

describe('phone OTP login', () => {
  it('finds the same customer however the number is typed', async () => {
    const digits = mobile()
    expect(await sendOtp(`${digits.slice(0, 5)} ${digits.slice(5)}`, 'LOGIN', ip())).toEqual({ ok: true })
    const first = await verifyOtp(`0${digits}`, await lastCode(`+91${digits}`), 'LOGIN')
    expect(first).toEqual({ ok: true, phone: `+91${digits}` })
    const a = await loginOrCreateCustomer(`+91${digits}`, { marketingWhatsapp: false })

    await sendOtp(`+91 ${digits}`, 'LOGIN', ip())
    const second = await verifyOtp(digits, await lastCode(`+91${digits}`), 'LOGIN')
    expect(second).toEqual({ ok: true, phone: `+91${digits}` })
    const b = await loginOrCreateCustomer(`+91${digits}`, { marketingWhatsapp: false })

    expect(b.id).toBe(a.id)
    expect(a.referralCode).toMatch(/^[A-Z0-9]{8}$/)
  })

  it('locks a code after five wrong tries', async () => {
    const phone = `+91${mobile()}`
    await sendOtp(phone, 'LOGIN', ip())
    const code = await lastCode(phone)
    for (let i = 0; i < 5; i++) {
      expect(await verifyOtp(phone, otherThan(code), 'LOGIN')).toEqual({ ok: false, reason: 'INVALID' })
    }
    expect(await verifyOtp(phone, code, 'LOGIN')).toEqual({ ok: false, reason: 'TOO_MANY_ATTEMPTS' })
  })

  it('refuses a code after 10 minutes', async () => {
    const phone = `+91${mobile()}`
    await sendOtp(phone, 'LOGIN', ip())
    const code = await lastCode(phone)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 11 * 60_000)
    expect(await verifyOtp(phone, code, 'LOGIN')).toEqual({ ok: false, reason: 'EXPIRED' })
  })

  it('refuses a 4th code for the same number within 10 minutes', async () => {
    const phone = `+91${mobile()}`
    for (let i = 0; i < 3; i++) expect(await sendOtp(phone, 'LOGIN', ip())).toEqual({ ok: true })
    expect(await sendOtp(phone, 'LOGIN', ip())).toEqual({ ok: false, reason: 'RATE_LIMITED' })
  })

  it('refuses more than 10 codes an hour from one address', async () => {
    const from = ip()
    for (let i = 0; i < 10; i++) expect(await sendOtp(`+91${mobile()}`, 'LOGIN', from)).toEqual({ ok: true })
    expect(await sendOtp(`+91${mobile()}`, 'LOGIN', from)).toEqual({ ok: false, reason: 'RATE_LIMITED' })
  })

  it('refuses more than 10 codes a day for the same number, whatever they were for', async () => {
    const phone = `+91${mobile()}`
    // Ten codes earlier today (sign-in and order tracking), none in the last 10 minutes.
    await db.otpCode.createMany({
      data: Array.from({ length: 10 }, (_, i) => ({
        phone,
        purpose: i % 2 ? ('TRACK' as const) : ('LOGIN' as const),
        codeHash: `old-${i}`,
        expiresAt: new Date(Date.now() - 50 * 60_000),
        createdAt: new Date(Date.now() - (60 + i * 30) * 60_000),
      })),
    })
    expect(await sendOtp(phone, 'LOGIN', ip())).toEqual({ ok: false, reason: 'RATE_LIMITED' })
  })

  it('stops sending codes to anyone once the shop-wide hourly total is reached', async () => {
    const now = Date.now()
    const windowStart = new Date(Math.floor(now / 3600_000) * 3600_000)
    vi.useFakeTimers({ now: windowStart.getTime() + 30 * 60_000, toFake: ['Date'] })
    await db.rateLimit.upsert({
      where: { key_windowStart: { key: 'otp:all', windowStart } },
      create: { key: 'otp:all', windowStart, count: 300 },
      update: { count: 300 },
    })
    try {
      expect(await sendOtp(`+91${mobile()}`, 'LOGIN', ip())).toEqual({ ok: false, reason: 'RATE_LIMITED' })
    } finally {
      await db.rateLimit.deleteMany({ where: { key: 'otp:all' } })
    }
  })

  it('only the newest code works', async () => {
    const phone = `+91${mobile()}`
    await sendOtp(phone, 'LOGIN', ip())
    const old = await lastCode(phone)
    await sendOtp(phone, 'LOGIN', ip())
    const fresh = await lastCode(phone)
    if (old !== fresh) expect(await verifyOtp(phone, old, 'LOGIN')).toEqual({ ok: false, reason: 'INVALID' })
    expect(await verifyOtp(phone, fresh, 'LOGIN')).toEqual({ ok: true, phone })
  })

  it('rejects something that is not a phone number', async () => {
    expect(await sendOtp('12345', 'LOGIN', ip())).toEqual({ ok: false, reason: 'INVALID_PHONE' })
  })

  it('records WhatsApp consent when the customer ticks the box', async () => {
    const c = await loginOrCreateCustomer(`+91${mobile()}`, { marketingWhatsapp: true })
    expect(c.marketingWhatsapp).toBe(true)
    const consent = await db.consentRecord.findFirst({ where: { customerId: c.id } })
    expect(consent).toMatchObject({ kind: 'MARKETING_WHATSAPP', granted: true })
  })
})

describe('sessions', () => {
  it('stores only a hash of the token, and finds the session by the token', async () => {
    const customer = await loginOrCreateCustomer(`+91${mobile()}`, { marketingWhatsapp: false })
    const { token } = await createSessionRecord('CUSTOMER', customer.id)

    const row = await db.session.findFirstOrThrow({ where: { customerId: customer.id } })
    expect(row.tokenHash).not.toBe(token)
    expect(row.tokenHash).toBe(createHash('sha256').update(token).digest('hex'))

    expect((await findSession('CUSTOMER', token))?.customer?.id).toBe(customer.id)
    expect(await findSession('STAFF', token)).toBeNull()
    expect(await findSession('CUSTOMER', 'not-a-real-token')).toBeNull()
  })

  it('ignores an expired session', async () => {
    const customer = await loginOrCreateCustomer(`+91${mobile()}`, { marketingWhatsapp: false })
    const { token } = await createSessionRecord('CUSTOMER', customer.id)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 31 * 24 * 60 * 60_000)
    expect(await findSession('CUSTOMER', token)).toBeNull()
  })
})

describe('staff login', () => {
  async function staff(opts: { totp?: boolean; active?: boolean } = {}) {
    const secret = opts.totp ? new Secret({ size: 20 }).base32 : null
    const user = await db.staffUser.create({
      data: {
        name: 'Test Staff',
        email: `staff-${randomBytes(4).toString('hex')}@test.local`,
        passwordHash: await bcrypt.hash('correct horse', 4),
        role: 'SALES',
        totpSecret: secret,
        active: opts.active ?? true,
      },
    })
    return { user, secret }
  }

  it('accepts the right password and refuses a wrong one', async () => {
    const { user } = await staff()
    expect(await verifyStaffLogin(user.email, 'wrong', undefined)).toEqual({ ok: false, reason: 'INVALID' })
    expect(await verifyStaffLogin(user.email.toUpperCase(), 'correct horse', undefined)).toMatchObject({
      ok: true, staff: { id: user.id },
    })
  })

  it('asks for the 2-step code when the account has one', async () => {
    const { user, secret } = await staff({ totp: true })
    expect(await verifyStaffLogin(user.email, 'correct horse', undefined)).toEqual({ ok: false, reason: 'TOTP_REQUIRED' })
    expect(await verifyStaffLogin(user.email, 'correct horse', '000000')).toEqual({ ok: false, reason: 'INVALID' })
    const code = new TOTP({ secret: secret! }).generate()
    expect(await verifyStaffLogin(user.email, 'correct horse', code)).toMatchObject({ ok: true })
  })

  it('refuses a switched-off account', async () => {
    const { user } = await staff({ active: false })
    expect(await verifyStaffLogin(user.email, 'correct horse', undefined)).toEqual({ ok: false, reason: 'INVALID' })
  })

  it('stops guessing after 5 tries in 15 minutes', async () => {
    const { user } = await staff()
    for (let i = 0; i < 5; i++) await verifyStaffLogin(user.email, 'wrong', undefined)
    expect(await verifyStaffLogin(user.email, 'correct horse', undefined)).toEqual({ ok: false, reason: 'RATE_LIMITED' })
  })
})

describe('permissions', () => {
  it.each([
    ['TAILOR', 'customers.read', false],
    ['TAILOR', 'production.write', true],
    ['TAILOR', 'orders.read', false],
    ['SALES', 'orders.write', true],
    ['SALES', 'orders.refund', false],
    ['SALES', 'settings.write', false],
    ['OWNER', 'settings.write', true],
    ['OWNER', 'orders.override', true],
  ] as const)('%s may %s: %s', (role, perm, allowed) => {
    expect(can(role, perm)).toBe(allowed)
  })
})

describe('rate limit', () => {
  it('allows up to the limit in a window, per key', async () => {
    const key = `test:${randomBytes(6).toString('hex')}`
    expect(await hit(key, 2, 60)).toBe(true)
    expect(await hit(key, 2, 60)).toBe(true)
    expect(await hit(key, 2, 60)).toBe(false)
    expect(await hit(`${key}-other`, 2, 60)).toBe(true)
  })
})
