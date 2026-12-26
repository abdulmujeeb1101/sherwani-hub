// The customer's own account: measurements, addresses, wishlist, consent, store credit, and the
// privacy rights (download my data, delete my account) from design §5.9.
import { rm } from 'node:fs/promises'
import { cache } from 'react'
import { z } from 'zod'
import { Prisma, type Address, type ConsentKind, type MeasurementProfile } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import {
  MEASUREMENT_RANGES,
  STANDARD_SIZES,
  fromCm,
  isLengthField,
  toCm,
  validateMeasurements,
  type MeasurementField,
} from '@/lib/domain/measurements'
import { storagePath } from '@/lib/files'
import { normalizePhone } from '@/lib/phone'
import { COUNTRIES, FOREIGN_STATE_CODE, indianState } from '@/lib/places'

export const MAX_PROFILES = 20
export const MAX_ADDRESSES = 10

type Errors = Record<string, string>

function zodErrors(error: z.ZodError): Errors {
  const errors: Errors = {}
  for (const issue of error.issues) errors[String(issue.path.at(-1) ?? 'form')] ??= issue.message
  return errors
}

// ─── Measurements ─────────────────────────────────────────────────────────────

export const BODY_NOTES = {
  shoulderSlope: ['NORMAL', 'SLOPING', 'SQUARE'],
  posture: ['NORMAL', 'ERECT', 'STOOPED'],
  belly: ['FLAT', 'AVERAGE', 'PROMINENT'],
  fit: ['SLIM', 'REGULAR', 'RELAXED'],
} as const

const ProfileInput = z.object({
  id: z.string().max(40).optional(),
  name: z.string().trim().min(1, 'Give these measurements a name, e.g. Me').max(40),
  relation: z.string().trim().max(40).optional(),
  unit: z.enum(['in', 'cm']),
  /** In `unit` for lengths; kg and UK shoe size otherwise. */
  values: z.record(z.string(), z.number()),
  body: z
    .object({
      shoulderSlope: z.enum(BODY_NOTES.shoulderSlope).optional(),
      posture: z.enum(BODY_NOTES.posture).optional(),
      belly: z.enum(BODY_NOTES.belly).optional(),
      fit: z.enum(BODY_NOTES.fit).optional(),
    })
    .default({}),
  /** Customers can't mark their own measurements as taken at the shop. */
  source: z.enum(['ENTERED', 'STANDARD_SIZE', 'ESTIMATE']),
  standardSize: z.enum(STANDARD_SIZES).optional(),
})

export type SaveProfileResult = { ok: true; profile: MeasurementProfile } | { ok: false; errors: Errors }

const known = (field: string): field is MeasurementField => field in MEASUREMENT_RANGES

/** Same numbers, allowing for the rounding of a trip through inches. */
function sameValues(a: Prisma.JsonValue, b: Record<string, number>): boolean {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return false
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((k) => {
    const x = a[k]
    const y = b[k]
    return typeof x === 'number' && typeof y === 'number' && Math.abs(x - y) < 0.05
  })
}

