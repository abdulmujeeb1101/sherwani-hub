// Names for appointment types and statuses, shared by the shop and admin pages and the messages.
import type { AppointmentStatus, AppointmentType } from '@/generated/prisma/enums'

export const APPOINTMENT_LABELS: Record<AppointmentType, string> = {
  CONSULTATION: 'Consultation at the shop',
  MEASUREMENT: 'Measurement at the shop',
  TRIAL: 'Trial at the shop',
  PICKUP: 'Pickup from the shop',
  VIDEO: 'Video consultation',
  HOME_VISIT: 'Home visit',
}

/** Lower-case, for sentences: "Your trial at Sherwani Hub is booked…". */
export const APPOINTMENT_NOUNS: Record<AppointmentType, string> = {
  CONSULTATION: 'consultation',
  MEASUREMENT: 'measurement appointment',
  TRIAL: 'trial',
  PICKUP: 'pickup',
  VIDEO: 'video consultation',
  HOME_VISIT: 'home visit',
}

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  BOOKED: 'Booked',
  DONE: 'Done',
  NO_SHOW: 'No-show',
  CANCELLED: 'Cancelled',
}

/** "Mon 7 Dec, 11:00 am", India time. */
export function formatWhen(instant: Date): string {
  const day = instant.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
  const time = instant.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })
  return `${day}, ${time}`
}
