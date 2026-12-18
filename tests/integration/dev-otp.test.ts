import { randomInt } from 'node:crypto'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db'
import { sendOtp } from '@/lib/auth/otp'
import { GET } from '@/app/api/dev/last-otp/route'

const ask = (phone: string) => GET(new Request(`http://localhost/api/dev/last-otp?phone=${encodeURIComponent(phone)}`))

afterEach(() => {
  vi.unstubAllEnvs()
})

afterAll(async () => {
  await db.$disconnect()
})

describe('GET /api/dev/last-otp', () => {
  it('shows the last code sent to a number, in development with the SMS stand-in', async () => {
    const digits = `9${String(randomInt(0, 1e9)).padStart(9, '0')}`
    await sendOtp(digits, 'LOGIN', '10.9.9.9')
    const res = await ask(`+91 ${digits}`)
    expect(res.status).toBe(200)
    expect((await res.json()).code).toMatch(/^\d{6}$/)
  })

  it('does not exist with a real SMS provider', async () => {
    vi.stubEnv('SMS_PROVIDER', 'msg91')
    expect((await ask('+919876543210')).status).toBe(404)
  })

  it('does not exist in production', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    expect((await ask('+919876543210')).status).toBe(404)
  })
})
