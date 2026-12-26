// Checks the environment at startup (src/instrumentation.ts), so a missing or unsafe setting stops
// the server with a clear message instead of failing later in front of a customer.
// In production the stand-in payment and SMS providers are refused (no real money, no real OTPs),
// secrets must be long, and the site must be on https. ALLOW_TEST_PROVIDERS=true lifts those
// three rules for trying a production build on this laptop only; never set it on the real server.
import { z } from 'zod'
import { parseSmsTemplateIds } from '@/lib/integrations/messaging/sms-msg91'

const filled = z.string().trim().min(1, 'is empty')
const optional = z.string().optional()

const Schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  APP_URL: z.url(),
  DATABASE_URL: filled,
  SESSION_SECRET: filled,
  OTP_PEPPER: filled,
  CRON_SECRET: filled,
  PAYMENTS_PROVIDER: z.enum(['test', 'razorpay']).default('test'),
  RAZORPAY_KEY_ID: optional,
  RAZORPAY_KEY_SECRET: optional,
  RAZORPAY_WEBHOOK_SECRET: optional,
  WHATSAPP_PROVIDER: z.enum(['test', 'meta']).default('test'),
  WHATSAPP_TOKEN: optional,
  WHATSAPP_PHONE_NUMBER_ID: optional,
  SMS_PROVIDER: z.enum(['test', 'msg91']).default('test'),
  MSG91_AUTH_KEY: optional,
  MSG91_TEMPLATE_ID: optional,
  MSG91_TEMPLATES: optional,
  EMAIL_PROVIDER: z.enum(['test', 'smtp']).default('test'),
  SMTP_URL: optional,
  SHIPPING_PROVIDER: z.enum(['manual', 'shiprocket']).default('manual'),
  LLM_PROVIDER: z.enum(['rules', 'anthropic', 'openai_compatible']).default('rules'),
  LLM_API_KEY: optional,
  LLM_MODEL: optional,
  LLM_BASE_URL: optional,
  STORAGE_PROVIDER: z.enum(['local']).default('local'),
  STORAGE_DIR: optional,
  ALLOW_TEST_PROVIDERS: optional,
  TRUSTED_PROXY_HOPS: z.string().regex(/^[1-9]$/, 'must be a whole number from 1 to 9').optional(),
  NEXT_PUBLIC_GA_ID: optional,
  NEXT_PUBLIC_META_PIXEL_ID: optional,
  NEXT_PUBLIC_CLARITY_ID: optional,
})

export type Env = z.infer<typeof Schema>

/** Keys each provider needs when it's switched on. */
const NEEDS: { when: (e: Env) => boolean; keys: (keyof Env)[] }[] = [
  { when: (e) => e.PAYMENTS_PROVIDER === 'razorpay', keys: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'] },
  { when: (e) => e.WHATSAPP_PROVIDER === 'meta', keys: ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'] },
  { when: (e) => e.SMS_PROVIDER === 'msg91', keys: ['MSG91_AUTH_KEY', 'MSG91_TEMPLATE_ID'] },
  { when: (e) => e.EMAIL_PROVIDER === 'smtp', keys: ['SMTP_URL'] },
  { when: (e) => e.LLM_PROVIDER !== 'rules', keys: ['LLM_API_KEY', 'LLM_MODEL'] },
  { when: (e) => e.LLM_PROVIDER === 'openai_compatible', keys: ['LLM_BASE_URL'] },
]

const SECRETS = ['SESSION_SECRET', 'OTP_PEPPER', 'CRON_SECRET'] as const

export function assertEnv(env: NodeJS.ProcessEnv = process.env): Env {
  // An empty line in .env (KEY=) means "not set", so the defaults apply.
  const given = Object.fromEntries(Object.entries(env).filter(([, v]) => v !== undefined && v.trim() !== ''))
  const parsed = Schema.safeParse(given)
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`)
    throw new Error(`The .env file has problems:\n- ${problems.join('\n- ')}`)
  }
  const e = parsed.data
  const problems: string[] = []
  for (const need of NEEDS) {
    if (!need.when(e)) continue
    for (const key of need.keys) if (!e[key]?.trim()) problems.push(`${key} is needed for the provider you switched on`)
  }
  try {
    parseSmsTemplateIds(e.MSG91_TEMPLATES)
  } catch (error) {
    problems.push(`MSG91_TEMPLATES: ${(error as Error).message}`)
  }
  if (e.NODE_ENV === 'production' && e.ALLOW_TEST_PROVIDERS !== 'true') {
    if (e.PAYMENTS_PROVIDER === 'test') problems.push('PAYMENTS_PROVIDER is "test": customers could order without paying')
    if (e.SMS_PROVIDER === 'test') problems.push('SMS_PROVIDER is "test": customers would never get their sign-in codes')
    if (!e.APP_URL.startsWith('https://')) problems.push('APP_URL must start with https:// on the live site')
    for (const key of SECRETS) if (e[key].length < 32) problems.push(`${key} must be at least 32 characters (run \`npm run setup\` to generate one)`)
  }
  if (problems.length) throw new Error(`The .env file is not ready:\n- ${problems.join('\n- ')}`)
  return e
}