export async function saveMeasurementProfile(customerId: string, input: unknown): Promise<SaveProfileResult> {
  const parsed = ProfileInput.safeParse(input)
  if (!parsed.success) return { ok: false, errors: zodErrors(parsed.error) }
  const p = parsed.data

  const values: Record<string, number> = {}
  for (const [field, v] of Object.entries(p.values)) values[field] = known(field) && isLengthField(field) ? toCm(v, p.unit) : v
  const errors = validateMeasurements(values)
  for (const field of Object.keys(errors)) {
    // Say the range in the customer's own unit.
    if (known(field) && isLengthField(field) && p.unit === 'in' && errors[field]?.startsWith('Should be')) {
      const [min, max] = MEASUREMENT_RANGES[field]
      errors[field] = `Should be between ${Math.round(fromCm(min, 'in'))} and ${Math.round(fromCm(max, 'in'))} inches`
    }
  }
  if (Object.keys(values).length === 0) errors.values = 'Enter at least one measurement.'
  if (p.source === 'STANDARD_SIZE' && !p.standardSize) errors.standardSize = 'Choose a size.'
  if (Object.keys(errors).length > 0) return { ok: false, errors }

  const data = {
    name: p.name,
    relation: p.relation || null,
    unit: p.unit,
    values,
    body: p.body,
    source: p.source,
    standardSize: p.source === 'STANDARD_SIZE' ? (p.standardSize ?? null) : null,
    verifiedAt: null,
    verifiedById: null,
  }

  if (p.id) {
    const existing = await db.measurementProfile.findFirst({ where: { id: p.id, customerId } })
    if (!existing) return { ok: false, errors: { form: 'These measurements could not be found.' } }
    // A new name or unit keeps the shop's check; new numbers need checking again.
    const unchanged = sameValues(existing.values, values) && JSON.stringify(existing.body) === JSON.stringify(p.body)
    const profile = await db.measurementProfile.update({
      where: { id: existing.id },
      data: unchanged ? { name: data.name, relation: data.relation, unit: data.unit } : data,
    })
    return { ok: true, profile }
  }

  if ((await db.measurementProfile.count({ where: { customerId } })) >= MAX_PROFILES) {
    return { ok: false, errors: { form: `You can keep up to ${MAX_PROFILES} sets of measurements.` } }
  }
  return { ok: true, profile: await db.measurementProfile.create({ data: { ...data, customerId } }) }
}

export async function deleteMeasurementProfile(customerId: string, id: string): Promise<boolean> {
  return (await db.measurementProfile.deleteMany({ where: { id, customerId } })).count > 0
}

/**
 * Measurements taken at the shop (cm), kept on the customer's account for the next order: the
 * profile with this name is updated (and marked as measured by the shop), or a new one is made.
 */
export async function keepShopMeasurements(customerId: string, name: string, values: Record<string, number>, staffId: string): Promise<void> {
  const verified = { values, source: 'SHOP_MEASURED' as const, verifiedAt: new Date(), verifiedById: staffId }
  const existing = await db.measurementProfile.findFirst({ where: { customerId, name }, select: { id: true } })
  if (existing) await db.measurementProfile.update({ where: { id: existing.id }, data: verified })
  else await db.measurementProfile.create({ data: { customerId, name, unit: 'cm', body: {}, ...verified } })
}

export function listMeasurementProfiles(customerId: string) {
  return db.measurementProfile.findMany({ where: { customerId }, orderBy: { updatedAt: 'desc' } })
}

// ─── Addresses ────────────────────────────────────────────────────────────────

const AddressInput = z.object({
  id: z.string().max(40).optional(),
  label: z.string().trim().max(30).default('Home'),
  name: z.string().trim().min(1, 'Enter the name').max(80),
  phone: z.string().trim().min(1, 'Enter a phone number').max(30),
  line1: z.string().trim().min(1, 'Enter the address').max(120),
  line2: z.string().trim().max(120).optional(),
  city: z.string().trim().min(1, 'Enter the city').max(60),
  /** India: the GST state code. */
  stateCode: z.string().trim().max(2).optional(),
  /** Abroad: the state, province or region, as written there. */
  state: z.string().trim().max(60).optional(),
  postalCode: z.string().trim().min(1, 'Enter the postal code').max(12),
  country: z.string().trim().default('IN'),
  isDefault: z.boolean().optional(),
})

export type SaveAddressResult = { ok: true; address: Address } | { ok: false; errors: Errors }

