// Appointments (design §5.5): at the shop, by video, or a home visit, in slots made from the
// shop's weekly hours. A slot holds `perSlot` bookings; parallel bookings for the last place are
// serialised with a per-slot advisory lock, so only one of them gets it (Review Focus 5).
import { z } from 'zod'
import type { Appointment, AppointmentStatus, Prisma, StaffRole, StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { can } from '@/lib/auth/permissions'
import { APPOINTMENT_NOUNS, formatWhen } from '@/lib/appointment-labels'
import { addDays, isCalendarDate, istDate, istStartOfDay } from '@/lib/dates'
import { daySlots, istDateTime, istTimeOf, type Slot } from '@/lib/domain/slots'
import { enqueueMessage } from '@/lib/integrations/messaging/outbox'
import { videoRoomUrl } from '@/lib/integrations/video/jitsi'
import { normalizePhone } from '@/lib/phone'
import { getSettings } from '@/lib/settings'

type Tx = Prisma.TransactionClient

const Address = z.object({
  line1: z.string().trim().min(1).max(120),
  line2: z.string().trim().max(120).optional(),
  city: z.string().trim().min(1).max(60),
  pincode: z.string().trim().max(12).optional(),
})

const Booking = z.object({
  phone: z.string().trim().min(6).max(30),
  name: z.string().trim().min(1).max(80),
  type: z.enum(['CONSULTATION', 'MEASUREMENT', 'TRIAL', 'PICKUP', 'VIDEO', 'HOME_VISIT']),
  date: z.string().refine(isCalendarDate),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  orderId: z.string().max(40).optional(),
  address: Address.optional(),
  notes: z.string().trim().max(500).optional(),
})

export type BookingInput = z.input<typeof Booking>
export type AppointmentErrorCode =
  | 'BAD_INPUT'
  | 'INVALID_PHONE'
  | 'SLOT_UNAVAILABLE'
  | 'SLOT_FULL'
  | 'ADDRESS_REQUIRED'
  | 'OUTSIDE_AREA'
  | 'ORDER_NOT_FOUND'
  | 'NOT_FOUND'
  | 'NOT_ALLOWED'
  | 'NOT_BOOKED'

type Failure = { ok: false; code: AppointmentErrorCode }

/** Bookings that hold a place: everything except cancelled ones. */
const HOLDS_PLACE = { status: { in: ['BOOKED', 'DONE', 'NO_SHOW'] as AppointmentStatus[] } }

async function blockedDates(from: string, to: string): Promise<string[]> {
  const rows = await db.blockedDate.findMany({
    where: { date: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) } },
    select: { date: true },
  })
  return rows.map((r) => r.date.toISOString().slice(0, 10))
}

/** The day's slots, with full ones and ones already started marked unavailable. */
export async function availableSlots(date: string, now = new Date()): Promise<Slot[]> {
  if (!isCalendarDate(date)) return []
  const [{ hours }, blocked, booked] = await Promise.all([
    getSettings(),
    blockedDates(date, date),
    db.appointment.findMany({
      where: { ...HOLDS_PLACE, startsAt: { gte: istStartOfDay(date), lt: istStartOfDay(addDays(date, 1)) } },
      select: { startsAt: true },
    }),
  ])
  const counts: Record<string, number> = {}
  for (const b of booked) {
    const t = istTimeOf(b.startsAt)
    counts[t] = (counts[t] ?? 0) + 1
  }
  return daySlots(date, hours, blocked, counts).map((s) => (istDateTime(date, s.start) <= now ? { ...s, available: false } : s))
}

/** The next `days` dates (from tomorrow's view of today) the shop takes appointments on. */
export async function openDates(days = 21, now = new Date()): Promise<string[]> {
  const today = istDate(now)
  const last = addDays(today, days - 1)
  const [{ hours }, blocked] = await Promise.all([getSettings(), blockedDates(today, last)])
  const dates: string[] = []
  for (let d = today; d <= last; d = addDays(d, 1)) {
    const slots = daySlots(d, hours, blocked, {})
    // Today only while a slot is still ahead.
    if (slots.some((s) => istDateTime(d, s.start) > now)) dates.push(d)
  }
  return dates
}

