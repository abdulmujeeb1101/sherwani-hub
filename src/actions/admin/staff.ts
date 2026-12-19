'use server'
// Staff accounts (owner) and each person's own password and 2-step codes.
import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/actions/admin/orders'
import { requireStaff } from '@/lib/auth/session'
import {
  changeOwnPassword,
  confirmTotp,
  createStaff,
  disableOwnTotp,
  resetStaffPassword,
  resetStaffTotp,
  setStaffActive,
  setStaffRole,
  type StaffErrorCode,
} from '@/lib/data/admin-staff'

const MESSAGES: Record<StaffErrorCode, string> = {
  FORBIDDEN: 'Only the owner can do this.',
  BAD_INPUT: 'Please check the details.',
  EMAIL_TAKEN: 'Someone already uses this email.',
  NOT_FOUND: 'That account no longer exists.',
  SELF: "You can't switch off your own account.",
  LAST_OWNER: 'The shop needs at least one active owner.',
  WRONG_CODE: "That code isn't right. Check the time on your phone and try the newest code.",
  WRONG_PASSWORD: 'Your current password is not right.',
}

const done = (ok: string): ActionState => {
  revalidatePath('/admin/staff')
  revalidatePath('/admin/account')
  return { ok }
}

export async function createStaffAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const owner = await requireStaff('OWNER')
  const r = await createStaff(owner, { name: String(form.get('name') ?? ''), email: String(form.get('email') ?? ''), role: String(form.get('role')) as 'SALES' })
  if (!r.ok) return { error: MESSAGES[r.code] }
  return done(`Added. Their one-time password is ${r.password}. Give it to them privately; they should change it under My account.`)
}

export async function setStaffRoleAction(id: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const owner = await requireStaff('OWNER')
  // Each person's row names its field with their id, so the page's ids stay unique.
  const r = await setStaffRole(owner, id, String(form.get(`role-${id}`)) as 'SALES')
  return r.ok ? done('Role changed. They need to sign in again.') : { error: MESSAGES[r.code] }
}

export async function setStaffActiveAction(id: string, active: boolean): Promise<ActionState> {
  const owner = await requireStaff('OWNER')
  const r = await setStaffActive(owner, id, active)
  return r.ok ? done(active ? 'Switched on.' : 'Switched off and signed out.') : { error: MESSAGES[r.code] }
}

export async function resetStaffPasswordAction(id: string): Promise<ActionState> {
  const owner = await requireStaff('OWNER')
  const r = await resetStaffPassword(owner, id)
  return r.ok ? done(`New one-time password: ${r.password}. Give it to them privately.`) : { error: MESSAGES[r.code] }
}

export async function resetStaffTotpAction(id: string): Promise<ActionState> {
  const owner = await requireStaff('OWNER')
  const r = await resetStaffTotp(owner, id)
  return r.ok ? done('2-step codes switched off for them. They can set them up again under My account.') : { error: MESSAGES[r.code] }
}

export async function changePasswordAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff()
  const next = String(form.get('next') ?? '')
  if (next !== String(form.get('repeat') ?? '')) return { error: 'The two new passwords are different.' }
  const r = await changeOwnPassword(staff, String(form.get('current') ?? ''), next)
  if (!r.ok) return { error: r.code === 'BAD_INPUT' ? 'Use at least 10 characters.' : MESSAGES[r.code] }
  return done('Password changed.')
}

export async function confirmTotpAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff()
  const r = await confirmTotp(staff, String(form.get('secret') ?? ''), String(form.get('code') ?? ''))
  return r.ok ? done('2-step sign-in is on. You will be asked for a code each time you sign in.') : { error: MESSAGES[r.code] }
}

export async function disableTotpAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff()
  const r = await disableOwnTotp(staff, String(form.get('code') ?? ''))
  return r.ok ? done('2-step sign-in is off.') : { error: MESSAGES[r.code] }
}
