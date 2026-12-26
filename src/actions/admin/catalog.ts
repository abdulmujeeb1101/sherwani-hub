'use server'
// Staff forms for the catalogue: styles (and their photos), fabrics, option prices, coupons, and
// the owner's "Remove sample content". The services check the role and write the audit log.
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ActionState } from '@/actions/admin/orders'
import { requireStaff } from '@/lib/auth/session'
import {
  addStyleImage,
  removeStyleImage,
  saveCoupon,
  saveFabric,
  saveOptionValue,
  saveStyle,
  type AdminErrorCode,
  type CouponInput,
  type FabricInput,
  type StyleInput,
} from '@/lib/data/admin-catalog'
import { db } from '@/lib/db'
import { removeSampleContent } from '@/lib/data/sample-content'

const MESSAGES: Record<AdminErrorCode, string> = {
  FORBIDDEN: "Your role can't change this.",
  BAD_INPUT: 'Please check the details.',
  BAD_OPTIONS: 'Some default choices don’t fit this garment.',
  SLUG_TAKEN: 'Another item already uses this web address.',
  CODE_TAKEN: 'Another coupon already has this code.',
  NOT_FOUND: 'It no longer exists.',
  FILE_NOT_ALLOWED: 'That photo could not be used. Please upload it again.',
}

function explain(r: { code: AdminErrorCode; errors?: Record<string, string> }): ActionState {
  const first = r.errors && Object.entries(r.errors)[0]
  return { error: first ? `${MESSAGES[r.code]} (${first[0]}: ${first[1]})` : MESSAGES[r.code] }
}

const str = (f: FormData, k: string) => {
  const v = f.get(k)
  return typeof v === 'string' ? v.trim() : ''
}
const opt = (f: FormData, k: string) => str(f, k) || null
const num = (f: FormData, k: string) => (str(f, k) === '' ? NaN : Number(str(f, k)))
const optNum = (f: FormData, k: string) => (str(f, k) === '' ? null : Number(str(f, k)))
const rupees = (f: FormData, k: string) => Math.round(num(f, k) * 100)
const optRupees = (f: FormData, k: string) => (str(f, k) === '' ? null : Math.round(Number(str(f, k)) * 100))
// A checkbox counts as ticked when it is sent at all (its value is only there to make its id unique).
const bool = (f: FormData, k: string) => f.has(k)

function styleFrom(form: FormData, garmentType: string): StyleInput {
  // Option fields are named opt_<group>; multi-choice groups send several values.
  const defaultOptions: Record<string, string | string[]> = {}
  const multi = new Set(form.getAll('multi').map(String))
  for (const key of new Set([...form.keys()].filter((k) => k.startsWith('opt_')))) {
    const code = key.slice(4)
    const values = form.getAll(key).map(String).filter(Boolean)
    if (multi.has(code)) defaultOptions[code] = values
    else if (values[0]) defaultOptions[code] = values[0]
  }
  return {
    slug: str(form, 'slug'),
    name: str(form, 'name'),
    garmentType: garmentType as StyleInput['garmentType'],
    occasions: str(form, 'occasions')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    description: str(form, 'description'),
    stitchingPrice: rupees(form, 'stitchingRupees'),
    defaultFabricId: opt(form, 'defaultFabricId'),
    defaultOptions,
    makingDaysOverride: optNum(form, 'makingDaysOverride'),
    featured: bool(form, 'featured'),
    active: bool(form, 'active'),
    seoTitle: opt(form, 'seoTitle'),
    seoDescription: opt(form, 'seoDescription'),
  }
}

function touchCatalog() {
  revalidatePath('/', 'layout')
}

export async function saveStyleAction(id: string | null, garmentType: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const r = await saveStyle(staff, styleFrom(form, garmentType), id ?? undefined)
  if (!r.ok) return explain(r)
  touchCatalog()
  if (!id) redirect(`/admin/styles/${r.id}`)
  return { ok: 'Saved.' }
}

export async function addStyleImageAction(styleId: string, fileId: string, alt: string): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const r = await addStyleImage(staff, styleId, fileId, alt)
  if (!r.ok) return explain(r)
  touchCatalog()
  return { ok: 'Photo added.' }
}

