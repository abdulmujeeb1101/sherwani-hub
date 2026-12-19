// Owner-only settings changes, with readable errors for the form.
import { ZodError } from 'zod'
import type { StaffUser } from '@/generated/prisma/client'
import { updateSettings } from '@/lib/settings'
import { SettingsSchema, type SettingsKey } from '@/lib/settings-schema'

export const SETTINGS_KEYS = Object.keys(SettingsSchema.shape) as SettingsKey[]

export async function saveSettingsSection(
  staff: StaffUser,
  key: SettingsKey,
  value: unknown,
): Promise<{ ok: true } | { ok: false; code: 'FORBIDDEN' | 'UNKNOWN_KEY' } | { ok: false; code: 'INVALID'; errors: string[] }> {
  if (staff.role !== 'OWNER') return { ok: false, code: 'FORBIDDEN' }
  if (!SETTINGS_KEYS.includes(key)) return { ok: false, code: 'UNKNOWN_KEY' }
  try {
    await updateSettings(key, value, staff.id)
    return { ok: true }
  } catch (e) {
    if (e instanceof ZodError) {
      return { ok: false, code: 'INVALID', errors: e.issues.slice(0, 5).map((i) => `${i.path.join(' › ') || key}: ${i.message}`) }
    }
    throw e
  }
}

/** Which outside services are switched on (read from .env; secrets are never shown). */
export function integrationStatus(env: NodeJS.ProcessEnv = process.env) {
  const on = (v: string | undefined) => Boolean(v && v.trim())
  return [
    { name: 'Online payments', value: env.PAYMENTS_PROVIDER === 'razorpay' ? 'Razorpay' : 'Test stand-in (no real money)', live: env.PAYMENTS_PROVIDER === 'razorpay' && on(env.RAZORPAY_KEY_ID) },
    { name: 'WhatsApp', value: env.WHATSAPP_PROVIDER === 'meta' ? 'Meta WhatsApp Cloud' : 'Test stand-in (shown in Messages only)', live: env.WHATSAPP_PROVIDER === 'meta' },
    { name: 'SMS', value: env.SMS_PROVIDER === 'msg91' ? 'MSG91' : 'Test stand-in (shown in Messages only)', live: env.SMS_PROVIDER === 'msg91' },
    { name: 'Email', value: env.EMAIL_PROVIDER === 'smtp' ? 'SMTP' : 'Test stand-in (shown in Messages only)', live: env.EMAIL_PROVIDER === 'smtp' },
    { name: 'Site address', value: env.APP_URL || 'http://localhost:3000', live: on(env.APP_URL) && !env.APP_URL!.includes('localhost') },
  ]
}
