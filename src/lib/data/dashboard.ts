// The staff dashboard (design §5.12): today's appointments, what's due this week, late items,
// balances to collect, new quotes and enquiries, and fabrics running low.
import type { Stage } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { lowStockFabrics } from '@/lib/data/admin-catalog'
import { addDays, istDate, istStartOfDay } from '@/lib/dates'

/** Stages where the outfit is still being made. */
const IN_WORK: Stage[] = ['NEW', 'FABRIC_READY', 'CUTTING', 'EMBROIDERY', 'STITCHING', 'TRIAL_READY', 'ALTERATIONS', 'FINISHING']
const LIVE_ORDER = { status: { in: ['CONFIRMED', 'IN_PRODUCTION'] as ('CONFIRMED' | 'IN_PRODUCTION')[] } }
const dateOnly = (d: string) => new Date(`${d}T00:00:00Z`)

const itemSelect = {
  id: true,
  title: true,
  personName: true,
  stage: true,
  dueDate: true,
  orderId: true,
  order: { select: { number: true } },
} as const

export async function dashboard(now = new Date()) {
  const today = istDate(now)
  const [todayAppointments, dueThisWeek, late, balances, newQuotes, newEnquiries, lowStock, failedMessages, refunds] = await Promise.all([
    db.appointment.findMany({
      where: { status: 'BOOKED', startsAt: { gte: istStartOfDay(today), lt: istStartOfDay(addDays(today, 1)) } },
      orderBy: { startsAt: 'asc' },
      select: { id: true, name: true, type: true, startsAt: true },
    }),
    db.orderItem.findMany({
      where: { stage: { in: IN_WORK }, dueDate: { gte: dateOnly(today), lte: dateOnly(addDays(today, 7)) }, order: LIVE_ORDER },
      orderBy: { dueDate: 'asc' },
      select: itemSelect,
      take: 50,
    }),
    db.orderItem.findMany({
      where: { stage: { in: IN_WORK }, dueDate: { lt: dateOnly(today) }, order: LIVE_ORDER },
      orderBy: { dueDate: 'asc' },
      select: itemSelect,
      take: 100,
    }),
    // Outfits that are ready or handed over with money still owed.
    db.$queryRaw<{ id: string; number: string; balance: number }[]>`
      SELECT "id", "number", ("total" - "amountPaid")::int AS balance FROM "Order"
      WHERE "status" IN ('READY', 'READY_FOR_PICKUP', 'DISPATCHED', 'DELIVERED') AND "total" > "amountPaid"
      ORDER BY "createdAt" LIMIT 50`,
    db.quote.count({ where: { status: 'NEW' } }),
    db.enquiry.count({ where: { status: 'NEW' } }),
    lowStockFabrics(),
    db.notification.count({ where: { status: 'FAILED' } }),
    // Money to give back that waits for the owner: lined up at a cancellation, paid when nothing
    // was owed, or failed at Razorpay.
    db.refund.findMany({
      where: { status: { in: ['CREATED', 'FAILED'] } },
      orderBy: { createdAt: 'asc' },
      take: 50,
      select: { id: true, amount: true, status: true, payment: { select: { method: true, order: { select: { id: true, number: true } } } } },
    }),
  ])
  const flatten = (i: (typeof late)[number]) => ({ ...i, number: i.order.number, dueDate: i.dueDate ? i.dueDate.toISOString().slice(0, 10) : null })
  return {
    todayAppointments,
    dueThisWeek: dueThisWeek.map(flatten),
    lateItems: late.map(flatten),
    pendingBalances: balances,
    newQuotes,
    newEnquiries,
    lowStock,
    failedMessages,
    refundsToMake: refunds.map((r) => ({
      id: r.id,
      amount: r.amount,
      status: r.status,
      method: r.payment.method,
      orderId: r.payment.order?.id ?? null,
      number: r.payment.order?.number ?? null,
    })),
  }
}
