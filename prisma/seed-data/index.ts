// Fills the database with the sample catalogue, content and demo data. Safe to run again: rows
// are matched by slug, code, email or number, so a second run changes nothing.
import { randomBytes } from 'node:crypto'
import type { AppointmentType, Prisma, PrismaClient, StaffRole } from '@/generated/prisma/client'
import { addDays, istDate, istStartOfDay } from '@/lib/dates'
import { standardSize } from '@/lib/domain/measurements'
import { priceItem, type PricedValue } from '@/lib/domain/pricing'
import { deriveOrderStatus, nextStages, type Stage } from '@/lib/domain/stages'
import { computeOrderTotals } from '@/lib/domain/totals'
import type { DesignConfig, GarmentType, TaxClass } from '@/lib/domain/types'
import { hashPassword } from '@/lib/auth/staff'
import { SettingsSchema } from '@/lib/settings-schema'
import { BLOG_POSTS, COUPONS, FAQS, GALLERY, REVIEWS } from './content'
import { DEMO_CUSTOMERS, DEMO_ORDERS, DEMO_QUOTE } from './demo'
import { FABRICS, garmentsFor, textureOf } from './fabrics'
import { OPTION_GROUPS } from './options'
import { STYLES } from './styles'

export { DEMO_PHONES } from './demo'

const STAFF: { email: string; name: string; role: StaffRole }[] = [
  { email: 'owner@sherwanihub.local', name: 'Shop Owner (demo)', role: 'OWNER' },
  { email: 'sales@sherwanihub.local', name: 'Sales Desk (demo)', role: 'SALES' },
  { email: 'tailor@sherwanihub.local', name: 'Master Tailor (demo)', role: 'TAILOR' },
]
export const STAFF_EMAILS = STAFF.map((s) => s.email)

const SEED_NOTE = 'seed:demo — sample data, removed by "Remove sample content"'
const settings = SettingsSchema.parse({})
const dateOnly = (dateStr: string) => new Date(`${dateStr}T00:00:00Z`)

export type SeedOptions = {
  /** Called once per staff account created in this run, with its new random password. */
  onStaffCreated?: (email: string, password: string, role: StaffRole) => void
  log?: (message: string) => void
  /**
   * Leave styles, fabrics and coupons the shop has made its own (isSample = false: edited in the
   * admin, or kept by "Remove sample content") exactly as they are. `npx prisma db seed` sets
   * this; the tests leave it off, to put the whole sample catalogue back after changing it.
   */
  keepShopEdits?: boolean
}

/** True once the owner has used "Remove sample content": the seed then must not add it back. */
export async function sampleContentRemoved(db: PrismaClient): Promise<boolean> {
  return (await db.auditLog.count({ where: { action: 'sample.remove' } })) > 0
}