/** Holds the slot's lock for the rest of the transaction, then says whether it has a place. */
async function lockSlot(tx: Tx, startsAt: Date, perSlot: number, except?: string): Promise<boolean> {
  const key = `appointment:${startsAt.toISOString()}`
  await tx.$queryRaw`SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(hashtext(${key}))) AS l`
  const taken = await tx.appointment.count({ where: { ...HOLDS_PLACE, startsAt, ...(except ? { id: { not: except } } : {}) } })
  return taken < perSlot
}

/** Checks the date and time is a real, future slot. Returns its start and end. */
async function slotTimes(date: string, time: string): Promise<{ startsAt: Date; endsAt: Date } | null> {
  const { hours } = await getSettings()
  const slots = daySlots(date, hours, await blockedDates(date, date), {})
  if (!slots.some((s) => s.start === time)) return null
  const startsAt = istDateTime(date, time)
  if (startsAt <= new Date()) return null
  return { startsAt, endsAt: new Date(startsAt.getTime() + hours.slotMinutes * 60_000) }
}

/** The last part of an appointment message: never empty, since WhatsApp refuses empty variables. */
function messageDetails(a: Pick<Appointment, 'videoUrl' | 'type'> & { orderNumber?: string | null }, shopAddress: readonly string[]): string {
  if (a.videoUrl) return `Join the video call here: ${a.videoUrl}`
  if (a.type === 'HOME_VISIT') return a.orderNumber ? `Order ${a.orderNumber}. We will come to the address you gave.` : 'We will come to the address you gave.'
  const where = shopAddress.length ? `See you at ${shopAddress.join(', ')}.` : 'See you at the shop.'
  return a.orderNumber ? `Order ${a.orderNumber}. ${where}` : where
}

/** The vars every appointment message uses (booked, moved, reminder). */
async function appointmentVars(a: Appointment, orderNumber?: string | null): Promise<Record<string, string>> {
  const { shop } = await getSettings()
  return { type: APPOINTMENT_NOUNS[a.type], when: formatWhen(a.startsAt), shop: shop.name, details: messageDetails({ ...a, orderNumber }, shop.addressLines) }
}

async function sendAppointmentMessage(tx: Tx, template: 'APPOINTMENT_BOOKED' | 'APPOINTMENT_MOVED', a: Appointment, orderNumber?: string | null) {
  await enqueueMessage(
    {
      channel: 'WHATSAPP',
      to: a.phone,
      template,
      vars: await appointmentVars(a, orderNumber),
      customerId: a.customerId ?? undefined,
      orderId: a.orderId ?? undefined,
    },
    { tx },
  )
}

const sendBooked = (tx: Tx, a: Appointment, orderNumber?: string | null) => sendAppointmentMessage(tx, 'APPOINTMENT_BOOKED', a, orderNumber)

export async function bookAppointment(input: BookingInput, customerId?: string): Promise<{ ok: true; appointment: Appointment } | Failure> {
  const parsed = Booking.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT' }
  const b = parsed.data
  const phone = normalizePhone(b.phone)
  if (!phone) return { ok: false, code: 'INVALID_PHONE' }
  const { hours } = await getSettings()

  if (b.type === 'HOME_VISIT') {
    if (!b.address) return { ok: false, code: 'ADDRESS_REQUIRED' }
    if (b.address.city.toLowerCase() !== hours.homeVisitCity.trim().toLowerCase()) return { ok: false, code: 'OUTSIDE_AREA' }
  }
  let orderNumber: string | null = null
  if (b.orderId) {
    const order = customerId ? await db.order.findFirst({ where: { id: b.orderId, customerId }, select: { number: true } }) : null
    if (!order) return { ok: false, code: 'ORDER_NOT_FOUND' }
    orderNumber = order.number
  }
  const times = await slotTimes(b.date, b.time)
  if (!times) return { ok: false, code: 'SLOT_UNAVAILABLE' }

  return db.$transaction(async (tx) => {
    if (!(await lockSlot(tx, times.startsAt, hours.perSlot))) return { ok: false, code: 'SLOT_FULL' } as const
    const appointment = await tx.appointment.create({
      data: {
        customerId: customerId ?? null,
        name: b.name,
        phone,
        type: b.type,
        ...times,
        orderId: b.orderId ?? null,
        videoUrl: b.type === 'VIDEO' ? videoRoomUrl() : null,
        address: b.type === 'HOME_VISIT' ? b.address : undefined,
        fee: b.type === 'HOME_VISIT' ? hours.homeVisitFee : 0,
        notes: b.notes || null,
      },
    })
    await sendBooked(tx, appointment, orderNumber)
    return { ok: true, appointment } as const
  })
}

