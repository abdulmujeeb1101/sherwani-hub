'use server'
// Booking an appointment (signed in, so the phone is already checked by a code) and cancelling one.
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getCustomer } from '@/lib/auth/session'
import { bookAppointment, cancelMyAppointment, type AppointmentErrorCode } from '@/lib/data/appointments'

export type BookState = { error?: string }

const MESSAGES: Record<AppointmentErrorCode, string> = {
  BAD_INPUT: 'Please check the details.',
  INVALID_PHONE: 'Your account phone number is not valid.',
  SLOT_UNAVAILABLE: 'That time is not available any more. Please choose another.',
  SLOT_FULL: 'That time was just taken. Please choose another.',
  ADDRESS_REQUIRED: 'Please give the address for the home visit.',
  OUTSIDE_AREA: 'Home visits are only in our city. Please book a visit to the shop or a video call.',
  ORDER_NOT_FOUND: 'We could not find that order on your account.',
  NOT_FOUND: 'We could not find that appointment.',
  NOT_ALLOWED: 'Not allowed.',
  NOT_BOOKED: 'That appointment is no longer booked.',
}

const text = (form: FormData, key: string) => {
  const v = form.get(key)
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined
}

export async function bookMyAppointment(_prev: BookState, form: FormData): Promise<BookState> {
  const customer = await getCustomer()
  if (!customer) return { error: 'Please confirm your phone number first.' }
  const type = text(form, 'type')
  const r = await bookAppointment(
    {
      phone: customer.phone,
      name: text(form, 'name') ?? '',
      type: type as 'CONSULTATION',
      date: text(form, 'date') ?? '',
      time: text(form, 'time') ?? '',
      orderId: text(form, 'orderId'),
      notes: text(form, 'notes'),
      address:
        type === 'HOME_VISIT'
          ? { line1: text(form, 'line1') ?? '', line2: text(form, 'line2'), city: text(form, 'city') ?? '', pincode: text(form, 'pincode') }
          : undefined,
    },
    customer.id,
  )
  if (!r.ok) return { error: MESSAGES[r.code] }
  redirect(`/book?booked=${r.appointment.id}`)
}

export async function cancelMyAppointmentAction(id: string): Promise<void> {
  const customer = await getCustomer()
  if (!customer) return
  await cancelMyAppointment(id, customer.id)
  revalidatePath('/book')
}
