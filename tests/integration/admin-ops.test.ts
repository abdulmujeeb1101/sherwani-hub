import { randomInt } from 'node:crypto'
import { TOTP } from 'otpauth'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { createSessionRecord, findSession } from '@/lib/auth/session'
import { verifyStaffLogin } from '@/lib/auth/staff'
import { saveCustomerNotes } from '@/lib/data/admin-customers'
import { retryNotification } from '@/lib/data/admin-messages'
import { saveSettingsSection } from '@/lib/data/admin-settings'
import {
  changeOwnPassword,
  confirmTotp,
  createStaff,
  disableOwnTotp,
  resetTwoStepFromServer,
  setStaffActive,
  setStaffRole,
  startTotpSetup,
} from '@/lib/data/admin-staff'
import { dashboard } from '@/lib/data/dashboard'
import { addDays, istDate } from '@/lib/dates'
import { seed, STAFF_EMAILS } from '../../prisma/seed-data'
import { newCustomer, newOrder } from './helpers'

let owner: StaffUser
let sales: StaffUser
let tailor: StaffUser

beforeAll(async () => {
  await seed(db, { log: () => {} })
  owner = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[0] } })
  sales = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[1] } })
  tailor = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF_EMAILS[2] } })
}, 60_000)

afterAll(async () => {
  await db.setting.deleteMany({ where: { key: 'quotes' } })
  await db.$disconnect()
})

const email = () => `t29-${randomInt(0, 1e9)}@example.com`

describe('dashboard', () => {
  it('lists a late item, and counts new quotes and enquiries', async () => {
    const customer = await newCustomer()
    const order = await newOrder(customer.id, 'IN_PRODUCTION', ['STITCHING', 'READY'])
    const yesterday = new Date(`${addDays(istDate(new Date()), -1)}T00:00:00Z`)
    await db.orderItem.updateMany({ where: { orderId: order.id }, data: { dueDate: yesterday } })
    const before = await dashboard()
    await db.enquiry.create({ data: { name: 'Q', phone: '+919800000002', message: 'Hi' } })
    await db.quote.create({ data: { customerId: customer.id, description: 'Like this' } })

    const d = await dashboard()
    const late = d.lateItems.filter((i) => i.orderId === order.id)
    // Only the item still being stitched is late; the READY one is done.
    expect(late).toHaveLength(1)
    expect(late[0]).toMatchObject({ stage: 'STITCHING', number: order.number })
    expect(d.newQuotes).toBe(before.newQuotes + 1)
    expect(d.newEnquiries).toBe(before.newEnquiries + 1)
  })
})

describe('settings', () => {
  it('only the owner can change settings; bad values are refused and nothing is stored', async () => {
    expect(await saveSettingsSection(sales, 'quotes', { validDays: 21 })).toEqual({ ok: false, code: 'FORBIDDEN' })
    const bad = await saveSettingsSection(owner, 'quotes', { validDays: 0 })
    expect(bad).toMatchObject({ ok: false, code: 'INVALID' })
    expect(await db.setting.count({ where: { key: 'quotes' } })).toBe(0)
    expect(await saveSettingsSection(owner, 'quotes', { validDays: 21 })).toEqual({ ok: true })
    expect((await db.setting.findUniqueOrThrow({ where: { key: 'quotes' } })).value).toEqual({ validDays: 21 })
    expect(await db.auditLog.count({ where: { entity: 'Setting', entityId: 'quotes', staffId: owner.id } })).toBe(1)
  })
})