export async function seed(db: PrismaClient, opts: SeedOptions = {}): Promise<void> {
  const log = opts.log ?? (() => {})

  // ── Studio options ──────────────────────────────────────────────────────────
  for (const [sort, g] of OPTION_GROUPS.entries()) {
    const fields = {
      name: g.name,
      step: g.step,
      garmentTypes: g.garmentTypes,
      multi: Boolean(g.multi),
      required: Boolean(g.required),
      sort,
      helpText: g.helpText ?? null,
    }
    const group = await db.optionGroup.upsert({ where: { code: g.code }, create: { code: g.code, ...fields }, update: fields })
    for (const [vSort, v] of g.values.entries()) {
      const vFields = {
        label: v.label,
        price: v.price ?? 0,
        extraDays: v.extraDays ?? 0,
        renderKey: v.code,
        taxClass: v.taxClass ?? null,
        garmentTypes: v.garmentTypes ?? [],
        keywords: v.keywords ?? [],
        sort: vSort,
      }
      await db.optionValue.upsert({
        where: { groupId_code: { groupId: group.id, code: v.code } },
        create: { groupId: group.id, code: v.code, ...vFields },
        update: vFields,
      })
    }
  }
  log(`Studio options: ${OPTION_GROUPS.length} groups`)

  // ── Fabrics and styles ──────────────────────────────────────────────────────
  // With keepShopEdits, a row the shop made its own is skipped (only pristine samples are reset).
  const shopOwns = async (row: Promise<{ isSample: boolean } | null>) => Boolean(opts.keepShopEdits) && (await row)?.isSample === false
  for (const fab of FABRICS) {
    if (await shopOwns(db.fabric.findUnique({ where: { slug: fab.slug }, select: { isSample: true } }))) continue
    const fields = {
      name: fab.name,
      type: fab.type,
      colourName: fab.colourName,
      colourHex: fab.colourHex,
      colourFamily: fab.colourFamily,
      texture: textureOf(fab.type),
      pricePerMetre: fab.pricePerMetre,
      stockCm: fab.stockCm,
      lowStockCm: 500,
      garmentTypes: garmentsFor(fab.type),
      isSample: true,
      // Seeding again puts every sample back as it was, switched on.
      active: true,
    }
    await db.fabric.upsert({ where: { slug: fab.slug }, create: { slug: fab.slug, ...fields }, update: fields })
  }
  const fabrics = new Map((await db.fabric.findMany()).map((f) => [f.slug, f]))

  for (const s of STYLES) {
    if (await shopOwns(db.style.findUnique({ where: { slug: s.slug }, select: { isSample: true } }))) continue
    const fields = {
      name: s.name,
      garmentType: s.garmentType,
      occasions: s.occasions,
      description: s.description,
      stitchingPrice: s.stitchingRupees * 100,
      defaultFabricId: fabrics.get(s.fabric)?.id ?? null,
      defaultOptions: s.options as Prisma.InputJsonValue,
      featured: Boolean(s.featured),
      isSample: true,
      active: true,
    }
    await db.style.upsert({ where: { slug: s.slug }, create: { slug: s.slug, ...fields }, update: fields })
  }
  log(`Catalogue: ${FABRICS.length} fabrics, ${STYLES.length} styles`)

  // ── Staff (passwords only set when the account is new) ─────────────────────
  for (const s of STAFF) {
    if (await db.staffUser.findUnique({ where: { email: s.email } })) continue
    const password = randomBytes(9).toString('base64url')
    await db.staffUser.create({ data: { ...s, passwordHash: await hashPassword(password) } })
    opts.onStaffCreated?.(s.email, password, s.role)
  }

  // ── Content ─────────────────────────────────────────────────────────────────
  const styles = new Map((await db.style.findMany()).map((s) => [s.slug, s]))
  for (const [sort, faq] of FAQS.entries()) {
    const existing = await db.faqItem.findFirst({ where: { question: faq.question } })
    if (existing) await db.faqItem.update({ where: { id: existing.id }, data: { ...faq, sort, isSample: true } })
    else await db.faqItem.create({ data: { ...faq, sort, isSample: true } })
  }
  for (const [i, post] of BLOG_POSTS.entries()) {
    const fields = { ...post, publishedAt: istStartOfDay(addDays(istDate(new Date()), -10 * (i + 1))), isSample: true }
    await db.blogPost.upsert({ where: { slug: post.slug }, create: fields, update: { ...post, isSample: true } })
  }
  for (const r of REVIEWS) {
    if (await db.review.findFirst({ where: { title: r.title, isSample: true } })) continue
    await db.review.create({
      data: {
        styleId: styles.get(r.style)?.id,
        authorName: r.authorName,
        rating: r.rating,
        title: r.title,
        body: r.body,
        status: 'APPROVED',
        isSample: true,
      },
    })
  }
  for (const [sort, g] of GALLERY.entries()) {
    if (await db.galleryItem.findFirst({ where: { title: g.title } })) continue
    await db.galleryItem.create({
      data: { title: g.title, styleId: styles.get(g.style)?.id, consentConfirmed: true, isSample: true, sort },
    })
  }
  for (const c of COUPONS) {
    if (await shopOwns(db.coupon.findUnique({ where: { code: c.code }, select: { isSample: true } }))) continue
    await db.coupon.upsert({ where: { code: c.code }, create: { ...c, isSample: true }, update: { ...c, isSample: true } })
  }
  log('Content: FAQs, blog posts, reviews, gallery, coupons')

  // ── Demo customers, orders, quote and appointments ─────────────────────────
  const customers = []
  for (const c of DEMO_CUSTOMERS) {
    customers.push(
      await db.customer.upsert({
        where: { phone: c.phone },
        create: { ...c, notes: SEED_NOTE },
        update: { name: c.name, notes: SEED_NOTE },
      }),
    )
  }

  const today = istDate(new Date())
  const groups = await db.optionGroup.findMany({ include: { values: true } })
  for (const d of DEMO_ORDERS) {
    if (await db.order.findUnique({ where: { number: d.number } })) continue
    const style = styles.get(d.style)
    const customer = customers[d.customer]
    if (!style || !customer) continue
    await createDemoOrder(db, { ...d, today, style, customerId: customer.id, groups, fabrics })
  }

  const quoteCustomer = customers[DEMO_QUOTE.customer]!
  if (!(await db.quote.findFirst({ where: { customerId: quoteCustomer.id, description: DEMO_QUOTE.description } }))) {
    await db.quote.create({
      data: {
        customerId: quoteCustomer.id,
        garmentType: 'SHERWANI',
        description: DEMO_QUOTE.description,
        budgetMin: DEMO_QUOTE.budgetMinRupees * 100,
        budgetMax: DEMO_QUOTE.budgetMaxRupees * 100,
        eventDate: dateOnly(addDays(today, DEMO_QUOTE.eventInDays)),
      },
    })
  }

  // Appointments are always in the coming days, so they are replaced on every run.
  await db.appointment.deleteMany({ where: { notes: { startsWith: 'seed:' } } })
  const orders = new Map(
    (await db.order.findMany({ where: { number: { startsWith: 'SH-DEMO-' } } })).map((o) => [o.number, o]),
  )
  const slot = (inDays: number, hour: number, minute = 0) => {
    const start = new Date(istStartOfDay(addDays(today, inDays)).getTime() + (hour * 60 + minute) * 60_000)
    return { startsAt: start, endsAt: new Date(start.getTime() + settings.hours.slotMinutes * 60_000) }
  }
  const appointments: {
    c: number
    type: AppointmentType
    startsAt: Date
    endsAt: Date
    orderId?: string
    videoUrl?: string
  }[] = [
    { c: 2, type: 'CONSULTATION', ...slot(1, 11) },
    { c: 3, type: 'MEASUREMENT', ...slot(1, 15, 30) },
    { c: 3, type: 'TRIAL', ...slot(2, 12), orderId: orders.get('SH-DEMO-0004')?.id },
    { c: 0, type: 'PICKUP', ...slot(3, 17), orderId: orders.get('SH-DEMO-0005')?.id },
    { c: 1, type: 'VIDEO', ...slot(4, 19), videoUrl: 'https://meet.jit.si/SherwaniHub-demo-consultation' },
  ]
  for (const a of appointments) {
    const customer = customers[a.c]!
    await db.appointment.create({
      data: {
        customerId: customer.id,
        name: customer.name ?? 'Demo customer',
        phone: customer.phone,
        type: a.type,
        startsAt: a.startsAt,
        endsAt: a.endsAt,
        orderId: a.orderId,
        videoUrl: a.videoUrl,
        notes: SEED_NOTE,
      },
    })
  }
  log('Demo: 4 customers, 6 orders, 1 quote, 5 appointments')
}