export async function saveAddress(customerId: string, input: unknown): Promise<SaveAddressResult> {
  const parsed = AddressInput.safeParse(input)
  if (!parsed.success) return { ok: false, errors: zodErrors(parsed.error) }
  const a = parsed.data
  const errors: Errors = {}

  const phone = normalizePhone(a.phone)
  if (!phone) errors.phone = 'Enter a 10-digit Indian mobile number, or the full number starting with +.'
  let state = a.state ?? ''
  let stateCode = FOREIGN_STATE_CODE
  if (a.country === 'IN') {
    const found = indianState(a.stateCode ?? '')
    if (found) {
      state = found.name
      stateCode = found.code
    } else errors.stateCode = 'Choose the state.'
    if (!/^\d{6}$/.test(a.postalCode)) errors.postalCode = 'Enter the 6-digit PIN code.'
  } else if (!COUNTRIES.some((c) => c.code === a.country)) errors.country = 'Choose the country.'
  if (Object.keys(errors).length > 0) return { ok: false, errors }

  const data = {
    label: a.label || 'Home',
    name: a.name,
    phone: phone!,
    line1: a.line1,
    line2: a.line2 || null,
    city: a.city,
    state,
    stateCode,
    postalCode: a.postalCode,
    country: a.country,
  }

  return db.$transaction(async (tx): Promise<SaveAddressResult> => {
    const count = await tx.address.count({ where: { customerId } })
    if (a.id) {
      const existing = await tx.address.findFirst({ where: { id: a.id, customerId } })
      if (!existing) return { ok: false, errors: { form: 'This address could not be found.' } }
    } else if (count >= MAX_ADDRESSES) {
      return { ok: false, errors: { form: `You can keep up to ${MAX_ADDRESSES} addresses.` } }
    }
    const makeDefault = a.isDefault === true || count === 0
    if (makeDefault) await tx.address.updateMany({ where: { customerId }, data: { isDefault: false } })
    const address = a.id
      ? await tx.address.update({ where: { id: a.id }, data: { ...data, ...(makeDefault ? { isDefault: true } : {}) } })
      : await tx.address.create({ data: { ...data, customerId, isDefault: makeDefault } })
    return { ok: true, address }
  })
}

export async function deleteAddress(customerId: string, id: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id, customerId } })
    if (!existing) return false
    await tx.address.delete({ where: { id } })
    if (existing.isDefault) {
      const next = await tx.address.findFirst({ where: { customerId }, orderBy: { id: 'desc' } })
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } })
    }
    return true
  })
}

export function listAddresses(customerId: string) {
  return db.address.findMany({ where: { customerId }, orderBy: [{ isDefault: 'desc' }, { label: 'asc' }] })
}

// ─── Contact details ──────────────────────────────────────────────────────────

const ContactInput = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80),
  email: z.union([z.literal(''), z.email('Enter a valid email, or leave it empty').max(120)]),
})

/** The name and email used on orders and invoices. An empty email clears it. */
export async function updateMyContact(customerId: string, input: unknown): Promise<{ ok: true } | { ok: false; errors: Errors }> {
  const parsed = ContactInput.safeParse(input)
  if (!parsed.success) return { ok: false, errors: zodErrors(parsed.error) }
  await db.customer.update({ where: { id: customerId }, data: { name: parsed.data.name, email: parsed.data.email || null } })
  return { ok: true }
}

// ─── Saved designs and orders ─────────────────────────────────────────────────

export function listSavedDesigns(customerId: string) {
  return db.savedDesign.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, take: 50 })
}

export async function deleteSavedDesign(customerId: string, id: string): Promise<boolean> {
  return (await db.savedDesign.deleteMany({ where: { id, customerId } })).count > 0
}

/** One of the customer's orders with its receipts, for the "thank you" page. */
export function getMyOrderSummary(customerId: string, number: string) {
  return db.order.findFirst({
    where: { number, customerId },
    include: { invoices: { where: { kind: 'RECEIPT' }, orderBy: { issuedAt: 'asc' }, select: { id: true, number: true } } },
  })
}

