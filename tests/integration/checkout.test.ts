import { randomInt } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { saveAddress } from '@/lib/data/account'
import { addItem } from '@/lib/data/cart'
import { placeOrder, previewOrder, type CheckoutInput } from '@/lib/data/checkout'
import { addDays, istDate } from '@/lib/dates'
import { seed } from '../../prisma/seed-data'
import { customerWithQuote, newCustomer, styleDesign } from './helpers'

beforeAll(async () => {
  await seed(db, { log: () => {} })
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

const pickup: CheckoutInput = { fulfilment: 'PICKUP', rush: false }
const seqOf = (number: string) => Number(number.split('-').at(-1))

async function placed(customerId: string, input: CheckoutInput = pickup) {
  const result = await placeOrder(customerId, input)
  if (!result.ok) throw new Error(`expected an order, got ${result.code}`)
  return result
}

async function addressFor(customerId: string, extra: Record<string, string>) {
  const result = await saveAddress(customerId, {
    label: 'Home',
    name: 'Test Customer',
    phone: '9876543210',
    line1: '1 Test Road',
    city: 'Test City',
    postalCode: '400001',
    country: 'IN',
    ...extra,
  })
  if (!result.ok) throw new Error(JSON.stringify(result.errors))
  return result.address
}

describe('placeOrder', () => {
  it('asks for half now, rounded up to the rupee, and creates that payment', async () => {
    const { customer } = await customerWithQuote(2857500)
    const result = await placed(customer.id)

    expect(result.amountDue).toBe(1428800)
    expect(result.number).toMatch(/^SH-\d{4}-\d{5}$/)
    const payment = await db.payment.findUniqueOrThrow({ where: { id: result.paymentId! } })
    expect(payment).toMatchObject({ status: 'CREATED', amount: 1428800, purpose: 'ADVANCE', method: 'TEST', orderId: result.orderId })
    const order = await db.order.findUniqueOrThrow({ where: { id: result.orderId }, include: { items: true, lines: true } })
    expect(order).toMatchObject({ status: 'PENDING_PAYMENT', total: 2857500, advanceDue: 1428800, amountPaid: 0, advancePercent: 50 })
    expect(order.items).toHaveLength(1)
    expect(order.lines.reduce((s, l) => s + l.amount, 0)).toBe(2857500)
    const cart = await db.cart.findUnique({ where: { customerId: customer.id }, include: { items: true } })
    expect(cart?.items ?? []).toHaveLength(0)
  })

  it('numbers orders one after another', async () => {
    const [a, b] = [await customerWithQuote(200000), await customerWithQuote(200000)]
    const first = await placed(a.customer.id)
    const second = await placed(b.customer.id)
    expect(seqOf(second.number)).toBe(seqOf(first.number) + 1)
  })

  it('lets a limited coupon be used only once, even by two orders at the same moment', async () => {
    const coupon = await db.coupon.create({ data: { code: `ONCE${randomInt(1e9)}`, kind: 'FLAT', value: 50000, usageLimit: 1 } })
    const [a, b] = [await customerWithQuote(2000000), await customerWithQuote(2000000)]
    const results = await Promise.all([
      placeOrder(a.customer.id, { ...pickup, couponCode: coupon.code }),
      placeOrder(b.customer.id, { ...pickup, couponCode: coupon.code.toLowerCase() }),
    ])

    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(results.find((r) => !r.ok)).toMatchObject({ ok: false, code: 'COUPON_USED_UP' })
    expect(await db.couponRedemption.count({ where: { couponId: coupon.id } })).toBe(1)
    const winner = results.find((r) => r.ok)
    const order = await db.order.findUniqueOrThrow({ where: { id: winner!.ok ? winner!.orderId : '' } })
    expect(order).toMatchObject({ discountTotal: 50000, total: 1950000, couponId: coupon.id })
  })

  it('takes store credit first and asks only for the rest', async () => {
    const { customer } = await customerWithQuote(2857500)
    await db.creditLedger.create({ data: { customerId: customer.id, amount: 500000, reason: 'PRICE_DROP' } })

    const result = await placed(customer.id, { ...pickup, useCredit: true })

    expect(result.amountDue).toBe(928800)
    const payments = await db.payment.findMany({ where: { orderId: result.orderId }, orderBy: { createdAt: 'asc' } })
    expect(payments.map((p) => [p.method, p.status, p.amount])).toEqual([
      ['STORE_CREDIT', 'PAID', 500000],
      ['TEST', 'CREATED', 928800],
    ])
    const credit = await db.creditLedger.aggregate({ where: { customerId: customer.id }, _sum: { amount: true } })
    expect(credit._sum.amount).toBe(0)
    expect(await db.order.findUniqueOrThrow({ where: { id: result.orderId } })).toMatchObject({ amountPaid: 500000, status: 'PENDING_PAYMENT' })
  })

  it('confirms the order at once when store credit covers the advance', async () => {
    const { customer } = await customerWithQuote(2857500)
    await db.creditLedger.create({ data: { customerId: customer.id, amount: 2000000, reason: 'PRICE_DROP' } })

    const result = await placed(customer.id, { ...pickup, useCredit: true })

    expect(result).toMatchObject({ amountDue: 0, paymentId: null })
    expect(await db.order.findUniqueOrThrow({ where: { id: result.orderId } })).toMatchObject({ amountPaid: 1428800, status: 'CONFIRMED' })
    expect(await db.notification.count({ where: { orderId: result.orderId, template: 'ORDER_CONFIRMED' } })).toBe(1)
    const left = await db.creditLedger.aggregate({ where: { customerId: customer.id }, _sum: { amount: true } })
    expect(left._sum.amount).toBe(2000000 - 1428800)
  })

  it('adds delivery and charges IGST for another state', async () => {
    const { customer } = await customerWithQuote(1000000)
    const address = await addressFor(customer.id, { stateCode: '27' })

    const result = await placed(customer.id, { fulfilment: 'COURIER_IN', addressId: address.id, rush: false })

    const order = await db.order.findUniqueOrThrow({ where: { id: result.orderId }, include: { lines: true } })
    expect(order).toMatchObject({ shippingTotal: 25000, total: 1025000, deliveryStateCode: '27' })
    expect(order.address).toMatchObject({ line1: '1 Test Road', state: 'Maharashtra' })
    expect(order.lines.every((l) => l.cgst === 0 && l.sgst === 0)).toBe(true)
    expect(order.lines.some((l) => l.igst > 0)).toBe(true)
    expect(order.lines.map((l) => l.kind)).toContain('SHIPPING')
  })

  it('needs an address in the right country for courier', async () => {
    const { customer } = await customerWithQuote(1000000)
    expect(await placeOrder(customer.id, { fulfilment: 'COURIER_IN', rush: false })).toMatchObject({ ok: false, code: 'ADDRESS_REQUIRED' })
    const abroad = await saveAddress(customer.id, {
      label: 'US',
      name: 'Test',
      phone: '+14155550123',
      line1: '1 Main St',
      city: 'San Jose',
      state: 'California',
      postalCode: '95112',
      country: 'US',
    })
    if (!abroad.ok) throw new Error('could not save the address')
    expect(await placeOrder(customer.id, { fulfilment: 'COURIER_IN', addressId: abroad.address.id, rush: false })).toMatchObject({
      ok: false,
      code: 'ADDRESS_COUNTRY',
    })
    const other = await newCustomer()
    expect(await placeOrder(customer.id, { fulfilment: 'COURIER_INTL', addressId: (await addressFor(other.id, { stateCode: '29' })).id, rush: false })).toMatchObject({
      ok: false,
      code: 'ADDRESS_NOT_FOUND',
    })
  })

  it("refuses an event date that can't be met, and saves nothing", async () => {
    const { customer } = await customerWithQuote(1000000)
    const tomorrow = addDays(istDate(new Date()), 1)
    expect(await placeOrder(customer.id, { ...pickup, eventDate: tomorrow })).toMatchObject({ ok: false, code: 'DEADLINE_NOT_POSSIBLE' })
    expect(await db.order.count({ where: { customerId: customer.id } })).toBe(0)
  })

  it('refuses an empty cart, and a cart with an item that can no longer be made', async () => {
    const empty = await newCustomer()
    expect(await placeOrder(empty.id, pickup)).toMatchObject({ ok: false, code: 'EMPTY_CART' })

    const customer = await newCustomer()
    await addItem({ customerId: customer.id }, { kind: 'DESIGN', design: await styleDesign('emerald-zardosi-sherwani') })
    await db.fabric.update({ where: { slug: 'emerald-velvet' }, data: { active: false } })
    try {
      expect(await placeOrder(customer.id, pickup)).toMatchObject({ ok: false, code: 'ITEM_PROBLEM' })
    } finally {
      await db.fabric.update({ where: { slug: 'emerald-velvet' }, data: { active: true } })
    }
  })

  it('never orders the same quote twice', async () => {
    const { customer, quote } = await customerWithQuote(1000000)
    await placed(customer.id)
    expect(await addItem({ customerId: customer.id }, { kind: 'QUOTE', quoteId: quote.id })).toMatchObject({ ok: false, code: 'QUOTE_NOT_AVAILABLE' })

    // Even if it gets back into the cart some other way.
    const cart = await db.cart.upsert({ where: { customerId: customer.id }, create: { customerId: customer.id }, update: {} })
    await db.cartItem.create({ data: { cartId: cart.id, kind: 'QUOTE', quoteId: quote.id } })
    expect(await placeOrder(customer.id, pickup)).toMatchObject({ ok: false, code: 'ITEM_PROBLEM' })
  })

  it("keeps the item's own copy of the design and measurements", async () => {
    const customer = await newCustomer()
    const profile = await db.measurementProfile.create({
      data: { customerId: customer.id, name: 'Me', values: { chest: 100 }, body: {}, source: 'SHOP_MEASURED', verifiedAt: new Date() },
    })
    const design = await styleDesign('emerald-zardosi-sherwani')
    await addItem({ customerId: customer.id }, { kind: 'DESIGN', design, personName: 'Me', measurementProfileId: profile.id })

    const result = await placed(customer.id, { ...pickup, eventDate: addDays(istDate(new Date()), 90) })

    const [item] = await db.orderItem.findMany({ where: { orderId: result.orderId } })
    expect(item).toMatchObject({
      kind: 'DESIGN',
      garmentType: 'SHERWANI',
      title: 'Emerald Zardosi Sherwani',
      personName: 'Me',
      measurements: { chest: 100 },
      measurementStatus: 'CONFIRMED',
      stage: 'NEW',
      hasEmbroidery: true,
      lineTotal: 4190000,
    })
    expect(item?.design).toMatchObject({ styleSlug: 'emerald-zardosi-sherwani', options: design.options })
    expect(item?.dueDate).not.toBeNull()
    expect(await db.order.findUniqueOrThrow({ where: { id: result.orderId } })).toMatchObject({ deadlineStatus: 'SAFE' })

    // Changing the profile later doesn't change the order.
    await db.measurementProfile.update({ where: { id: profile.id }, data: { values: { chest: 120 } } })
    expect((await db.orderItem.findUniqueOrThrow({ where: { id: item!.id } })).measurements).toEqual({ chest: 100 })
  })
})

describe('previewOrder', () => {
  it('shows the totals the order will have, and saves nothing', async () => {
    const coupon = await db.coupon.create({ data: { code: `PCT${randomInt(1e9)}`, kind: 'PERCENT', value: 10, maxDiscount: 100000 } })
    const { customer } = await customerWithQuote(2000000)

    const preview = await previewOrder(customer.id, { ...pickup, couponCode: coupon.code })

    expect(preview).toMatchObject({ ok: true, totals: { subtotal: 2000000, discountTotal: 100000, total: 1900000, advanceDue: 950000 } })
    expect(await db.order.count({ where: { customerId: customer.id } })).toBe(0)
    expect(await previewOrder(customer.id, { ...pickup, couponCode: 'NO-SUCH-CODE' })).toMatchObject({ ok: false, code: 'COUPON_NOT_FOUND' })
  })
})