type Groups = Prisma.OptionGroupGetPayload<{ include: { values: true } }>[]

async function createDemoOrder(
  db: PrismaClient,
  d: {
    number: string
    stage: Stage
    eventInDays: number
    today: string
    style: { id: string; slug: string; name: string; garmentType: GarmentType; stitchingPrice: number; defaultOptions: unknown; defaultFabricId: string | null }
    customerId: string
    groups: Groups
    fabrics: Map<string, { id: string; pricePerMetre: number }>
  },
) {
  const options = d.style.defaultOptions as Record<string, string | string[]>
  const values: PricedValue[] = []
  for (const [groupCode, chosen] of Object.entries(options)) {
    const group = d.groups.find((g) => g.code === groupCode)
    for (const code of Array.isArray(chosen) ? chosen : [chosen]) {
      const v = group?.values.find((x) => x.code === code)
      if (v) values.push({ groupCode, code, label: v.label, price: v.price, taxClass: (v.taxClass as TaxClass | null) ?? null })
    }
  }
  const fabric = [...d.fabrics.values()].find((f) => f.id === d.style.defaultFabricId) ?? null
  const measurements = standardSize('L')
  const price = priceItem(
    {
      garmentType: d.style.garmentType,
      stitchingPrice: d.style.stitchingPrice,
      fabric: fabric ? { pricePerMetre: fabric.pricePerMetre } : null,
      lengthCode: typeof options.length === 'string' ? options.length : undefined,
      chestCm: measurements.chest,
      values,
      rush: false,
    },
    settings,
  )
  const totals = computeOrderTotals({
    items: [price],
    discounts: [],
    shipping: 0,
    ctx: { deliveryStateCode: null, international: false },
    settings,
  })

  const delivered = d.stage === 'DELIVERED'
  const amountPaid = delivered ? totals.total : totals.advanceDue
  const hasEmbroidery = options.embroidery_level !== undefined && options.embroidery_level !== 'NONE'
  const design: DesignConfig = {
    garmentType: d.style.garmentType,
    styleSlug: d.style.slug,
    fabric: fabric ? { kind: 'SHOP', fabricId: fabric.id } : { kind: 'OWN' },
    options,
    addOns: [],
  }
  const status = deriveOrderStatus({
    cancelled: false,
    amountPaid,
    advanceDue: totals.advanceDue,
    total: totals.total,
    fulfilment: 'PICKUP',
    dispatched: false,
    items: [{ stage: d.stage }],
  })

  // The stages this item has been through, oldest first. After a trial the main path is
  // finishing (the last choice), not alterations, which would loop back to the trial.
  const path: Stage[] = ['NEW']
  while (path[path.length - 1] !== d.stage) {
    const choices = nextStages(path[path.length - 1]!, hasEmbroidery)
    path.push(choices.includes(d.stage) ? d.stage : choices[choices.length - 1]!)
  }

  const now = Date.now()
  await db.order.create({
    data: {
      number: d.number,
      customerId: d.customerId,
      status,
      fulfilment: 'PICKUP',
      eventDate: dateOnly(addDays(d.today, d.eventInDays)),
      deadlineStatus: 'SAFE',
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      shippingTotal: totals.shippingTotal,
      taxTotal: totals.taxTotal,
      total: totals.total,
      advanceDue: totals.advanceDue,
      amountPaid,
      advancePercent: settings.payments.advancePercent,
      source: 'WEB',
      notes: SEED_NOTE,
      deliveredAt: delivered ? new Date(now - 5 * 86_400_000) : null,
      completedAt: delivered ? new Date(now - 5 * 86_400_000) : null,
      items: {
        create: {
          kind: 'DESIGN',
          garmentType: d.style.garmentType,
          styleId: d.style.id,
          title: d.style.name,
          personName: 'Groom',
          design: design as Prisma.InputJsonValue,
          measurements: { unit: 'in', values: measurements, body: { fit: 'REGULAR' } },
          measurementStatus: d.stage === 'NEW' ? 'PENDING' : 'CONFIRMED',
          priceBreakdown: price.parts,
          lineTotal: price.total,
          stage: d.stage,
          dueDate: dateOnly(addDays(d.today, Math.max(1, d.eventInDays - 5))),
          trialDate: d.stage === 'TRIAL_READY' ? dateOnly(addDays(d.today, 2)) : null,
          hasEmbroidery,
          stageEvents: {
            create: path.map((stage, i) => ({
              fromStage: i === 0 ? null : path[i - 1],
              toStage: stage,
              note: i === 0 ? 'Order confirmed' : null,
              createdAt: new Date(now - (path.length - i) * 2 * 86_400_000),
            })),
          },
        },
      },
      payments: {
        create: [
          { purpose: 'ADVANCE', method: 'TEST', amount: totals.advanceDue, status: 'PAID', paidAt: new Date(now - 20 * 86_400_000) },
          ...(delivered
            ? [{ purpose: 'BALANCE' as const, method: 'TEST' as const, amount: totals.total - totals.advanceDue, status: 'PAID' as const, paidAt: new Date(now - 6 * 86_400_000) }]
            : []),
        ],
      },
    },
    include: { items: true },
  }).then(async (order) => {
    const itemId = order.items[0]!.id
    await db.orderLine.createMany({
      data: totals.lines.map((l) => ({
        orderId: order.id,
        orderItemId: l.kind === 'SHIPPING' ? null : itemId,
        kind: l.kind,
        label: l.label,
        taxClass: l.taxClass,
        hsn: l.hsn,
        amount: l.amount,
        taxable: l.taxable,
        rateBp: l.rateBp,
        cgst: l.cgst,
        sgst: l.sgst,
        igst: l.igst,
      })),
    })
  })
}