/** Staff move a booked appointment to another free slot; the customer is told the new time. */
export async function rescheduleAppointment(id: string, date: string, time: string, staff: StaffUser): Promise<{ ok: true } | Failure> {
  if (!can(staff.role, 'orders.write')) return { ok: false, code: 'NOT_ALLOWED' }
  const times = await slotTimes(date, time)
  if (!times) return { ok: false, code: 'SLOT_UNAVAILABLE' }
  const { hours } = await getSettings()
  return db.$transaction(async (tx) => {
    const current = await tx.appointment.findUnique({ where: { id }, include: { order: { select: { number: true } } } })
    if (!current) return { ok: false, code: 'NOT_FOUND' } as const
    if (current.status !== 'BOOKED') return { ok: false, code: 'NOT_BOOKED' } as const
    if (!(await lockSlot(tx, times.startsAt, hours.perSlot, id))) return { ok: false, code: 'SLOT_FULL' } as const
    // A new time gets its own reminder.
    const moved = await tx.appointment.update({ where: { id }, data: { ...times, reminderSentAt: null } })
    await tx.auditLog.create({
      data: { staffId: staff.id, action: 'appointment.reschedule', entity: 'Appointment', entityId: id, before: { startsAt: current.startsAt }, after: { startsAt: times.startsAt } },
    })
    await sendAppointmentMessage(tx, 'APPOINTMENT_MOVED', moved, current.order?.number)
    return { ok: true } as const
  })
}

export async function setAppointmentStatus(id: string, status: AppointmentStatus, staff: StaffUser): Promise<{ ok: true } | Failure> {
  if (!can(staff.role, 'orders.write')) return { ok: false, code: 'NOT_ALLOWED' }
  const changed = await db.appointment.updateMany({ where: { id, status: 'BOOKED' }, data: { status } })
  if (changed.count === 0) return { ok: false, code: (await db.appointment.count({ where: { id } })) ? 'NOT_BOOKED' : 'NOT_FOUND' }
  await db.auditLog.create({ data: { staffId: staff.id, action: 'appointment.status', entity: 'Appointment', entityId: id, after: { status } } })
  return { ok: true }
}

/** A customer cancels their own booked appointment. */
export async function cancelMyAppointment(id: string, customerId: string): Promise<{ ok: true } | Failure> {
  const changed = await db.appointment.updateMany({ where: { id, customerId, status: 'BOOKED' }, data: { status: 'CANCELLED' } })
  return changed.count === 1 ? { ok: true } : { ok: false, code: 'NOT_FOUND' }
}

export async function myAppointments(customerId: string, now = new Date()) {
  return db.appointment.findMany({
    where: { customerId, status: 'BOOKED', startsAt: { gt: now } },
    orderBy: { startsAt: 'asc' },
    include: { order: { select: { number: true } } },
  })
}

export type StaffAppointment = Omit<Appointment, 'phone'> & { phone: string | null; order: { id: string; number: string } | null }

/**
 * The staff list for `days` days from `date`, in time order. Staff who may not see customers
 * (tailors, who plan trials from it) get the first name and the order number only: no phone,
 * address, fee, notes or video-call link (design §5.12).
 */
export async function staffAppointments(date: string, days: number, role: StaffRole): Promise<StaffAppointment[]> {
  const rows = await db.appointment.findMany({
    where: { startsAt: { gte: istStartOfDay(date), lt: istStartOfDay(addDays(date, days)) } },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
    include: { order: { select: { id: true, number: true } } },
  })
  if (can(role, 'customers.read')) return rows
  return rows.map((a) => ({ ...a, name: a.name.trim().split(/\s+/)[0] ?? '', phone: null, address: null, fee: 0, notes: null, videoUrl: null }))
}

