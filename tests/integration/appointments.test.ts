import { randomInt } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import {
  addBlockedDate,
  availableSlots,
  bookAppointment,
  removeBlockedDate,
  upcomingBlockedDates,
  rescheduleAppointment,
  sendAppointmentReminders,
  setAppointmentStatus,
  staffAppointments,
} from '@/lib/data/appointments'
import { formatWhen } from '@/lib/appointment-labels'
import { addDays, istDate } from '@/lib/dates'
import { renderTemplate } from '@/lib/integrations/messaging/templates'
import { getSettings } from '@/lib/settings'
import { seed, STAFF_EMAILS } from '../../prisma/seed-data'

let sales: StaffUser
let tailor: StaffUser

beforeAll(async () => {
  await seed(db, { log: () => {} })
  sales = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[1] } })
  tailor = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[2] } })
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

/** The `weekday` (0 = Sunday) on or after `from` days from today, India time. */
function nextWeekday(weekday: number, from: number): string {
  let d = addDays(istDate(new Date()), from)
  while (new Date(`${d}T00:00:00Z`).getUTCDay() !== weekday) d = addDays(d, 1)
  return d
}

const newPhone = () => `+919${String(randomInt(0, 1e9)).padStart(9, '0')}`
const booking = (date: string, time: string, extra: Record<string, unknown> = {}) => ({
  phone: newPhone(),
  name: 'Vikram',
  type: 'CONSULTATION' as const,
  date,
  time,
  ...extra,
})

describe('bookAppointment', () => {
  it('stores the time as India time and sends the booking message (Review Focus 4)', async () => {
    const date = nextWeekday(1, 3)
    const r = await bookAppointment(booking(date, '11:00'))
    if (!r.ok) throw new Error(r.code)
    expect(r.appointment.startsAt.toISOString()).toBe(`${date}T05:30:00.000Z`)
    expect(r.appointment.endsAt.toISOString()).toBe(`${date}T06:00:00.000Z`)
    const sent = await db.notification.findFirst({ where: { to: r.appointment.phone, template: 'APPOINTMENT_BOOKED' } })
    expect(sent?.body).toContain('consultation')
  })

  it('gives the last place to only one of two parallel bookings (Review Focus 5)', async () => {
    const date = nextWeekday(2, 3)
    const first = await bookAppointment(booking(date, '12:00'))
    expect(first.ok).toBe(true)
    const results = await Promise.all([bookAppointment(booking(date, '12:00')), bookAppointment(booking(date, '12:00'))])
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, code: 'SLOT_FULL' }])
    expect((await availableSlots(date)).find((s) => s.start === '12:00')?.available).toBe(false)
  })

  it('refuses closed days, blocked dates, the past and times off the slot grid', async () => {
    expect(await bookAppointment(booking(nextWeekday(0, 3), '11:00'))).toEqual({ ok: false, code: 'SLOT_UNAVAILABLE' })
    const blocked = nextWeekday(3, 10)
    await db.blockedDate.create({ data: { date: new Date(`${blocked}T00:00:00Z`), reason: 'Festival' } })
    expect(await bookAppointment(booking(blocked, '11:00'))).toEqual({ ok: false, code: 'SLOT_UNAVAILABLE' })
    expect(await availableSlots(blocked)).toEqual([])
    expect(await bookAppointment(booking(addDays(istDate(new Date()), -7), '11:00'))).toEqual({ ok: false, code: 'SLOT_UNAVAILABLE' })
    expect(await bookAppointment(booking(nextWeekday(1, 3), '11:10'))).toEqual({ ok: false, code: 'SLOT_UNAVAILABLE' })
  })

  it('gives a video call a Jitsi link, and a home visit its fee in the shop city only', async () => {
    const date = nextWeekday(4, 3)
    const video = await bookAppointment(booking(date, '15:00', { type: 'VIDEO' }))
    if (!video.ok) throw new Error(video.code)
    expect(video.appointment.videoUrl).toMatch(/^https:\/\/meet\.jit\.si\/SherwaniHub-[A-Za-z0-9]{12}$/)
    // The link travels in the WhatsApp message itself (its variables), not only in the stored text.
    const sent = await db.notification.findFirstOrThrow({ where: { to: video.appointment.phone, template: 'APPOINTMENT_BOOKED' } })
    const { whatsapp } = renderTemplate('APPOINTMENT_BOOKED', sent.vars as Record<string, string>)
    expect(whatsapp.params.join(' ')).toContain(video.appointment.videoUrl!)
    expect(whatsapp.params.every((p) => p.trim() !== '')).toBe(true)

    const { hours } = await getSettings()
    const away = await bookAppointment(booking(date, '16:00', { type: 'HOME_VISIT', address: { line1: '1 Road', city: 'Elsewhere', pincode: '400001' } }))
    expect(away).toEqual({ ok: false, code: 'OUTSIDE_AREA' })
    const home = await bookAppointment(booking(date, '16:00', { type: 'HOME_VISIT', address: { line1: '1 Road', city: hours.homeVisitCity, pincode: '400001' } }))
    if (!home.ok) throw new Error(home.code)
    expect(home.appointment.fee).toBe(hours.homeVisitFee)
  })

  it("links a trial to the customer's own order only", async () => {
    const order = await db.order.findFirstOrThrow({ include: { customer: true } })
    const date = nextWeekday(5, 3)
    const other = await db.customer.create({ data: { phone: newPhone(), referralCode: `AP${randomInt(0, 1e9)}` } })
    expect(await bookAppointment(booking(date, '17:00', { type: 'TRIAL', orderId: order.id }), other.id)).toEqual({ ok: false, code: 'ORDER_NOT_FOUND' })
    const own = await bookAppointment(booking(date, '17:00', { type: 'TRIAL', orderId: order.id, phone: order.customer.phone }), order.customerId)
    if (!own.ok) throw new Error(own.code)
    expect(own.appointment).toMatchObject({ orderId: order.id, customerId: order.customerId })
  })
})