export async function removeStyleImageAction(imageId: string): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const r = await removeStyleImage(staff, imageId)
  if (!r.ok) return explain(r)
  touchCatalog()
  return { ok: 'Photo removed.' }
}

export async function saveFabricAction(id: string | null, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const input: FabricInput = {
    slug: str(form, 'slug'),
    name: str(form, 'name'),
    type: str(form, 'type') as FabricInput['type'],
    colourName: str(form, 'colourName'),
    colourHex: str(form, 'colourHex'),
    colourFamily: str(form, 'colourFamily').toLowerCase(),
    texture: str(form, 'texture') as FabricInput['texture'],
    pricePerMetre: rupees(form, 'rupeesPerMetre'),
    stockCm: Math.round(num(form, 'stockMetres') * 100),
    lowStockCm: Math.round(num(form, 'lowStockMetres') * 100),
    garmentTypes: form.getAll('garmentTypes').map(String) as FabricInput['garmentTypes'],
    active: bool(form, 'active'),
  }
  if (id) {
    // Keep the existing swatch photo; it isn't edited on this form.
    const current = await db.fabric.findUnique({ where: { id }, select: { swatchFileId: true } })
    input.swatchFileId = current?.swatchFileId ?? null
  }
  const r = await saveFabric(staff, input, id ?? undefined)
  if (!r.ok) return explain(r)
  touchCatalog()
  if (!id) redirect(`/admin/fabrics/${r.id}`)
  return { ok: 'Saved.' }
}

export async function saveOptionValueAction(id: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  // Every row of the options page is its own form; field names carry the value's id so the
  // page's ids stay unique.
  const field = (name: string) => `${name}-${id}`
  const r = await saveOptionValue(staff, id, {
    label: str(form, field('label')),
    price: rupees(form, field('rupees')),
    extraDays: num(form, field('extraDays')),
    sort: num(form, field('sort')),
    active: bool(form, 'active'),
  })
  if (!r.ok) return explain(r)
  touchCatalog()
  return { ok: 'Saved.' }
}

const istDateTime = (v: string | null) => (v ? new Date(`${v}T00:00:00+05:30`) : null)

export async function saveCouponAction(id: string | null, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const kind = str(form, 'kind') as CouponInput['kind']
  const endsOn = opt(form, 'endsOn')
  const input: CouponInput = {
    code: str(form, 'code'),
    kind,
    value: kind === 'FLAT' ? rupees(form, 'value') : num(form, 'value'),
    minOrder: str(form, 'minOrderRupees') === '' ? 0 : rupees(form, 'minOrderRupees'),
    maxDiscount: optRupees(form, 'maxDiscountRupees'),
    startsAt: istDateTime(opt(form, 'startsOn')),
    // The end date is inclusive: the coupon works until midnight at the end of that day.
    endsAt: endsOn ? new Date(istDateTime(endsOn)!.getTime() + 86400_000) : null,
    usageLimit: optNum(form, 'usageLimit'),
    perCustomerLimit: optNum(form, 'perCustomerLimit'),
    firstOrderOnly: bool(form, 'firstOrderOnly'),
    active: bool(form, 'active'),
  }
  const r = await saveCoupon(staff, input, id ?? undefined)
  if (!r.ok) return explain(r)
  revalidatePath('/admin/coupons')
  if (!id) redirect(`/admin/coupons/${r.id}`)
  return { ok: 'Saved.' }
}

export async function removeSampleContentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER')
  if (str(form, 'confirm').toUpperCase() !== 'REMOVE') return { error: 'Type REMOVE to confirm.' }
  const r = await removeSampleContent(staff)
  if (!r.ok) return { error: MESSAGES.FORBIDDEN }
  touchCatalog()
  const n = r.removed
  return {
    ok:
      `Removed ${n.styles} styles, ${n.fabrics} fabrics, ${n.coupons} coupons, ${n.orders} demo orders and ${n.customers} demo customers, ` +
      `plus sample reviews, gallery, blog and FAQ.` +
      (r.keptCustomers ? ` ${r.keptCustomers} demo customer(s) were kept because they have real orders.` : '') +
      (r.kept.styles + r.kept.fabrics + r.kept.coupons > 0
        ? ` Real orders use ${r.kept.styles} sample style(s), ${r.kept.fabrics} fabric(s) and ${r.kept.coupons} coupon(s): those were kept but switched off.`
        : ''),
  }
}