describe('staff accounts', () => {
  it('lets the owner add staff with a one-time password; others may not', async () => {
    expect(await createStaff(sales, { name: 'X', email: email(), role: 'SALES' })).toEqual({ ok: false, code: 'FORBIDDEN' })
    const address = email()
    const r = await createStaff(owner, { name: 'New Tailor', email: address, role: 'TAILOR' })
    if (!r.ok) throw new Error(r.code)
    expect(r.password.length).toBeGreaterThanOrEqual(12)
    expect((await verifyStaffLogin(address, r.password, undefined)).ok).toBe(true)
    expect(await createStaff(owner, { name: 'Again', email: address, role: 'TAILOR' })).toEqual({ ok: false, code: 'EMAIL_TAKEN' })
  })

  it("never removes the last owner, and signing someone out happens when they're deactivated", async () => {
    expect(await setStaffRole(owner, owner.id, 'SALES')).toEqual({ ok: false, code: 'LAST_OWNER' })
    expect(await setStaffActive(owner, owner.id, false)).toEqual({ ok: false, code: 'SELF' })
    const r = await createStaff(owner, { name: 'Temp', email: email(), role: 'SALES' })
    if (!r.ok) throw new Error(r.code)
    await db.session.create({ data: { kind: 'STAFF', staffId: r.id, tokenHash: `t29-${randomInt(0, 1e9)}`, expiresAt: new Date(Date.now() + 3600_000) } })
    expect(await setStaffActive(owner, r.id, false)).toEqual({ ok: true })
    expect(await db.session.count({ where: { staffId: r.id } })).toBe(0)
    expect(await db.auditLog.count({ where: { entity: 'StaffUser', entityId: r.id } })).toBe(2)
  })

  it('turns on 2-step sign-in only with a correct code', async () => {
    const r = await createStaff(owner, { name: 'Totp', email: email(), role: 'SALES' })
    if (!r.ok) throw new Error(r.code)
    const staff = await db.staffUser.findUniqueOrThrow({ where: { id: r.id } })
    const setup = await startTotpSetup(staff)
    expect(setup.uri).toMatch(/^otpauth:\/\/totp\//)
    expect(setup.qrSvg).toContain('<svg')
    expect(await confirmTotp(staff, setup.secret, '000000')).toEqual({ ok: false, code: 'WRONG_CODE' })
    const code = new TOTP({ secret: setup.secret }).generate()
    expect(await confirmTotp(staff, setup.secret, code)).toEqual({ ok: true })
    expect((await verifyStaffLogin(staff.email, r.password, undefined)).ok).toBe(false)
  })

  it('an owner in production cannot switch their 2-step sign-in off', async () => {
    const r = await createStaff(owner, { name: 'Second owner', email: email(), role: 'OWNER' })
    if (!r.ok) throw new Error(r.code)
    const staff = await db.staffUser.findUniqueOrThrow({ where: { id: r.id } })
    const { secret } = await startTotpSetup(staff)
    await confirmTotp(staff, secret, new TOTP({ secret }).generate())
    const me = await db.staffUser.findUniqueOrThrow({ where: { id: r.id } })
    vi.stubEnv('NODE_ENV', 'production')
    try {
      expect(await disableOwnTotp(me, new TOTP({ secret }).generate())).toEqual({ ok: false, code: 'TWO_STEP_REQUIRED' })
    } finally {
      vi.unstubAllEnvs()
    }
    expect((await db.staffUser.findUniqueOrThrow({ where: { id: r.id } })).totpSecret).toBe(secret)
  })

  it('whoever runs the server can reset a lost 2-step phone, even for the only owner', async () => {
    const r = await createStaff(owner, { name: 'Lost phone', email: email(), role: 'OWNER' })
    if (!r.ok) throw new Error(r.code)
    const staff = await db.staffUser.findUniqueOrThrow({ where: { id: r.id } })
    const { secret } = await startTotpSetup(staff)
    await confirmTotp(staff, secret, new TOTP({ secret }).generate())
    await createSessionRecord('STAFF', staff.id)

    expect(await resetTwoStepFromServer(staff.email.toUpperCase())).toEqual({ ok: true, name: 'Lost phone' })
    expect((await db.staffUser.findUniqueOrThrow({ where: { id: staff.id } })).totpSecret).toBeNull()
    expect(await db.session.count({ where: { staffId: staff.id } })).toBe(0)
    expect(await db.auditLog.count({ where: { entityId: staff.id, action: 'staff.totp_reset_server' } })).toBe(1)
    expect(await resetTwoStepFromServer('nobody@example.com')).toEqual({ ok: false, code: 'NOT_FOUND' })
  })

  it('changing your password signs you out everywhere else', async () => {
    const r = await createStaff(owner, { name: 'Moves around', email: email(), role: 'SALES' })
    if (!r.ok) throw new Error(r.code)
    const staff = await db.staffUser.findUniqueOrThrow({ where: { id: r.id } })
    const here = await createSessionRecord('STAFF', staff.id)
    const phone = await createSessionRecord('STAFF', staff.id)
    expect(await changeOwnPassword(staff, r.password, 'a much longer password', { keepToken: here.token })).toEqual({ ok: true })
    expect(await findSession('STAFF', here.token)).not.toBeNull()
    expect(await findSession('STAFF', phone.token)).toBeNull()
  })
})

describe('messages and customers', () => {
  it('sends a failed message again; tailors may not', async () => {
    const failed = await db.notification.create({
      data: { channel: 'SMS', to: '+919800000003', template: 'OTP', vars: {}, body: 'x', status: 'FAILED', attempts: 4, error: 'down' },
    })
    expect(await retryNotification(tailor, failed.id)).toEqual({ ok: false, code: 'FORBIDDEN' })
    expect(await retryNotification(sales, failed.id)).toEqual({ ok: true })
    expect(await db.notification.findUniqueOrThrow({ where: { id: failed.id } })).toMatchObject({ status: 'PENDING', attempts: 0, error: null })
    expect(await retryNotification(sales, failed.id)).toEqual({ ok: false, code: 'NOT_FAILED' })
  })

  it('keeps staff notes on a customer, with an audit row', async () => {
    const customer = await newCustomer()
    expect(await saveCustomerNotes(tailor, customer.id, 'x')).toEqual({ ok: false, code: 'FORBIDDEN' })
    expect(await saveCustomerNotes(sales, customer.id, 'Prefers WhatsApp after 6 pm')).toEqual({ ok: true })
    expect((await db.customer.findUniqueOrThrow({ where: { id: customer.id } })).notes).toBe('Prefers WhatsApp after 6 pm')
    expect(await db.auditLog.count({ where: { entity: 'Customer', entityId: customer.id } })).toBe(1)
  })
})
