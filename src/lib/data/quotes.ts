// Quotes from reference photos (design §5.4): the customer sends up to 5 photos with notes, a
// budget and the event date; staff answer with a price, making days and a note; the customer
// accepts within the validity and the quote becomes a cart item at exactly that price.
import { z } from 'zod'
import type { StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { can } from '@/lib/auth/permissions'
import { addItem, quoteOrdered, type CartErrorCode } from '@/lib/data/cart'
import { isCalendarDate } from '@/lib/dates'
import { enqueueMessage } from '@/lib/integrations/messaging/outbox'
import { formatINR, roundToRupee } from '@/lib/money'
import { getSettings } from '@/lib/settings'

const appUrl = () => process.env.APP_URL ?? 'http://localhost:3000'

export const MAX_QUOTE_PHOTOS = 5
/** Unanswered requests one customer may have at once (keeps the staff inbox sane). */
const MAX_OPEN = 5

const Request = z
  .object({
    description: z.string().trim().min(5).max(2000),
    fileIds: z.array(z.string().min(1).max(40)).max(MAX_QUOTE_PHOTOS),
    garmentType: z.enum(['SHERWANI', 'INDO_WESTERN', 'BANDHGALA', 'KURTA_SET', 'NEHRU_JACKET', 'SUIT']).optional(),
    budgetMin: z.number().int().positive().optional(),
    budgetMax: z.number().int().positive().optional(),
    eventDate: z.string().refine(isCalendarDate).optional(),
  })
  .refine((q) => !q.budgetMin || !q.budgetMax || q.budgetMin <= q.budgetMax)

const Answer = z.object({
  price: z.number().int().min(100).max(100_000_000),
  /** Used as the order's making days in the ready-date check. */
  makingDays: z.number().int().min(1).max(365),
  staffNote: z.string().trim().max(1000),
  /** The order then goes through the embroidery stage in the workshop. */
  hasEmbroidery: z.boolean().default(false),
})

export type QuoteRequest = z.input<typeof Request>
export type QuoteErrorCode = 'BAD_INPUT' | 'FILE_NOT_ALLOWED' | 'TOO_MANY' | 'NOT_FOUND' | 'NOT_ALLOWED' | 'NOT_QUOTED' | 'EXPIRED' | CartErrorCode

type Failure = { ok: false; code: QuoteErrorCode }

export async function requestQuote(customerId: string, input: QuoteRequest): Promise<{ ok: true; quoteId: string } | Failure> {
  const parsed = Request.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT' }
  const q = parsed.data
  const fileIds = [...new Set(q.fileIds)]
  // Only the customer's own private photos (never a catalogue image or someone else's upload).
  const owned = await db.file.count({ where: { id: { in: fileIds }, customerId, visibility: 'PRIVATE', mime: { startsWith: 'image/' } } })
  if (owned !== fileIds.length) return { ok: false, code: 'FILE_NOT_ALLOWED' }
  if ((await db.quote.count({ where: { customerId, status: 'NEW' } })) >= MAX_OPEN) return { ok: false, code: 'TOO_MANY' }

  const quote = await db.quote.create({
    data: {
      customerId,
      description: q.description,
      garmentType: q.garmentType ?? null,
      budgetMin: q.budgetMin ?? null,
      budgetMax: q.budgetMax ?? null,
      eventDate: q.eventDate ? new Date(`${q.eventDate}T00:00:00Z`) : null,
      files: { create: fileIds.map((fileId) => ({ fileId })) },
    },
  })
  return { ok: true, quoteId: quote.id }
}

/** Staff price a request (or change their answer before it's accepted). The customer is told. */
export async function answerQuote(id: string, input: z.input<typeof Answer>, staff: StaffUser): Promise<{ ok: true } | Failure> {
  if (!can(staff.role, 'orders.price')) return { ok: false, code: 'NOT_ALLOWED' }
  const parsed = Answer.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT' }
  const a = parsed.data
  const price = roundToRupee(a.price)
  const { quotes } = await getSettings()
  const validUntil = new Date(Date.now() + quotes.validDays * 86400_000)

  return db.$transaction(async (tx) => {
    const quote = await tx.quote.findUnique({ where: { id }, include: { customer: { select: { phone: true } } } })
    if (!quote) return { ok: false, code: 'NOT_FOUND' } as const
    const answered = await tx.quote.updateMany({
      where: { id, status: { in: ['NEW', 'QUOTED', 'EXPIRED'] } },
      data: { status: 'QUOTED', price, makingDays: a.makingDays, hasEmbroidery: a.hasEmbroidery, staffNote: a.staffNote || null, validUntil },
    })
    if (answered.count === 0) return { ok: false, code: 'NOT_QUOTED' } as const
    await tx.auditLog.create({
      data: { staffId: staff.id, action: 'quote.answer', entity: 'Quote', entityId: id, before: { price: quote.price }, after: { price, makingDays: a.makingDays, hasEmbroidery: a.hasEmbroidery } },
    })
    await enqueueMessage(
      {
        channel: 'WHATSAPP',
        to: quote.customer.phone,
        template: 'QUOTE_READY',
        vars: { price: formatINR(price), days: String(a.makingDays), link: `${appUrl()}/quotes/${id}` },
        customerId: quote.customerId,
      },
      { tx },
    )
    return { ok: true } as const
  })
}

/** Staff can't make it: the request is closed. */
export async function closeQuote(id: string, staff: StaffUser): Promise<{ ok: true } | Failure> {
  if (!can(staff.role, 'orders.price')) return { ok: false, code: 'NOT_ALLOWED' }
  const closed = await db.quote.updateMany({ where: { id, status: { in: ['NEW', 'QUOTED'] } }, data: { status: 'DECLINED' } })
  if (closed.count === 0) return { ok: false, code: 'NOT_FOUND' }
  await db.auditLog.create({ data: { staffId: staff.id, action: 'quote.close', entity: 'Quote', entityId: id } })
  return { ok: true }
}

export async function declineQuote(id: string, customerId: string): Promise<{ ok: true } | Failure> {
  const declined = await db.quote.updateMany({ where: { id, customerId, status: { in: ['NEW', 'QUOTED'] } }, data: { status: 'DECLINED' } })
  return declined.count === 1 ? { ok: true } : { ok: false, code: 'NOT_FOUND' }
}

/** Accepts an answered quote and puts it in the cart. Accepting again only re-adds it if needed. */
export async function acceptQuote(id: string, customerId: string): Promise<{ ok: true; cartItemId: string } | Failure> {
  const quote = await db.quote.findFirst({ where: { id, customerId } })
  if (!quote) return { ok: false, code: 'NOT_FOUND' }
  if (quote.status !== 'QUOTED' && quote.status !== 'ACCEPTED') return { ok: false, code: quote.status === 'EXPIRED' ? 'EXPIRED' : 'NOT_QUOTED' }
  if (!quote.validUntil || quote.validUntil <= new Date()) {
    if (!(await quoteOrdered(db, id))) await db.quote.updateMany({ where: { id, status: quote.status }, data: { status: 'EXPIRED' } })
    return { ok: false, code: 'EXPIRED' }
  }
  if (quote.status === 'QUOTED') {
    const accepted = await db.quote.updateMany({ where: { id, status: 'QUOTED' }, data: { status: 'ACCEPTED' } })
    if (accepted.count === 0) return { ok: false, code: 'NOT_QUOTED' }
  }
  const added = await addItem({ customerId }, { kind: 'QUOTE', quoteId: id })
  return added.ok ? { ok: true, cartItemId: added.itemId } : { ok: false, code: added.code }
}

/**
 * Worker job: answered quotes past their date expire. Accepted ones that were never ordered expire
 * too; ones that became an order stay accepted.
 */
export async function expireQuotes(now = new Date()): Promise<number> {
  const quoted = await db.quote.updateMany({ where: { status: 'QUOTED', validUntil: { lt: now } }, data: { status: 'EXPIRED' } })
  let count = quoted.count
  const accepted = await db.quote.findMany({ where: { status: 'ACCEPTED', validUntil: { lt: now } }, select: { id: true }, take: 200 })
  for (const q of accepted) {
    if (await quoteOrdered(db, q.id)) continue
    count += (await db.quote.updateMany({ where: { id: q.id, status: 'ACCEPTED' }, data: { status: 'EXPIRED' } })).count
  }
  return count
}

const withFiles = { files: { select: { fileId: true } } } as const

export function myQuotes(customerId: string) {
  return db.quote.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, take: 50 })
}

export function myQuote(id: string, customerId: string) {
  return db.quote.findFirst({ where: { id, customerId }, include: withFiles })
}

export function staffQuotes(status?: 'NEW' | 'QUOTED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED') {
  return db.quote.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { ...withFiles, customer: { select: { name: true, phone: true } } },
  })
}
