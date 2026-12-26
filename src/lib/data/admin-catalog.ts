// Staff edits to the catalogue (styles, fabrics, option prices, coupons) and enquiries. Each
// write checks the role (catalog.write / content.write) and adds an AuditLog row.
import { z } from 'zod'
import type { Prisma, StaffUser, Style } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { can, type Permission } from '@/lib/auth/permissions'
import { checkDesign } from '@/lib/data/studio'
import { GARMENT_TYPES } from '@/lib/domain/types'

export type AdminErrorCode = 'FORBIDDEN' | 'BAD_INPUT' | 'BAD_OPTIONS' | 'SLUG_TAKEN' | 'CODE_TAKEN' | 'NOT_FOUND' | 'FILE_NOT_ALLOWED'
type Failure = { ok: false; code: AdminErrorCode; errors?: Record<string, string> }

const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Lower-case letters, numbers and dashes').max(80)
const paise = z.number().int().min(0).max(100_000_000)
const optional = <T extends z.ZodTypeAny>(t: T) => t.optional().nullable()

const StyleInput = z.object({
  slug,
  name: z.string().trim().min(2).max(80),
  garmentType: z.enum(GARMENT_TYPES),
  occasions: z.array(z.string().trim().min(1).max(30)).max(10),
  description: z.string().trim().min(1).max(2000),
  stitchingPrice: paise.min(100),
  defaultFabricId: optional(z.string().max(40)),
  defaultOptions: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  makingDaysOverride: optional(z.number().int().min(1).max(180)),
  featured: z.boolean(),
  active: z.boolean(),
  seoTitle: optional(z.string().trim().max(70)),
  seoDescription: optional(z.string().trim().max(160)),
})

const FabricInput = z.object({
  slug,
  name: z.string().trim().min(2).max(80),
  type: z.enum(['RAW_SILK', 'BROCADE', 'VELVET', 'JACQUARD', 'SILK', 'COTTON_SILK', 'LINEN', 'SUITING', 'CHANDERI']),
  colourName: z.string().trim().min(1).max(40),
  colourHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  colourFamily: z.string().trim().min(1).max(30),
  texture: z.enum(['PLAIN', 'BROCADE', 'VELVET', 'JACQUARD', 'RAW_SILK', 'LINEN', 'SILK']),
  pricePerMetre: paise.min(100),
  stockCm: z.number().int().min(0).max(10_000_000),
  lowStockCm: z.number().int().min(0).max(10_000_000),
  garmentTypes: z.array(z.enum(GARMENT_TYPES)).min(1),
  swatchFileId: optional(z.string().max(40)),
  active: z.boolean(),
})

const OptionValueInput = z.object({
  label: z.string().trim().min(1).max(60),
  price: paise,
  extraDays: z.number().int().min(0).max(60),
  active: z.boolean(),
  sort: z.number().int().min(0).max(1000),
})

const CouponInput = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/, '3 to 20 letters or numbers'),
    kind: z.enum(['PERCENT', 'FLAT']),
    value: z.number().int().positive(),
    minOrder: paise,
    maxDiscount: optional(paise),
    startsAt: optional(z.date()),
    endsAt: optional(z.date()),
    usageLimit: optional(z.number().int().positive()),
    perCustomerLimit: optional(z.number().int().positive()),
    firstOrderOnly: z.boolean(),
    active: z.boolean(),
  })
  .refine((c) => c.kind !== 'PERCENT' || c.value <= 90, { path: ['value'], message: 'At most 90%' })
  .refine((c) => !c.startsAt || !c.endsAt || c.startsAt < c.endsAt, { path: ['endsAt'], message: 'Must be after the start' })

export type StyleInput = z.input<typeof StyleInput>
export type FabricInput = z.input<typeof FabricInput>
export type CouponInput = z.input<typeof CouponInput>

function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const issue of error.issues) errors[String(issue.path[0] ?? 'form')] ??= issue.message
  return errors
}

const isUnique = (e: unknown) => (e as { code?: string }).code === 'P2002'

/** A sample item staff edit becomes the shop's own: "Remove sample content" then leaves it. */
const OWN = { isSample: false } as const

async function audit(tx: Prisma.TransactionClient, staff: StaffUser, action: string, entity: string, entityId: string, before: unknown, after: unknown) {
  await tx.auditLog.create({
    data: {
      staffId: staff.id,
      action,
      entity,
      entityId,
      before: before === null ? undefined : (JSON.parse(JSON.stringify(before)) as Prisma.InputJsonValue),
      after: JSON.parse(JSON.stringify(after)) as Prisma.InputJsonValue,
    },
  })
}

