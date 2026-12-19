'use server'
// The owner saves one settings section at a time.
import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/actions/admin/orders'
import { requireStaff } from '@/lib/auth/session'
import { saveSettingsSection, SETTINGS_KEYS } from '@/lib/data/admin-settings'
import { settingsFromForm } from '@/lib/settings-form'
import type { SettingsKey } from '@/lib/settings-schema'

export async function saveSettingsAction(key: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER')
  if (!SETTINGS_KEYS.includes(key as SettingsKey)) return { error: 'Unknown section.' }
  const entries = [...form.entries()].filter((e): e is [string, string] => typeof e[1] === 'string')
  const r = await saveSettingsSection(staff, key as SettingsKey, settingsFromForm(entries))
  if (!r.ok) return { error: r.code === 'INVALID' ? `Not saved. ${r.errors.join('; ')}` : 'Only the owner can change settings.' }
  revalidatePath('/', 'layout')
  return { ok: 'Saved.' }
}
