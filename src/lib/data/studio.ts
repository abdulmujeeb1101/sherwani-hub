// The design studio's server side: checks a design against the catalogue, prices it, checks the
// deadline, and saves designs for sharing. The studio, the cart and checkout all price designs
// here, so they always agree.
import { randomBytes } from 'node:crypto'
import type { Fabric, Prisma, Style } from '@/generated/prisma/client'
import { specFromDesign, type RenderSpec } from '@/components/garment/spec'
import { db } from '@/lib/db'
import { listFabrics, selectedValues, type FabricCard, type GroupWithValues, type SelectedValue } from '@/lib/data/catalog'
import { activeLoad } from '@/lib/data/load'
import { isCalendarDate, istDate } from '@/lib/dates'
import { checkDeadline, type DeadlineResult } from '@/lib/domain/deadline'
import { EMBROIDERY_DETAILS, embroideryLevelOf } from '@/lib/domain/design'
import { priceItem, type ItemPrice } from '@/lib/domain/pricing'
import { DesignConfigSchema, GARMENT_LABELS, type DesignConfig, type GarmentType, type TaxClass } from '@/lib/domain/types'
import { getSettings } from '@/lib/settings'

/** Add-ons come from `design.addOns` and the monogram from `design.monogram`, never from `options`. */
const ADDONS = 'addons'
const MONOGRAM = 'monogram'

export type Courier = 'NONE' | 'IN' | 'INTL'

export type QuoteDesignOptions = {
  /** From the outfit's measurement profile: above the chest limit the fabric costs more. */
  chestCm?: number
  /** India-time calendar date, "YYYY-MM-DD". With it, the result has a deadline check. */
  eventDate?: string
  /** How the outfit reaches the customer: collected at the shop, or by courier. */
  courier?: Courier
  rush?: boolean
}

export type DesignQuote =
  | {
      ok: true
      /** The design as checked (unknown keys removed). */
      design: DesignConfig
      price: ItemPrice
      /** The style it started from, e.g. "Emerald Zardosi Sherwani". */
      title: string
      styleId: string
      spec: RenderSpec
      /** Making days the chosen options add (on top of the garment and embroidery). */
      extraDays: number
      /** The style's own base days (from its making days), in place of the garment's; null when it has none. */
      baseDays: number | null
      /** Only when an event date was given. */
      deadline?: DeadlineResult
    }
  | { ok: false; errors: Record<string, string> }

/**
 * Checks a design (from the studio, or saved in a cart) and prices it from today's catalogue.
 * Errors are keyed by option group code, or by `style`, `fabric`, `addOns`, `monogram`.
 */
export async function quoteDesign(input: unknown, opts: QuoteDesignOptions = {}): Promise<DesignQuote> {
  const parsed = DesignConfigSchema.safeParse(input)
  if (!parsed.success) {
    const errors: Record<string, string> = {}
    for (const issue of parsed.error.issues) errors[String(issue.path[0] ?? 'design')] ??= issue.message
    return { ok: false, errors }
  }
  const design = parsed.data
  const [groups, style, fabric, settings] = await Promise.all([
    db.optionGroup.findMany({ include: { values: { orderBy: { sort: 'asc' } } }, orderBy: { sort: 'asc' } }),
    design.styleSlug ? db.style.findUnique({ where: { slug: design.styleSlug } }) : null,
    design.fabric.kind === 'SHOP' ? db.fabric.findUnique({ where: { id: design.fabric.fabricId } }) : null,
    getSettings(),
  ])

  const errors = checkDesign(design, groups, style, fabric)
  if (opts.eventDate !== undefined && !isCalendarDate(opts.eventDate)) errors.eventDate = 'Choose the date of your event.'
  if (!style || Object.keys(errors).length > 0) return { ok: false, errors }

  const values: SelectedValue[] = [
    ...selectedValues(design.options, groups),
    ...selectedValues({ [ADDONS]: design.addOns }, groups),
    ...(design.monogram ? selectedValues({ [MONOGRAM]: 'YES' }, groups) : []),
  ]
  const price = priceItem(
    {
      garmentType: design.garmentType,
      stitchingPrice: style.stitchingPrice,
      fabric: fabric ? { pricePerMetre: fabric.pricePerMetre } : null,
      lengthCode: typeof design.options.length === 'string' ? design.options.length : undefined,
      chestCm: opts.chestCm,
      values,
      rush: opts.rush ?? false,
    },
    settings,
  )
  const spec = specFromDesign(design, {
    fabric: fabric ? { colourHex: fabric.colourHex, texture: fabric.texture } : null,
    values,
  })
  // Some choices take longer to make (each value's "extra days", set by staff on the Options page).
  const extraDays = values.reduce((sum, v) => sum + v.extraDays, 0)
  // A style with its own making days (shown on its page) takes exactly that long as designed;
  // more or less embroidery than its own adds or takes off the usual difference.
  const baseDays =
    style.makingDaysOverride === null
      ? null
      : style.makingDaysOverride - settings.deadline.embroideryExtraDays[embroideryLevelOf({ options: style.defaultOptions as DesignConfig['options'] })]
  const deadline = opts.eventDate
    ? checkDeadline(
        {
          today: istDate(new Date()),
          eventDate: opts.eventDate,
          items: [{ garmentType: design.garmentType, embroideryLevel: embroideryLevelOf(design), extraDays, ...(baseDays === null ? {} : { baseDays }) }],
          courier: opts.courier ?? 'NONE',
          rush: opts.rush ?? false,
          activeLoad: await activeLoad(),
        },
        settings.deadline,
        settings.shipping,
      )
    : undefined
  return { ok: true, design, price, title: style.name, styleId: style.id, spec, extraDays, baseDays, ...(deadline ? { deadline } : {}) }
}