describe('staff changes', () => {
  it('reschedules into a free slot and lets only owner/sales change the status', async () => {
    const date = nextWeekday(1, 10)
    const r = await bookAppointment(booking(date, '13:00'))
    if (!r.ok) throw new Error(r.code)
    const moved = await rescheduleAppointment(r.appointment.id, date, '14:30', sales)
    expect(moved).toEqual({ ok: true })
    const after = await db.appointment.findUniqueOrThrow({ where: { id: r.appointment.id } })
    expect(after.startsAt.toISOString()).toBe(`${date}T09:00:00.000Z`)
    // The customer is told it moved (not "booked" again, which reads like a second appointment).
    const told = await db.notification.findFirstOrThrow({ where: { to: r.appointment.phone, template: 'APPOINTMENT_MOVED' } })
    expect(told.body).toContain(`has moved to ${formatWhen(after.startsAt)}`)
    expect(await db.notification.count({ where: { to: r.appointment.phone, template: 'APPOINTMENT_BOOKED' } })).toBe(1)
    expect(await setAppointmentStatus(r.appointment.id, 'DONE', tailor)).toEqual({ ok: false, code: 'NOT_ALLOWED' })
    expect(await setAppointmentStatus(r.appointment.id, 'NO_SHOW', sales)).toEqual({ ok: true })
  })
})