export function listMyOrders(customerId: string) {
  return db.order.findMany({
    where: { customerId },
    orderBy: { createdAt: 'desc' },
    take: 30,
    select: { number: true, status: true, total: true, amountPaid: true, createdAt: true, items: { select: { title: true } } },
  })
}

// ─── Wishlist, consent, store credit ──────────────────────────────────────────

/** Saves or removes a style. True when it is now saved. */
export async function toggleWishlist(customerId: string, styleId: string): Promise<boolean> {
  const removed = await db.wishlistItem.deleteMany({ where: { customerId, styleId } })
  if (removed.count > 0) return false
  const style = await db.style.findFirst({ where: { id: styleId, active: true }, select: { id: true } })
  if (!style) return false
  try {
    await db.wishlistItem.create({ data: { customerId, styleId } })
  } catch (e) {
    // Saved twice at the same moment: it is saved either way.
    if ((e as { code?: string }).code !== 'P2002') throw e
  }
  return true
}

/** The styles a customer has saved (cached per request). */
export const wishlistStyleIds = cache(async (customerId: string): Promise<string[]> => {
  const rows = await db.wishlistItem.findMany({ where: { customerId }, select: { styleId: true } })
  return rows.map((r) => r.styleId)
})

/** Records a consent change and updates the matching switch on the customer. */
export async function setConsent(customerId: string, kind: ConsentKind, granted: boolean, source: string): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.consentRecord.create({ data: { customerId, kind, granted, source } })
    if (kind === 'MARKETING_WHATSAPP') await tx.customer.update({ where: { id: customerId }, data: { marketingWhatsapp: granted } })
    if (kind === 'MARKETING_EMAIL') await tx.customer.update({ where: { id: customerId }, data: { marketingEmail: granted } })
  })
}

/** Store credit in paise (credits minus what was spent). */
export async function creditBalance(customerId: string): Promise<number> {
  const sum = await db.creditLedger.aggregate({ where: { customerId }, _sum: { amount: true } })
  return sum._sum.amount ?? 0
}

// ─── Privacy rights ───────────────────────────────────────────────────────────

/** Everything the shop holds about this customer, for "Download my data". */
export async function exportMyData(customerId: string) {
  const customer = await db.customer.findUniqueOrThrow({
    where: { id: customerId },
    select: {
      phone: true,
      name: true,
      email: true,
      referralCode: true,
      marketingWhatsapp: true,
      marketingEmail: true,
      createdAt: true,
      addresses: { select: { label: true, name: true, phone: true, line1: true, line2: true, city: true, state: true, postalCode: true, country: true } },
      measurementProfiles: { select: { name: true, relation: true, unit: true, values: true, body: true, source: true, standardSize: true, updatedAt: true } },
      savedDesigns: { select: { title: true, design: true, createdAt: true } },
      wishlist: { select: { createdAt: true, style: { select: { name: true } } } },
      cart: { select: { items: { select: { kind: true, design: true, personName: true, createdAt: true } } } },
      orders: {
        select: {
          number: true,
          status: true,
          fulfilment: true,
          address: true,
          eventDate: true,
          total: true,
          amountPaid: true,
          createdAt: true,
          items: { select: { title: true, personName: true, design: true, measurements: true, stage: true, lineTotal: true } },
          payments: { select: { purpose: true, method: true, amount: true, status: true, createdAt: true } },
          invoices: { select: { kind: true, number: true, issuedAt: true } },
        },
      },
      appointments: { select: { type: true, startsAt: true, status: true, notes: true } },
      quotes: { select: { description: true, budgetMin: true, budgetMax: true, eventDate: true, status: true, price: true, createdAt: true } },
      consents: { select: { kind: true, granted: true, source: true, createdAt: true } },
      credits: { select: { amount: true, reason: true, createdAt: true } },
      reviews: { select: { rating: true, title: true, body: true, status: true, createdAt: true } },
    },
  })
  return {
    exportedAt: new Date().toISOString(),
    notes: 'Amounts are in paise (₹1 = 100 paise). Measurements are in cm.',
    ...customer,
  }
}

