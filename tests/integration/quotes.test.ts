import { randomInt, randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Customer, StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { priceCart } from '@/lib/data/cart'
import { acceptQuote, answerQuote, declineQuote, expireQuotes, requestQuote } from '@/lib/data/quotes'
import { seed, STAFF_EMAILS } from '../../prisma/seed-data'

let sales: StaffUser
let tailor: StaffUser
let alice: Customer
let bob: Customer

const newCustomer = () => db.customer.create({ data: { phone: `+919${String(randomInt(0, 1e9)).padStart(9, '0')}`, referralCode: `Q${randomInt(0, 1e9)}` } })
const photo = (customerId: string | null, visibility: 'PRIVATE' | 'PUBLIC' = 'PRIVATE') =>
  db.file.create({ data: { key: `test/${randomUUID()}.jpg`, visibility, mime: 'image/jpeg', size: 1000, customerId } })

beforeAll(async () => {
  await seed(db, { log: () => {} })
  sales = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[1] } })
  tailor = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[2] } })
  alice = await newCustomer()
  bob = await newCustomer()
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

async function quoted(price = 4_500_000) {
  const r = await requestQuote(alice.id, { description: 'A sherwani like this one, in maroon', fileIds: [(await photo(alice.id)).id], garmentType: 'SHERWANI' })
  if (!r.ok) throw new Error(r.code)
  const a = await answerQuote(r.quoteId, { price, makingDays: 21, staffNote: 'Hand zardozi on the yoke' }, sales)
  if (!a.ok) throw new Error(a.code)
  return r.quoteId
}

describe('requestQuote', () => {
  it("keeps the customer's own private photos with the request", async () => {
    const files = [await photo(alice.id), await photo(alice.id)]
    const r = await requestQuote(alice.id, { description: 'Like this, for my brother', fileIds: files.map((f) => f.id), budgetMin: 2_000_000, budgetMax: 3_000_000 })
    if (!r.ok) throw new Error(r.code)
    const q = await db.quote.findUniqueOrThrow({ where: { id: r.quoteId }, include: { files: true } })
    expect(q).toMatchObject({ status: 'NEW', customerId: alice.id, budgetMin: 2_000_000, budgetMax: 3_000_000 })
    expect(q.files).toHaveLength(2)
  })

  it("rejects a file the customer doesn't own, a public file, and more than 5", async () => {
    expect(await requestQuote(alice.id, { description: 'Like this one', fileIds: [(await photo(bob.id)).id] })).toEqual({ ok: false, code: 'FILE_NOT_ALLOWED' })
    expect(await requestQuote(alice.id, { description: 'Like this one', fileIds: [(await photo(alice.id, 'PUBLIC')).id] })).toEqual({ ok: false, code: 'FILE_NOT_ALLOWED' })
    const six = await Promise.all(Array.from({ length: 6 }, () => photo(alice.id)))
    expect(await requestQuote(alice.id, { description: 'Like this one', fileIds: six.map((f) => f.id) })).toEqual({ ok: false, code: 'BAD_INPUT' })
  })
})

describe('answerQuote', () => {
  it('sets the price and validity and tells the customer; tailors may not', async () => {
    const r = await requestQuote(alice.id, { description: 'An indo-western like the photo', fileIds: [] })
    if (!r.ok) throw new Error(r.code)
    expect(await answerQuote(r.quoteId, { price: 3_000_000, makingDays: 14, staffNote: '' }, tailor)).toEqual({ ok: false, code: 'NOT_ALLOWED' })
    const before = Date.now()
    expect(await answerQuote(r.quoteId, { price: 3_000_000, makingDays: 14, staffNote: '' }, sales)).toEqual({ ok: true })
    const q = await db.quote.findUniqueOrThrow({ where: { id: r.quoteId } })
    expect(q).toMatchObject({ status: 'QUOTED', price: 3_000_000, makingDays: 14 })
    const days = (q.validUntil!.getTime() - before) / 86400_000
    expect(days).toBeGreaterThan(13.99)
    expect(days).toBeLessThan(14.01)
    const sent = await db.notification.findFirst({ where: { to: alice.phone, template: 'QUOTE_READY' }, orderBy: { createdAt: 'desc' } })
    expect(sent?.body).toContain('₹30,000')
    expect(sent?.body).toContain(`/quotes/${r.quoteId}`)
  })
})

describe('acceptQuote', () => {
  it("is NOT_FOUND for someone else's quote", async () => {
    expect(await acceptQuote(await quoted(), bob.id)).toEqual({ ok: false, code: 'NOT_FOUND' })
  })

  it('is EXPIRED once the quote has run out, and marks it expired', async () => {
    const id = await quoted()
    await db.quote.update({ where: { id }, data: { validUntil: new Date(Date.now() - 60_000) } })
    expect(await acceptQuote(id, alice.id)).toEqual({ ok: false, code: 'EXPIRED' })
    expect((await db.quote.findUniqueOrThrow({ where: { id } })).status).toBe('EXPIRED')
  })

  it("can't accept a quote that hasn't been answered or was declined", async () => {
    const r = await requestQuote(alice.id, { description: 'Not answered yet', fileIds: [] })
    if (!r.ok) throw new Error(r.code)
    expect(await acceptQuote(r.quoteId, alice.id)).toEqual({ ok: false, code: 'NOT_QUOTED' })
    const id = await quoted()
    expect(await declineQuote(id, alice.id)).toEqual({ ok: true })
    expect(await acceptQuote(id, alice.id)).toEqual({ ok: false, code: 'NOT_QUOTED' })
  })

  it('puts the quote in the cart at exactly the quoted price', async () => {
    const id = await quoted(4_567_800)
    const r = await acceptQuote(id, alice.id)
    if (!r.ok) throw new Error(r.code)
    expect((await db.quote.findUniqueOrThrow({ where: { id } })).status).toBe('ACCEPTED')
    const cart = await priceCart({ customerId: alice.id })
    const line = cart.items.find((i) => i.quoteId === id)
    expect(line?.price?.total).toBe(4_567_800)
    // Accepting again doesn't add it twice.
    const again = await acceptQuote(id, alice.id)
    expect(again).toEqual(r)
  })
})

describe('expireQuotes', () => {
  it('marks answered quotes past their date as expired, and leaves current ones', async () => {
    const old = await quoted()
    const current = await quoted()
    await db.quote.update({ where: { id: old }, data: { validUntil: new Date(Date.now() - 60_000) } })
    await expireQuotes()
    expect((await db.quote.findUniqueOrThrow({ where: { id: old } })).status).toBe('EXPIRED')
    expect((await db.quote.findUniqueOrThrow({ where: { id: current } })).status).toBe('QUOTED')
  })
})