describe('sendAppointmentReminders', () => {
  it('sends one reminder about a day before, and only once', async () => {
    const soon = await db.appointment.create({
      data: {
        name: 'Rohan',
        phone: newPhone(),
        type: 'MEASUREMENT',
        startsAt: new Date(Date.now() + 20 * 3600_000),
        endsAt: new Date(Date.now() + 20.5 * 3600_000),
        createdAt: new Date(Date.now() - 3 * 86400_000),
      },
    })
    const later = await db.appointment.create({
      data: { name: 'Dev', phone: newPhone(), type: 'MEASUREMENT', startsAt: new Date(Date.now() + 30 * 3600_000), endsAt: new Date(Date.now() + 30.5 * 3600_000) },
    })
    await Promise.all([sendAppointmentReminders(), sendAppointmentReminders()])
    await sendAppointmentReminders()
    expect(await db.notification.count({ where: { to: soon.phone, template: 'APPOINTMENT_REMINDER' } })).toBe(1)
    expect(await db.notification.count({ where: { to: later.phone, template: 'APPOINTMENT_REMINDER' } })).toBe(0)
    // It names the day and time instead of saying "tomorrow" (it may be later today).
    const reminder = await db.notification.findFirstOrThrow({ where: { to: soon.phone, template: 'APPOINTMENT_REMINDER' } })
    expect(reminder.body).toContain(formatWhen(soon.startsAt))
    expect(reminder.body).not.toMatch(/tomorrow/i)
  })
})

describe('staffAppointments', () => {
  it("shows a tailor only the customer's first name: no phone, address, fee, notes or call link", async () => {
    const date = addDays(istDate(new Date()), 40)
    const startsAt = new Date(`${date}T06:30:00Z`)
    const visit = await db.appointment.create({
      data: {
        name: 'Arjun Mehta',
        phone: newPhone(),
        type: 'VIDEO',
        startsAt,
        endsAt: new Date(startsAt.getTime() + 30 * 60_000),
        videoUrl: 'https://meet.jit.si/sherwani-test-room',
        address: { line1: '12 Lake Road', city: 'Hyderabad' },
        fee: 50000,
        notes: 'Prefers a deep maroon',
      },
    })
    const forTailor = (await staffAppointments(date, 1, tailor.role)).find((a) => a.id === visit.id)
    expect(forTailor).toMatchObject({ name: 'Arjun', phone: null, address: null, fee: 0, notes: null, videoUrl: null })
    const forSales = (await staffAppointments(date, 1, sales.role)).find((a) => a.id === visit.id)
    expect(forSales).toMatchObject({ name: 'Arjun Mehta', phone: visit.phone, notes: 'Prefers a deep maroon', videoUrl: visit.videoUrl })
  })
})

describe('closed dates', () => {
  it('owner or sales close a date (no slots, told what is already booked) and open it again; tailors may not', async () => {
    const date = nextWeekday(2, 20)
    const booked = await bookAppointment(booking(date, '12:00'))
    if (!booked.ok) throw new Error(booked.code)
    expect(await addBlockedDate(tailor, date, 'Eid')).toEqual({ ok: false, code: 'NOT_ALLOWED' })
    expect(await addBlockedDate(sales, '2026-02-30', 'Eid')).toEqual({ ok: false, code: 'BAD_INPUT' })
    expect(await addBlockedDate(sales, addDays(istDate(new Date()), -1), 'Yesterday')).toEqual({ ok: false, code: 'BAD_INPUT' })

    expect(await addBlockedDate(sales, date, 'Eid')).toEqual({ ok: true, alreadyBooked: 1 })
    expect((await availableSlots(date)).every((s) => !s.available)).toBe(true)
    const row = (await upcomingBlockedDates()).find((b) => b.date === date)
    expect(row).toMatchObject({ reason: 'Eid' })

    expect(await removeBlockedDate(tailor, row!.id)).toEqual({ ok: false, code: 'NOT_ALLOWED' })
    expect(await removeBlockedDate(sales, row!.id)).toEqual({ ok: true })
    expect((await availableSlots(date)).some((s) => s.available)).toBe(true)
    expect(await db.auditLog.count({ where: { entity: 'BlockedDate', action: { in: ['blocked_date.add', 'blocked_date.remove'] } } })).toBeGreaterThanOrEqual(2)
  })
})