function allowed(staff: StaffUser, permission: Permission): Failure | null {
  return can(staff.role, permission) ? null : { ok: false, code: 'FORBIDDEN' }
}

export async function saveStyle(staff: StaffUser, input: StyleInput, id?: string): Promise<{ ok: true; id: string } | Failure> {
  const denied = allowed(staff, 'catalog.write')
  if (denied) return denied
  const parsed = StyleInput.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT', errors: fieldErrors(parsed.error) }
  const s = parsed.data

  // The default choices must make a design the studio accepts (the same check as customers get).
  const [groups, fabric] = await Promise.all([
    db.optionGroup.findMany({ include: { values: true } }),
    s.defaultFabricId ? db.fabric.findUnique({ where: { id: s.defaultFabricId } }) : null,
  ])
  if (s.defaultFabricId && !fabric) return { ok: false, code: 'BAD_INPUT', errors: { defaultFabricId: 'Choose a fabric from the list.' } }
  const candidate = { ...s, active: true } as unknown as Style
  const errors = checkDesign(
    { garmentType: s.garmentType, styleSlug: s.slug, fabric: fabric ? { kind: 'SHOP', fabricId: fabric.id } : { kind: 'OWN' }, options: s.defaultOptions, addOns: [] },
    groups,
    candidate,
    fabric ? { ...fabric, active: true } : null,
  )
  if (Object.keys(errors).length > 0) return { ok: false, code: 'BAD_OPTIONS', errors }

  const data = {
    ...s,
    defaultFabricId: s.defaultFabricId ?? null,
    makingDaysOverride: s.makingDaysOverride ?? null,
    seoTitle: s.seoTitle || null,
    seoDescription: s.seoDescription || null,
  }
  try {
    return await db.$transaction(async (tx) => {
      if (id) {
        const before = await tx.style.findUnique({ where: { id } })
        if (!before) return { ok: false, code: 'NOT_FOUND' } as const
        await tx.style.update({ where: { id }, data: { ...data, ...OWN } })
        await audit(tx, staff, 'style.update', 'Style', id, before, data)
        return { ok: true, id } as const
      }
      const created = await tx.style.create({ data })
      await audit(tx, staff, 'style.create', 'Style', created.id, null, data)
      return { ok: true, id: created.id } as const
    })
  } catch (e) {
    if (isUnique(e)) return { ok: false, code: 'SLUG_TAKEN', errors: { slug: 'Another style uses this web address.' } }
    throw e
  }
}

/** Adds a staff-uploaded public photo to a style. */
export async function addStyleImage(staff: StaffUser, styleId: string, fileId: string, alt: string): Promise<{ ok: true } | Failure> {
  const denied = allowed(staff, 'catalog.write')
  if (denied) return denied
  const text = alt.trim().slice(0, 160)
  if (!text) return { ok: false, code: 'BAD_INPUT', errors: { alt: 'Describe the photo for people who can’t see it.' } }
  const file = await db.file.findFirst({ where: { id: fileId, visibility: 'PUBLIC', customerId: null, mime: { startsWith: 'image/' } } })
  if (!file) return { ok: false, code: 'FILE_NOT_ALLOWED' }
  return db.$transaction(async (tx) => {
    if (!(await tx.style.findUnique({ where: { id: styleId }, select: { id: true } }))) return { ok: false, code: 'NOT_FOUND' } as const
    const last = await tx.styleImage.aggregate({ where: { styleId }, _max: { sort: true } })
    const image = await tx.styleImage.create({ data: { styleId, fileId, alt: text, sort: (last._max.sort ?? -1) + 1 } })
    await tx.style.update({ where: { id: styleId }, data: OWN })
    await audit(tx, staff, 'style.image.add', 'Style', styleId, null, { imageId: image.id, fileId })
    return { ok: true } as const
  })
}

export async function removeStyleImage(staff: StaffUser, imageId: string): Promise<{ ok: true } | Failure> {
  const denied = allowed(staff, 'catalog.write')
  if (denied) return denied
  return db.$transaction(async (tx) => {
    const image = await tx.styleImage.findUnique({ where: { id: imageId } })
    if (!image) return { ok: false, code: 'NOT_FOUND' } as const
    await tx.styleImage.delete({ where: { id: imageId } })
    await tx.style.update({ where: { id: image.styleId }, data: OWN })
    await audit(tx, staff, 'style.image.remove', 'Style', image.styleId, image, { removed: imageId })
    return { ok: true } as const
  })
}

