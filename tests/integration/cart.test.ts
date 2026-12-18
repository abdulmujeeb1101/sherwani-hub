import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { addItem, getCart, mergeAnonCart, priceCart, removeItem } from '@/lib/data/cart'
import { seed } from '../../prisma/seed-data'
import { newCustomer, styleDesign } from './helpers'

const newAnonId = () => randomBytes(16).toString('base64url')
const DAY = 24 * 60 * 60_000

beforeAll(async () => {
  await seed(db, { log: () => {} })
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

describe('mergeAnonCart', () => {
  it('moves the anonymous cart into the customer cart at sign-in', async () => {
    const anonId = newAnonId()
    const customer = await newCustomer()
    expect(await addItem({ anonId }, { kind: 'DESIGN', design: await styleDesign('white-linen-kurta') })).toMatchObject({ ok: true })
    expect(
      await addItem({ customerId: customer.id }, { kind: 'DESIGN', design: await styleDesign('emerald-zardosi-sherwani'), personName: 'Me' }),
    ).toMatchObject({ ok: true })

    await mergeAnonCart(anonId, customer.id)

    expect((await getCart({ customerId: customer.id }))?.items).toHaveLength(2)
    expect(await getCart({ anonId })).toBeNull()
  })

  it('gives a customer with no cart the anonymous one', async () => {
    const anonId = newAnonId()
    const customer = await newCustomer()
    await addItem({ anonId }, { kind: 'DESIGN', design: await styleDesign('white-linen-kurta') })

    await mergeAnonCart(anonId, customer.id)

    expect((await getCart({ customerId: customer.id }))?.items).toHaveLength(1)
  })
})

describe('priceCart', () => {
  it('prices from current data: a fabric price change shows at once', async () => {
    const ref = { customerId: (await newCustomer()).id }
    await addItem(ref, { kind: 'DESIGN', design: await styleDesign('emerald-zardosi-sherwani') })
    expect((await priceCart(ref)).subtotal).toBe(4190000)

    const velvet = await db.fabric.findUniqueOrThrow({ where: { slug: 'emerald-velvet' } })
    await db.fabric.update({ where: { id: velvet.id }, data: { pricePerMetre: velvet.pricePerMetre + 10000 } })
    try {
      // 3.5 m (3 m for a sherwani + 0.5 m for ankle length) × ₹100 more = ₹350 more
      expect((await priceCart(ref)).subtotal).toBe(4190000 + 35000)
    } finally {
      await db.fabric.update({ where: { id: velvet.id }, data: { pricePerMetre: velvet.pricePerMetre } })
    }
  })

  it('adds the rush fee when the order is rushed', async () => {
    const ref = { customerId: (await newCustomer()).id }
    await addItem(ref, { kind: 'DESIGN', design: await styleDesign('emerald-zardosi-sherwani') })
    // ₹41,900 + 15% = ₹48,185
    expect((await priceCart(ref, { rush: true })).subtotal).toBe(4818500)
  })

  it("uses the chest from the outfit's measurement profile for the fabric size factor", async () => {
    const customer = await newCustomer()
    const profile = await db.measurementProfile.create({
      data: { customerId: customer.id, name: 'Me', values: { chest: 120 }, body: {}, source: 'ENTERED' },
    })
    const ref = { customerId: customer.id }
    await addItem(ref, { kind: 'DESIGN', design: await styleDesign('emerald-zardosi-sherwani'), measurementProfileId: profile.id })
    // Velvet ₹13,300 × 1.15 = ₹15,295, so ₹1,995 more
    expect((await priceCart(ref)).subtotal).toBe(4190000 + 199500)
  })

  it('flags an outfit whose fabric was switched off and leaves it out of the total', async () => {
    const ref = { customerId: (await newCustomer()).id }
    await addItem(ref, { kind: 'DESIGN', design: await styleDesign('emerald-zardosi-sherwani') })
    await addItem(ref, { kind: 'DESIGN', design: await styleDesign('white-linen-kurta') })

    await db.fabric.update({ where: { slug: 'emerald-velvet' }, data: { active: false } })
    try {
      const cart = await priceCart(ref)
      expect(cart.ok).toBe(false)
      const broken = cart.items.filter((i) => i.problem)
      expect(broken).toHaveLength(1)
      expect(broken[0]?.price).toBeNull()
      expect(cart.subtotal).toBe(577500)
    } finally {
      await db.fabric.update({ where: { slug: 'emerald-velvet' }, data: { active: true } })
    }
  })

  it('is empty, and not ready for checkout, with no cart', async () => {
    expect(await priceCart({ anonId: newAnonId() })).toMatchObject({ items: [], subtotal: 0, ok: false })
  })
})

describe('addItem', () => {
  it('refuses a design with choices that do not fit', async () => {
    const d = await styleDesign('emerald-zardosi-sherwani')
    const result = await addItem({ anonId: newAnonId() }, { kind: 'DESIGN', design: { ...d, options: { ...d.options, collar: 'NOTCH' } } })
    expect(result).toMatchObject({ ok: false, code: 'INVALID_DESIGN', errors: { collar: expect.any(String) } })
  })

  it('does not offer gift cards or swatch kits yet (round 2)', async () => {
    const ref = { anonId: newAnonId() }
    const giftCard = { amount: 500000, recipientName: 'Asif', recipientPhone: '+12025550199' }
    expect(await addItem(ref, { kind: 'GIFT_CARD', giftCard })).toMatchObject({ ok: false, code: 'NOT_OFFERED' })
    const fabricIds = (await db.fabric.findMany({ take: 7, select: { id: true } })).map((f) => f.id)
    expect(await addItem(ref, { kind: 'SWATCH_KIT', swatchFabricIds: fabricIds })).toMatchObject({ ok: false, code: 'NOT_OFFERED' })
    expect(await getCart(ref)).toBeNull()
  })

  it("refuses another customer's measurement profile", async () => {
    const [owner, other] = [await newCustomer(), await newCustomer()]
    const profile = await db.measurementProfile.create({
      data: { customerId: owner.id, name: 'Me', values: { chest: 100 }, body: {}, source: 'ENTERED' },
    })
    const result = await addItem(
      { customerId: other.id },
      { kind: 'DESIGN', design: await styleDesign('white-linen-kurta'), measurementProfileId: profile.id },
    )
    expect(result).toMatchObject({ ok: false, code: 'PROFILE_NOT_FOUND' })
  })

  it('takes an accepted quote at the quoted price, for its own customer only, once', async () => {
    const [owner, other] = [await newCustomer(), await newCustomer()]
    const quote = await db.quote.create({
      data: {
        customerId: owner.id,
        garmentType: 'SHERWANI',
        description: 'Like the photo, in maroon',
        status: 'ACCEPTED',
        price: 2500000,
        makingDays: 21,
        validUntil: new Date(Date.now() + DAY),
      },
    })
    const item = { kind: 'QUOTE' as const, quoteId: quote.id }
    expect(await addItem({ customerId: other.id }, item)).toMatchObject({ ok: false, code: 'QUOTE_NOT_AVAILABLE' })
    expect(await addItem({ anonId: newAnonId() }, item)).toMatchObject({ ok: false, code: 'QUOTE_NOT_AVAILABLE' })

    const first = await addItem({ customerId: owner.id }, item)
    expect(first).toMatchObject({ ok: true })
    expect(await addItem({ customerId: owner.id }, item)).toEqual(first)

    const cart = await priceCart({ customerId: owner.id })
    expect(cart.items).toHaveLength(1)
    expect(cart.subtotal).toBe(2500000)
  })

  it('refuses a quote that is not accepted yet or has expired', async () => {
    const customer = await newCustomer()
    const base = { customerId: customer.id, garmentType: 'SHERWANI' as const, description: 'x', price: 2500000, makingDays: 21 }
    const quoted = await db.quote.create({ data: { ...base, status: 'QUOTED', validUntil: new Date(Date.now() + DAY) } })
    const expired = await db.quote.create({ data: { ...base, status: 'ACCEPTED', validUntil: new Date(Date.now() - DAY) } })
    const ref = { customerId: customer.id }
    expect(await addItem(ref, { kind: 'QUOTE', quoteId: quoted.id })).toMatchObject({ ok: false, code: 'QUOTE_NOT_AVAILABLE' })
    expect(await addItem(ref, { kind: 'QUOTE', quoteId: expired.id })).toMatchObject({ ok: false, code: 'QUOTE_NOT_AVAILABLE' })
  })

  it('holds at most 20 items', async () => {
    const customer = await newCustomer()
    const cart = await db.cart.create({ data: { customerId: customer.id } })
    await db.cartItem.createMany({ data: Array.from({ length: 20 }, () => ({ cartId: cart.id, kind: 'DESIGN' as const, design: {} })) })
    const result = await addItem({ customerId: customer.id }, { kind: 'DESIGN', design: await styleDesign('white-linen-kurta') })
    expect(result).toMatchObject({ ok: false, code: 'CART_FULL' })
  })
})

describe('removeItem', () => {
  it("only removes items from the caller's own cart", async () => {
    const [owner, other] = [await newCustomer(), await newCustomer()]
    const added = await addItem({ customerId: owner.id }, { kind: 'DESIGN', design: await styleDesign('white-linen-kurta') })
    if (!added.ok) throw new Error('could not add the item')

    expect(await removeItem({ customerId: other.id }, added.itemId)).toBe(false)
    expect((await getCart({ customerId: owner.id }))?.items).toHaveLength(1)

    expect(await removeItem({ customerId: owner.id }, added.itemId)).toBe(true)
    expect((await getCart({ customerId: owner.id }))?.items).toHaveLength(0)
  })
})