export type StudioValue = {
  code: string
  label: string
  price: number
  renderKey: string
  extraDays: number
  /** Set for add-ons, which are billed on their own line. */
  taxClass: TaxClass | null
}
export type StudioGroup = {
  code: string
  name: string
  step: number
  multi: boolean
  required: boolean
  helpText: string | null
  values: StudioValue[]
}
export type StudioCatalog = { groups: StudioGroup[]; fabrics: FabricCard[] }

/** The choices and fabrics the studio offers for one garment type (switched-off ones left out). */
export async function loadStudioCatalog(garmentType: GarmentType): Promise<StudioCatalog> {
  const fits = (types: GarmentType[]) => types.length === 0 || types.includes(garmentType)
  const [groups, fabrics] = await Promise.all([
    db.optionGroup.findMany({ include: { values: { orderBy: { sort: 'asc' } } }, orderBy: { sort: 'asc' } }),
    listFabrics({ garmentType }),
  ])
  return {
    groups: groups
      .filter((g) => fits(g.garmentTypes))
      .map((g) => ({
        code: g.code,
        name: g.name,
        step: g.step,
        multi: g.multi,
        required: g.required,
        helpText: g.helpText,
        values: g.values
          .filter((v) => v.active && fits(v.garmentTypes))
          .map((v) => ({
            code: v.code,
            label: v.label,
            price: v.price,
            renderKey: v.renderKey,
            extraDays: v.extraDays,
            taxClass: (v.taxClass as TaxClass | null) ?? null,
          })),
      }))
      .filter((g) => g.values.length > 0),
    fabrics,
  }
}

/** Reference photos must be the customer's own private uploads. Returns an error message, or null. */
export async function checkReferenceFiles(customerId: string | null | undefined, ids: string[] | undefined): Promise<string | null> {
  if (!ids?.length) return null
  if (!customerId) return 'Sign in to add reference photos.'
  const owned = await db.file.count({ where: { id: { in: ids }, customerId, visibility: 'PRIVATE' } })
  return owned === ids.length ? null : 'Some reference photos could not be found. Please add them again.'
}

export type SaveDesignResult = { ok: true; shareToken: string } | { ok: false; errors: Record<string, string> }

/**
 * Saves a design for its share link. With the token of a design this customer owns, it updates
 * that design; anyone else (or no one signed in) gets a new copy, so a shared link can't be changed.
 */
export async function saveDesignFor(
  customerId: string | null,
  input: unknown,
  title: string,
  token?: string,
): Promise<SaveDesignResult> {
  const quote = await quoteDesign(input)
  if (!quote.ok) return quote
  const photoError = await checkReferenceFiles(customerId, quote.design.referenceFileIds)
  if (photoError) return { ok: false, errors: { referenceFileIds: photoError } }

  const data = { title: title.trim().slice(0, 80) || quote.title, design: quote.design as Prisma.InputJsonObject }
  if (token && customerId) {
    const { count } = await db.savedDesign.updateMany({ where: { shareToken: token, customerId }, data })
    if (count > 0) return { ok: true, shareToken: token }
  }
  const shareToken = randomBytes(12).toString('base64url')
  await db.savedDesign.create({ data: { ...data, customerId, shareToken } })
  return { ok: true, shareToken }
}

