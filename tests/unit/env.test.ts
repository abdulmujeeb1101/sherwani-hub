import { describe, expect, it } from 'vitest'
import { assertEnv } from '@/lib/env'

const secret = 'a'.repeat(64)
const base = {
  APP_URL: 'https://sherwanihub.example',
  DATABASE_URL: 'postgresql://user:pw@localhost:5432/sherwani',
  SESSION_SECRET: secret,
  OTP_PEPPER: secret,
  CRON_SECRET: secret,
  PAYMENTS_PROVIDER: 'razorpay',
  RAZORPAY_KEY_ID: 'rzp_live_x',
  RAZORPAY_KEY_SECRET: 'secret',
  RAZORPAY_WEBHOOK_SECRET: 'whsec',
  SMS_PROVIDER: 'msg91',
  MSG91_AUTH_KEY: 'k',
  MSG91_TEMPLATE_ID: 't',
  WHATSAPP_PROVIDER: 'test',
  EMAIL_PROVIDER: 'test',
} as const

const prod = (over: Record<string, string | undefined> = {}) => ({ ...base, NODE_ENV: 'production', ...over }) as NodeJS.ProcessEnv

describe('assertEnv', () => {
  it('accepts a complete production setup', () => {
    expect(assertEnv(prod()).PAYMENTS_PROVIDER).toBe('razorpay')
  })

  it('takes the number of proxies in front of the site as a small whole number', () => {
    expect(assertEnv(prod({ TRUSTED_PROXY_HOPS: '2' })).TRUSTED_PROXY_HOPS).toBe('2')
    expect(() => assertEnv(prod({ TRUSTED_PROXY_HOPS: 'nginx' }))).toThrow(/TRUSTED_PROXY_HOPS/)
    expect(() => assertEnv(prod({ TRUSTED_PROXY_HOPS: '0' }))).toThrow(/TRUSTED_PROXY_HOPS/)
  })

  it('checks the list of registered SMS templates', () => {
    expect(assertEnv(prod({ MSG91_TEMPLATES: 'TRIAL_READY=abc,ORDER_READY=def' })).MSG91_TEMPLATES).toBe('TRIAL_READY=abc,ORDER_READY=def')
    expect(() => assertEnv(prod({ MSG91_TEMPLATES: 'ORDER_SHIPPED=abc' }))).toThrow(/MSG91_TEMPLATES/)
  })

  it('refuses test payments or test SMS in production', () => {
    expect(() => assertEnv(prod({ PAYMENTS_PROVIDER: 'test' }))).toThrow(/PAYMENTS_PROVIDER/)
    expect(() => assertEnv(prod({ SMS_PROVIDER: 'test' }))).toThrow(/SMS_PROVIDER/)
  })

  it('refuses short secrets, a missing provider key, and a plain-http address in production', () => {
    expect(() => assertEnv(prod({ SESSION_SECRET: 'short' }))).toThrow(/SESSION_SECRET/)
    expect(() => assertEnv(prod({ RAZORPAY_KEY_SECRET: '' }))).toThrow(/RAZORPAY_KEY_SECRET/)
    expect(() => assertEnv(prod({ APP_URL: 'http://sherwanihub.example' }))).toThrow(/APP_URL/)
  })

  it('allows the stand-ins in development, and in a local production trial when asked', () => {
    const dev = { ...base, NODE_ENV: 'development', PAYMENTS_PROVIDER: 'test', SMS_PROVIDER: 'test', APP_URL: 'http://localhost:3000' }
    expect(assertEnv(dev as NodeJS.ProcessEnv).PAYMENTS_PROVIDER).toBe('test')
    expect(assertEnv(prod({ PAYMENTS_PROVIDER: 'test', SMS_PROVIDER: 'test', APP_URL: 'http://localhost:3000', ALLOW_TEST_PROVIDERS: 'true' })).SMS_PROVIDER).toBe('test')
  })

  it('always needs the database and the secrets', () => {
    expect(() => assertEnv({ ...base, NODE_ENV: 'development', DATABASE_URL: '' } as NodeJS.ProcessEnv)).toThrow(/DATABASE_URL/)
    expect(() => assertEnv({ ...base, NODE_ENV: 'development', OTP_PEPPER: undefined } as NodeJS.ProcessEnv)).toThrow(/OTP_PEPPER/)
  })
})

describe('assertEnv with an empty line', () => {
  it('treats KEY= as not set, so the stand-in default applies', () => {
    expect(assertEnv({ ...base, NODE_ENV: 'development', WHATSAPP_PROVIDER: '' } as NodeJS.ProcessEnv).WHATSAPP_PROVIDER).toBe('test')
  })
  it('accepts the real .env.example names for every provider', () => {
    expect(() => assertEnv({ ...base, NODE_ENV: 'development', SHIPPING_PROVIDER: 'manual', LLM_PROVIDER: 'rules', STORAGE_PROVIDER: 'local' } as NodeJS.ProcessEnv)).not.toThrow()
    expect(() => assertEnv({ ...base, NODE_ENV: 'development', LLM_PROVIDER: 'anthropic' } as NodeJS.ProcessEnv)).toThrow(/LLM_API_KEY/)
  })
})