export async function saveFabric(staff: StaffUser, input: FabricInput, id?: string): Promise<{ ok: true; id: string } | Failure> {
  const denied = allowed(staff, 'catalog.write')
  if (denied) return denied
  const parsed = FabricInput.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT', errors: fieldErrors(parsed.error) }
  const data = { ...parsed.data, colourHex: parsed.data.colourHex.toUpperCase(), swatchFileId: parsed.data.swatchFileId ?? null }
  if (data.swatchFileId && !(await db.file.count({ where: { id: data.swatchFileId, visibility: 'PUBLIC', mime: { startsWith: 'image/' } } }))) {
    return { ok: false, code: 'FILE_NOT_ALLOWED' }
  }
  try {
    return await db.$transaction(async (tx) => {
      if (id) {
        const before = await tx.fabric.findUnique({ where: { id } })
        if (!before) return { ok: false, code: 'NOT_FOUND' } as const
        await tx.fabric.update({ where: { id }, data: { ...data, ...OWN } })
        await audit(tx, staff, 'fabric.update', 'Fabric', id, before, data)
        return { ok: true, id } as const
      }
      const created = await tx.fabric.create({ data })
      await audit(tx, staff, 'fabric.create', 'Fabric', created.id, null, data)
      return { ok: true, id: created.id } as const
    })
  } catch (e) {
    if (isUnique(e)) return { ok: false, code: 'SLUG_TAKEN', errors: { slug: 'Another fabric uses this web address.' } }
    throw e
  }
}

/** Edits an option's label, price, extra days, order or availability (new options need code). */
export async function saveOptionValue(staff: StaffUser, id: string, input: z.input<typeof OptionValueInput>): Promise<{ ok: true } | Failure> {
  const denied = allowed(staff, 'catalog.write')
  if (denied) return denied
  const parsed = OptionValueInput.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT', errors: fieldErrors(parsed.error) }
  return db.$transaction(async (tx) => {
    const before = await tx.optionValue.findUnique({ where: { id } })
    if (!before) return { ok: false, code: 'NOT_FOUND' } as const
    await tx.optionValue.update({ where: { id }, data: parsed.data })
    await audit(tx, staff, 'option.update', 'OptionValue', id, before, parsed.data)
    return { ok: true } as const
  })
}

export async function saveCoupon(staff: StaffUser, input: CouponInput, id?: string): Promise<{ ok: true; id: string } | Failure> {
  const denied = allowed(staff, 'catalog.write')
  if (denied) return denied
  const parsed = CouponInput.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT', errors: fieldErrors(parsed.error) }
  const c = parsed.data
  const data = {
    ...c,
    maxDiscount: c.kind === 'PERCENT' ? (c.maxDiscount ?? null) : null,
    startsAt: c.startsAt ?? null,
    endsAt: c.endsAt ?? null,
    usageLimit: c.usageLimit ?? null,
    perCustomerLimit: c.perCustomerLimit ?? null,
  }
  try {
    return await db.$transaction(async (tx) => {
      if (id) {
        const before = await tx.coupon.findUnique({ where: { id } })
        if (!before) return { ok: false, code: 'NOT_FOUND' } as const
        await tx.coupon.update({ where: { id }, data: { ...data, ...OWN } })
        await audit(tx, staff, 'coupon.update', 'Coupon', id, before, data)
        return { ok: true, id } as const
      }
      const created = await tx.coupon.create({ data })
      await audit(tx, staff, 'coupon.create', 'Coupon', created.id, null, data)
      return { ok: true, id: created.id } as const
    })
  } catch (e) {
    if (isUnique(e)) return { ok: false, code: 'CODE_TAKEN', errors: { code: 'Another coupon has this code.' } }
    throw e
  }
}

export async function setEnquiryStatus(staff: StaffUser, id: string, status: 'NEW' | 'DONE'): Promise<{ ok: true } | Failure> {
  const denied = allowed(staff, 'content.write')
  if (denied) return denied
  return db.$transaction(async (tx) => {
    const changed = await tx.enquiry.updateMany({ where: { id }, data: { status } })
    if (changed.count === 0) return { ok: false, code: 'NOT_FOUND' } as const
    await audit(tx, staff, 'enquiry.status', 'Enquiry', id, null, { status })
    return { ok: true } as const
  })
}

/** Fabrics at or under their low-stock mark (for the badge and the dashboard alert). */
export function lowStockFabrics() {
  return db.$queryRaw<{ id: string; name: string; stockCm: number; lowStockCm: number }[]>`
    SELECT "id", "name", "stockCm", "lowStockCm" FROM "Fabric"
    WHERE "active" AND "lowStockCm" > 0 AND "stockCm" < "lowStockCm" ORDER BY "name"`
}
