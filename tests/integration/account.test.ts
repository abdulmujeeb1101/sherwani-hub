import { randomUUID } from 'node:crypto'
import { NextRequest } from 'next/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { GET as exportRoute } from '@/app/api/account/export/route'
import { loginOrCreateCustomer } from '@/lib/auth/otp'
import { createSessionRecord } from '@/lib/auth/session'
import {
  creditBalance,
  deleteMeasurementProfile,
  deleteMyAccount,
  deleteSavedDesign,
  exportMyData,
  saveAddress,
  saveMeasurementProfile,
  setConsent,
  toggleWishlist,
  updateMyContact,
} from '@/lib/data/account'
import { saveDesignFor } from '@/lib/data/studio'
import { seed } from '../../prisma/seed-data'
import { newCustomer, newOrder, styleDesign } from './helpers'

beforeAll(async () => {
  await seed(db, { log: () => {} })
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

const profileInput = (values: Record<string, number>, unit: 'in' | 'cm' = 'cm') => ({
  name: 'Me',
  unit,
  values,
  body: { fit: 'REGULAR' },
  source: 'ENTERED',
})

describe('saveMeasurementProfile', () => {
  it('refuses a chest no person has', async () => {
    const customer = await newCustomer()
    const result = await saveMeasurementProfile(customer.id, profileInput({ chest: 300 }))
    expect(result).toMatchObject({ ok: false, errors: { chest: expect.any(String) } })
    expect(await db.measurementProfile.count({ where: { customerId: customer.id } })).toBe(0)
  })

  it('stores inches as cm, and gives the range in inches when it refuses', async () => {
    const customer = await newCustomer()
    const saved = await saveMeasurementProfile(customer.id, profileInput({ chest: 40, sleeve: 25 }, 'in'))
    if (!saved.ok) throw new Error(JSON.stringify(saved.errors))
    expect(saved.profile.values).toEqual({ chest: 101.6, sleeve: 63.5 })
    expect(saved.profile.unit).toBe('in')

    const tooBig = await saveMeasurementProfile(customer.id, profileInput({ chest: 80 }, 'in'))
    expect(tooBig).toMatchObject({ ok: false, errors: { chest: expect.stringMatching(/inches/) } })
  })

  it("never edits another customer's measurements", async () => {
    const [owner, other] = [await newCustomer(), await newCustomer()]
    const saved = await saveMeasurementProfile(owner.id, profileInput({ chest: 100 }))
    if (!saved.ok) throw new Error('could not save')
    const result = await saveMeasurementProfile(other.id, { ...profileInput({ chest: 120 }), id: saved.profile.id })
    expect(result.ok).toBe(false)
    expect(await deleteMeasurementProfile(other.id, saved.profile.id)).toBe(false)
    expect((await db.measurementProfile.findUniqueOrThrow({ where: { id: saved.profile.id } })).values).toEqual({ chest: 100 })
  })

  it('keeps the shop’s check when only the name changes, and drops it when the numbers change', async () => {
    const customer = await newCustomer()
    const saved = await saveMeasurementProfile(customer.id, profileInput({ chest: 96.5 }))
    if (!saved.ok) throw new Error('could not save')
    await db.measurementProfile.update({ where: { id: saved.profile.id }, data: { source: 'SHOP_MEASURED', verifiedAt: new Date() } })

    // 96.5 cm shows as 37.99 in; saving that back must still count as unchanged.
    const renamed = await saveMeasurementProfile(customer.id, { ...profileInput({ chest: 37.99 }, 'in'), id: saved.profile.id, name: 'Groom' })
    expect(renamed).toMatchObject({ ok: true, profile: { name: 'Groom', source: 'SHOP_MEASURED' } })

    const changed = await saveMeasurementProfile(customer.id, { ...profileInput({ chest: 99 }), id: saved.profile.id })
    expect(changed).toMatchObject({ ok: true, profile: { source: 'ENTERED', verifiedAt: null } })
  })
})

describe('exportMyData', () => {
  it("contains this customer's data and nobody else's", async () => {
    const [me, other] = [await newCustomer(), await newCustomer()]
    await saveMeasurementProfile(me.id, { ...profileInput({ chest: 100 }), name: 'Father' })
    await saveMeasurementProfile(other.id, { ...profileInput({ chest: 110 }), name: 'Somebody else' })
    await saveAddress(other.id, {
      label: 'Home',
      name: 'Other Person',
      phone: '9876501234',
      line1: '12 Secret Lane',
      city: 'Pune',
      stateCode: '27',
      postalCode: '411001',
      country: 'IN',
    })

    const text = JSON.stringify(await exportMyData(me.id))
    expect(text).toContain(me.phone)
    expect(text).toContain('Father')
    expect(text).not.toContain(other.phone)
    expect(text).not.toContain('Somebody else')
    expect(text).not.toContain('12 Secret Lane')
  })
})

describe('the data download', () => {
  it('needs a signed-in customer and sends only their data', async () => {
    const customer = await newCustomer()
    const ask = (cookie?: string) =>
      exportRoute(new NextRequest('http://localhost/api/account/export', { headers: cookie ? { cookie } : {} }))

    expect((await ask()).status).toBe(401)
    const { token } = await createSessionRecord('CUSTOMER', customer.id)
    const res = await ask(`sh_session=${token}`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toMatch(/attachment/)
    expect(((await res.json()) as { phone: string }).phone).toBe(customer.phone)
  })
})

describe('deleteSavedDesign', () => {
  it("only deletes the customer's own saved designs", async () => {
    const [owner, other] = [await newCustomer(), await newCustomer()]
    const saved = await saveDesignFor(owner.id, await styleDesign('white-linen-kurta'), 'Mine')
    if (!saved.ok) throw new Error('could not save')
    const row = await db.savedDesign.findUniqueOrThrow({ where: { shareToken: saved.shareToken } })
    expect(await deleteSavedDesign(other.id, row.id)).toBe(false)
    expect(await deleteSavedDesign(owner.id, row.id)).toBe(true)
    expect(await db.savedDesign.findUnique({ where: { id: row.id } })).toBeNull()
  })
})

describe('deleteMyAccount', () => {
  it('anonymises the customer, keeps orders and invoices, and frees the phone number', async () => {
    const customer = await newCustomer()
    await saveMeasurementProfile(customer.id, profileInput({ chest: 100 }))
    const order = await newOrder(customer.id, 'DELIVERED', ['DELIVERED'])
    const invoice = await db.invoice.create({
      data: { orderId: order.id, kind: 'TAX_INVOICE', number: `SH/TEST/${randomUUID()}`, financialYear: '2026-27', data: {} },
    })
    const photo = await db.file.create({
      data: { key: `private/test-${randomUUID()}.webp`, visibility: 'PRIVATE', mime: 'image/webp', size: 10, customerId: customer.id },
    })

    expect(await deleteMyAccount(customer.id)).toEqual({ ok: true })

    expect(await db.measurementProfile.count({ where: { customerId: customer.id } })).toBe(0)
    expect(await db.file.findUnique({ where: { id: photo.id } })).toBeNull()
    expect(await db.invoice.findUnique({ where: { id: invoice.id } })).not.toBeNull()
    expect(await db.order.findUnique({ where: { id: order.id } })).not.toBeNull()
    const gone = await db.customer.findUniqueOrThrow({ where: { id: customer.id } })
    expect(gone).toMatchObject({ phone: `deleted:${customer.id}`, name: null, email: null, marketingWhatsapp: false })
    expect(gone.deletedAt).not.toBeNull()

    const fresh = await loginOrCreateCustomer(customer.phone, { marketingWhatsapp: false })
    expect(fresh.id).not.toBe(customer.id)
  })

  it('also clears messages and sign-in codes for their number, and the phone kept on old orders', async () => {
    const customer = await newCustomer()
    const order = await newOrder(customer.id, 'COMPLETED', ['DELIVERED'])
    await db.order.update({
      where: { id: order.id },
      data: { address: { name: 'Ravi', phone: customer.phone, line1: '1 Road', city: 'Pune', state: 'Maharashtra', postalCode: '411001', country: 'IN' } },
    })
    // A sign-in code goes by phone only (no customer id); an order update carries both.
    await db.notification.create({ data: { channel: 'SMS', to: customer.phone, template: 'OTP', vars: { code: '123456' }, body: 'Your code is 123456' } })
    const update = await db.notification.create({
      data: { channel: 'WHATSAPP', to: customer.phone, template: 'DELIVERED', vars: { number: order.number }, body: 'Ravi, your order is delivered', customerId: customer.id },
    })
    const queued = await db.notification.create({
      data: { channel: 'WHATSAPP', to: customer.phone, template: 'BALANCE_LINK', vars: { number: order.number }, body: 'Pay here', customerId: customer.id, status: 'PENDING' },
    })
    // A failed one could otherwise be sent again by staff ("Retry"), with nothing left to fill it in.
    const failed = await db.notification.create({
      data: { channel: 'WHATSAPP', to: customer.phone, template: 'DELIVERED', vars: { number: order.number }, body: 'Delivered', customerId: customer.id, status: 'FAILED' },
    })
    const visit = await db.appointment.create({
      data: {
        customerId: customer.id,
        name: 'Ravi Kumar',
        phone: customer.phone,
        type: 'HOME_VISIT',
        startsAt: new Date(Date.now() - 7 * 86400_000),
        endsAt: new Date(Date.now() - 7 * 86400_000 + 1800_000),
        address: { line1: '4 Lake View', city: 'Hyderabad', pincode: '500001' },
        status: 'DONE',
      },
    })
    await db.otpCode.create({ data: { phone: customer.phone, purpose: 'LOGIN', codeHash: 'x', expiresAt: new Date(Date.now() + 60_000) } })

    expect(await deleteMyAccount(customer.id)).toEqual({ ok: true })

    expect(await db.otpCode.count({ where: { phone: customer.phone } })).toBe(0)
    expect(await db.notification.count({ where: { to: customer.phone } })).toBe(0)
    expect(await db.notification.findUniqueOrThrow({ where: { id: update.id } })).toMatchObject({ to: 'deleted', body: '', vars: {} })
    expect(await db.notification.findUniqueOrThrow({ where: { id: queued.id } })).toMatchObject({ status: 'SKIPPED' })
    expect(await db.notification.findUniqueOrThrow({ where: { id: failed.id } })).toMatchObject({ status: 'SKIPPED' })
    // The home-visit address goes too (appointments are kept, without personal details).
    expect(await db.appointment.findUniqueOrThrow({ where: { id: visit.id } })).toMatchObject({ address: null, name: 'Deleted customer', phone: 'deleted' })
    const kept = await db.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(kept.address).toMatchObject({ city: 'Pune', postalCode: '411001' })
    expect(JSON.stringify(kept.address)).not.toContain(customer.phone)
  })

  it('waits while an order is being made', async () => {
    const customer = await newCustomer()
    await newOrder(customer.id, 'IN_PRODUCTION', ['STITCHING'])
    expect(await deleteMyAccount(customer.id)).toEqual({ ok: false, reason: 'ACTIVE_ORDERS' })
    expect((await db.customer.findUniqueOrThrow({ where: { id: customer.id } })).deletedAt).toBeNull()
  })
})

describe('setConsent', () => {
  it('writes a record for every change and updates the switch', async () => {
    const customer = await newCustomer()
    await setConsent(customer.id, 'MARKETING_EMAIL', true, 'account')
    expect((await db.customer.findUniqueOrThrow({ where: { id: customer.id } })).marketingEmail).toBe(true)
    await setConsent(customer.id, 'MARKETING_EMAIL', false, 'account')
    expect((await db.customer.findUniqueOrThrow({ where: { id: customer.id } })).marketingEmail).toBe(false)
    const records = await db.consentRecord.findMany({ where: { customerId: customer.id }, orderBy: { createdAt: 'asc' } })
    expect(records.map((r) => [r.kind, r.granted, r.source])).toEqual([
      ['MARKETING_EMAIL', true, 'account'],
      ['MARKETING_EMAIL', false, 'account'],
    ])
  })
})

describe('toggleWishlist', () => {
  it('saves a style, then removes it', async () => {
    const customer = await newCustomer()
    const style = await db.style.findUniqueOrThrow({ where: { slug: 'white-linen-kurta' } })
    expect(await toggleWishlist(customer.id, style.id)).toBe(true)
    expect(await toggleWishlist(customer.id, style.id)).toBe(false)
    expect(await db.wishlistItem.count({ where: { customerId: customer.id } })).toBe(0)
  })
})

describe('saveAddress', () => {
  const home = { label: 'Home', name: 'Asif Khan', phone: '9876543210', line1: '4 MG Road', city: 'Bengaluru', postalCode: '560001', country: 'IN' }

  it('checks the state and PIN code, and keeps one default address', async () => {
    const customer = await newCustomer()
    expect(await saveAddress(customer.id, { ...home, stateCode: '99' })).toMatchObject({ ok: false, errors: { stateCode: expect.any(String) } })
    expect(await saveAddress(customer.id, { ...home, stateCode: '29', postalCode: '5600' })).toMatchObject({
      ok: false,
      errors: { postalCode: expect.any(String) },
    })

    const first = await saveAddress(customer.id, { ...home, stateCode: '29' })
    expect(first).toMatchObject({ ok: true, address: { state: 'Karnataka', stateCode: '29', phone: '+919876543210', isDefault: true } })
    await saveAddress(customer.id, { ...home, label: 'Work', stateCode: '29', isDefault: true })
    const defaults = await db.address.findMany({ where: { customerId: customer.id, isDefault: true } })
    expect(defaults.map((a) => a.label)).toEqual(['Work'])
  })

  it('takes an address abroad', async () => {
    const customer = await newCustomer()
    const result = await saveAddress(customer.id, { ...home, phone: '+14155550123', city: 'San Jose', state: 'California', postalCode: '95112', country: 'US' })
    expect(result).toMatchObject({ ok: true, address: { country: 'US', state: 'California' } })
  })
})

describe('updateMyContact', () => {
  it('saves the name and email, and refuses an email that is not one', async () => {
    const customer = await newCustomer()
    expect(await updateMyContact(customer.id, { name: '  Asif Khan ', email: 'asif@example.com' })).toEqual({ ok: true })
    expect(await db.customer.findUniqueOrThrow({ where: { id: customer.id } })).toMatchObject({ name: 'Asif Khan', email: 'asif@example.com' })
    expect(await updateMyContact(customer.id, { name: 'Asif', email: 'not-an-email' })).toMatchObject({ ok: false, errors: { email: expect.any(String) } })
    expect(await updateMyContact(customer.id, { name: ' ', email: '' })).toMatchObject({ ok: false, errors: { name: expect.any(String) } })
  })
})

describe('creditBalance', () => {
  it('adds up the store-credit ledger', async () => {
    const customer = await newCustomer()
    await db.creditLedger.createMany({
      data: [
        { customerId: customer.id, amount: 500000, reason: 'PRICE_DROP' },
        { customerId: customer.id, amount: -200000, reason: 'REDEEM' },
      ],
    })
    expect(await creditBalance(customer.id)).toBe(300000)
  })
})
