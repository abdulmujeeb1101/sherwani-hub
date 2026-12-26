'use server'
// Staff buttons on the appointments list: mark done / no-show / cancelled, reschedule, and closed dates.
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { ActionState } from '@/actions/admin/orders'
import { requireStaff } from '@/lib/auth/session'
import { addBlockedDate, removeBlockedDate, rescheduleAppointment, setAppointmentStatus, type AppointmentErrorCode } from '@/lib/data/appointments'

const MESSAGES: Partial<Record<AppointmentErrorCode, string>> = {
  NOT_ALLOWED: "Your role can't change appointments.",
  NOT_FOUND: 'That appointment no longer exists.',
  NOT_BOOKED: 'That appointment is no longer booked.',
  SLOT_UNAVAILABLE: "That time isn't one of the shop's slots, or it has passed.",
  SLOT_FULL: 'That time is full.',
}

const Status = z.enum(['DONE', 'NO_SHOW', 'CANCELLED'])

export async function setAppointmentStatusAction(id: string, status: string): Promise<ActionState> {
  const staff = await requireStaff()
  const s = Status.safeParse(status)
  if (!s.success) return { error: 'Please check the details.' }
  const r = await setAppointmentStatus(id, s.data, staff)
  if (!r.ok) return { error: MESSAGES[r.code] ?? 'Please check the details.' }
  revalidatePath('/admin/appointments')
  return { ok: 'Saved.' }
}

export async function rescheduleAction(id: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff()
  // Each card's form names its fields with the appointment id, so the page's ids stay unique.
  const date = String(form.get(`date-${id}`) ?? '')
  const time = String(form.get(`time-${id}`) ?? '')
  const r = await rescheduleAppointment(id, date, time, staff)
  if (!r.ok) return { error: MESSAGES[r.code] ?? 'Please check the details.' }
  revalidatePath('/admin/appointments')
  return { ok: 'Moved. The customer has been told the new time.' }
}

/** Closes a date for bookings (owner, sales). */
export async function addBlockedDateAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const r = await addBlockedDate(staff, String(form.get('blockedDate') ?? ''), String(form.get('blockedReason') ?? ''))
  if (!r.ok) return { error: r.code === 'BAD_INPUT' ? 'Choose today or a later date, and say why the shop is closed.' : (MESSAGES[r.code] ?? 'Please check the details.') }
  revalidatePath('/admin/appointments')
  revalidatePath('/book')
  return {
    ok: r.alreadyBooked
      ? `Closed. ${r.alreadyBooked} appointment(s) are already booked that day: move or cancel them below.`
      : 'Closed. No bookings can be made that day.',
  }
}

/** Opens a closed date again. */
export async function removeBlockedDateAction(id: string): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const r = await removeBlockedDate(staff, id)
  if (!r.ok) return { error: MESSAGES[r.code] ?? 'Please check the details.' }
  revalidatePath('/admin/appointments')
  revalidatePath('/book')
  return { ok: 'Open again.' }
}