/** Orders still being made or delivered. An account can't be deleted while it has any. */
const ACTIVE_ORDER_STATUSES = ['CONFIRMED', 'IN_PRODUCTION', 'READY', 'READY_FOR_PICKUP', 'DISPATCHED'] as const

export type DeleteAccountResult = { ok: true } | { ok: false; reason: 'ACTIVE_ORDERS' }

/**
 * "Delete my account": removes or anonymises personal data. Orders, their lines and invoices stay,
 * because the law requires them (without the phone in the order's delivery address); the phone
 * number is freed so it can sign up again. Messages to the customer keep only that they were sent.
 */
export async function deleteMyAccount(customerId: string): Promise<DeleteAccountResult> {
  if ((await db.order.count({ where: { customerId, status: { in: [...ACTIVE_ORDER_STATUSES] } } })) > 0) {
    return { ok: false, reason: 'ACTIVE_ORDERS' }
  }
  const me = await db.customer.findUnique({ where: { id: customerId }, select: { phone: true, email: true } })
  // Photos the customer uploaded (staff uploads, such as stage photos, are the shop's records).
  const photos = await db.file.findMany({ where: { customerId, staffId: null }, select: { id: true, visibility: true, key: true } })

  await db.$transaction(async (tx) => {
    // Messages to them, found by customer or by number/email (sign-in codes carry only the number).
    // Ones still waiting are not sent any more.
    const contacts = [me?.phone, me?.email].filter((c): c is string => Boolean(c))
    const theirs = { OR: [{ customerId }, { to: { in: contacts } }] }
    // Waiting and failed ones are never sent (a failed one could be retried by staff).
    await tx.notification.updateMany({ where: { ...theirs, status: { in: ['PENDING', 'FAILED'] } }, data: { status: 'SKIPPED', error: 'Account deleted' } })
    await tx.notification.updateMany({ where: theirs, data: { to: 'deleted', body: '', vars: {} } })
    if (me) await tx.otpCode.deleteMany({ where: { phone: me.phone } })
    for (const order of await tx.order.findMany({ where: { customerId }, select: { id: true, address: true } })) {
      if (!order.address || typeof order.address !== 'object' || Array.isArray(order.address) || !('phone' in order.address)) continue
      const withoutPhone: Record<string, unknown> = { ...order.address }
      delete withoutPhone.phone
      await tx.order.update({ where: { id: order.id }, data: { address: withoutPhone as Prisma.InputJsonObject } })
    }
    await tx.session.deleteMany({ where: { customerId } })
    await tx.measurementProfile.deleteMany({ where: { customerId } })
    await tx.savedDesign.deleteMany({ where: { customerId } })
    await tx.address.deleteMany({ where: { customerId } })
    await tx.wishlistItem.deleteMany({ where: { customerId } })
    await tx.cart.deleteMany({ where: { customerId } })
    await tx.quote.deleteMany({ where: { customerId } })
    await tx.file.deleteMany({ where: { id: { in: photos.map((p) => p.id) } } })
    await tx.appointment.updateMany({
      where: { customerId, status: 'BOOKED', startsAt: { gt: new Date() } },
      data: { status: 'CANCELLED' },
    })
    await tx.appointment.updateMany({ where: { customerId }, data: { name: 'Deleted customer', phone: 'deleted', notes: null, address: Prisma.DbNull } })
    await tx.customer.update({
      where: { id: customerId },
      data: {
        phone: `deleted:${customerId}`,
        name: null,
        email: null,
        notes: null,
        marketingWhatsapp: false,
        marketingEmail: false,
        deletedAt: new Date(),
      },
    })
  })
  // After the database change, so a failure here can't leave rows pointing at missing files.
  await Promise.all(photos.map((p) => rm(storagePath(p), { force: true }).catch(() => undefined)))
  return { ok: true }
}