export type SavedDesignView = {
  id: string
  customerId: string | null
  title: string
  shareToken: string
  createdAt: Date
  design: DesignConfig
}

/** The design a style starts the studio with: its default fabric and choices, no add-ons. */
export async function styleStartDesign(slug: string): Promise<{ name: string; design: DesignConfig } | null> {
  const style = await db.style.findFirst({ where: { slug, active: true } })
  if (!style) return null
  return {
    name: style.name,
    design: {
      garmentType: style.garmentType,
      styleSlug: style.slug,
      fabric: style.defaultFabricId ? { kind: 'SHOP', fabricId: style.defaultFabricId } : { kind: 'OWN' },
      options: style.defaultOptions as DesignConfig['options'],
      addOns: [],
    },
  }
}

export async function getSavedDesign(token: string): Promise<SavedDesignView | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(token)) return null
  const row = await db.savedDesign.findUnique({ where: { shareToken: token } })
  const parsed = row ? DesignConfigSchema.safeParse(row.design) : null
  if (!row || !parsed?.success) return null
  return { id: row.id, customerId: row.customerId, title: row.title, shareToken: row.shareToken, createdAt: row.createdAt, design: parsed.data }
}

export function checkDesign(
  design: DesignConfig,
  groups: GroupWithValues[],
  style: Style | null,
  fabric: Fabric | null,
): Record<string, string> {
  const errors: Record<string, string> = {}
  const garment = GARMENT_LABELS[design.garmentType].toLowerCase()
  /** An empty list means every garment type. */
  const fits = (types: GarmentType[]) => types.length === 0 || types.includes(design.garmentType)

  if (!design.styleSlug) errors.style = 'Choose a style to start from.'
  else if (!style || !style.active || style.garmentType !== design.garmentType) {
    errors.style = 'This style is not available.'
  }

  if (design.fabric.kind === 'SHOP') {
    if (!fabric || !fabric.active) errors.fabric = 'This fabric is no longer available. Please choose another.'
    else if (!fabric.garmentTypes.includes(design.garmentType)) errors.fabric = `${fabric.name} is not used for a ${garment}.`
  }

  const level = design.options.embroidery_level
  const embroidered = typeof level === 'string' && level !== 'NONE'

  for (const [code, chosen] of Object.entries(design.options)) {
    const group = groups.find((g) => g.code === code)
    if (!group || code === ADDONS || code === MONOGRAM) {
      errors[code] = 'This is not one of the choices.'
      continue
    }
    // Ignored, like the price does: a plain outfit can't carry an embroidery type.
    if (EMBROIDERY_DETAILS.has(code) && !embroidered) continue
    if (!fits(group.garmentTypes)) {
      errors[code] = `${group.name} is not a choice for a ${garment}.`
      continue
    }
    const codes = Array.isArray(chosen) ? chosen : [chosen]
    if (!group.multi && codes.length !== 1) {
      errors[code] = `Choose one ${group.name.toLowerCase()}.`
      continue
    }
    if (new Set(codes).size !== codes.length) {
      errors[code] = 'A choice is repeated.'
      continue
    }
    const bad = codes.find((c) => {
      const v = group.values.find((x) => x.code === c)
      return !v || !v.active || !fits(v.garmentTypes)
    })
    if (bad !== undefined) {
      errors[code] = `${group.values.find((x) => x.code === bad)?.label ?? bad} is not available for a ${garment}.`
    }
  }

  for (const group of groups) {
    if (!group.required || !fits(group.garmentTypes)) continue
    if (EMBROIDERY_DETAILS.has(group.code) && !embroidered) continue
    const chosen = design.options[group.code]
    if (chosen === undefined || (Array.isArray(chosen) && chosen.length === 0)) {
      errors[group.code] ??= `Choose the ${group.name.toLowerCase()}.`
    }
  }

  const addOnValues = groups.find((g) => g.code === ADDONS)?.values ?? []
  if (new Set(design.addOns).size !== design.addOns.length) errors.addOns = 'An add-on is repeated.'
  const badAddOn = design.addOns.find((c) => {
    const v = addOnValues.find((x) => x.code === c)
    return !v || !v.active || !fits(v.garmentTypes)
  })
  if (badAddOn !== undefined) {
    errors.addOns = `${addOnValues.find((x) => x.code === badAddOn)?.label ?? badAddOn} is not available for a ${garment}.`
  }

  if (design.monogram) {
    const offered = groups.find((g) => g.code === MONOGRAM)?.values.some((v) => v.code === 'YES' && v.active)
    if (!offered) errors.monogram = 'Monograms are not available right now.'
  }
  return errors
}