/**
 * Worker job: a reminder about 24 hours before each booked appointment, once. Appointments booked
 * less than a day ahead get none (the booking message was just sent). Each is claimed by setting
 * reminderSentAt first, so parallel workers never send it twice.
 */
export async function sendAppointmentReminders(now = new Date()): Promise<number> {
  const due = await db.appointment.findMany({
    where: { status: 'BOOKED', reminderSentAt: null, startsAt: { gt: now, lte: new Date(now.getTime() + 24 * 3600_000) } },
    include: { order: { select: { number: true } } },
    take: 200,
  })
  let sent = 0
  for (const a of due) {
    if (a.startsAt.getTime() - a.createdAt.getTime() < 24 * 3600_000) continue
    const claimed = await db.$transaction(async (tx) => {
      const claim = await tx.appointment.updateMany({ where: { id: a.id, reminderSentAt: null }, data: { reminderSentAt: now } })
      if (claim.count === 0) return false
      await enqueueMessage(
        {
          channel: 'WHATSAPP',
          to: a.phone,
          template: 'APPOINTMENT_REMINDER',
          vars: await appointmentVars(a, a.order?.number),
          customerId: a.customerId ?? undefined,
          orderId: a.orderId ?? undefined,
        },
        { tx },
      )
      return true
    })
    if (claimed) sent++
  }
  return sent
}

// ─── Closed dates ─────────────────────────────────────────────────────────────

/** Closed dates from today on, soonest first, for the staff list. */
export async function upcomingBlockedDates(now = new Date()): Promise<{ id: string; date: string; reason: string }[]> {
  const rows = await db.blockedDate.findMany({ where: { date: { gte: new Date(`${istDate(now)}T00:00:00Z`) } }, orderBy: { date: 'asc' } })
  return rows.map((r) => ({ id: r.id, date: r.date.toISOString().slice(0, 10), reason: r.reason }))
}

/**
 * Owner or sales close a date for bookings (a holiday, a day off): no slots are offered on it.
 * Bookings already made for that day stay; their number comes back so staff can move them.
 * Closing a date that is already closed just updates the reason.
 */
export async function addBlockedDate(staff: StaffUser, date: string, reason: string): Promise<{ ok: true; alreadyBooked: number } | Failure> {
  if (!can(staff.role, 'orders.write')) return { ok: false, code: 'NOT_ALLOWED' }
  const text = reason.trim().slice(0, 100)
  if (!isCalendarDate(date) || date < istDate(new Date()) || !text) return { ok: false, code: 'BAD_INPUT' }
  const day = new Date(`${date}T00:00:00Z`)
  const row = await db.blockedDate.upsert({ where: { date: day }, create: { date: day, reason: text }, update: { reason: text } })
  await db.auditLog.create({ data: { staffId: staff.id, action: 'blocked_date.add', entity: 'BlockedDate', entityId: row.id, after: { date, reason: text } } })
  const alreadyBooked = await db.appointment.count({ where: { status: 'BOOKED', startsAt: { gte: istStartOfDay(date), lt: istStartOfDay(addDays(date, 1)) } } })
  return { ok: true, alreadyBooked }
}

/** Opens a closed date again. */
export async function removeBlockedDate(staff: StaffUser, id: string): Promise<{ ok: true } | Failure> {
  if (!can(staff.role, 'orders.write')) return { ok: false, code: 'NOT_ALLOWED' }
  const row = await db.blockedDate.findUnique({ where: { id } })
  if (!row) return { ok: false, code: 'NOT_FOUND' }
  await db.blockedDate.delete({ where: { id } })
  await db.auditLog.create({
    data: { staffId: staff.id, action: 'blocked_date.remove', entity: 'BlockedDate', entityId: id, before: { date: row.date.toISOString().slice(0, 10), reason: row.reason } },
  })
  return { ok: true }
}
