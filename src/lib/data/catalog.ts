// The catalogue: styles with their "from" price and drawing, fabrics, and typo-tolerant search.
// The catalogue is small, so styles are loaded once per request and filtered in memory.
import { cache } from 'react'
import type { Prisma } from '@/generated/prisma/client'
import { specFromDesign, type RenderSpec } from '@/components/garment/spec'
import { db } from '@/lib/db'
import { EMBROIDERY_DETAILS } from '@/lib/domain/design'
import { fuzzyScore } from '@/lib/domain/fuzzy'
import { priceItem, type PricedValue } from '@/lib/domain/pricing'
import { GARMENT_LABELS, type DesignConfig, type GarmentType, type TaxClass, type Texture } from '@/lib/domain/types'
import { fileUrl } from '@/lib/files'
import { getSettings } from '@/lib/settings'
import type { Settings } from '@/lib/settings-schema'

export type GroupWithValues = Prisma.OptionGroupGetPayload<{ include: { values: true } }>
export type SelectedValue = PricedValue & { renderKey: string; extraDays: number }

export type StyleCardData = {
  id: string
  slug: string
  name: string
  garmentType: GarmentType
  occasions: string[]
  priceFrom: number
  image?: string
  spec: RenderSpec
  isSample: boolean
  featured: boolean
}

export type FabricCard = {
  id: string
  slug: string
  name: string
  type: string
  colourName: string
  colourHex: string
  colourFamily: string
  texture: Texture
  pricePerMetre: number
  swatchUrl?: string
  lowStock: boolean
}

export type StyleFilters = {
  garmentType?: GarmentType
  occasion?: string
  colourFamily?: string
  fabricType?: string
  embroideryLevel?: string
  minPrice?: number
  maxPrice?: number
  sort?: 'featured' | 'price_asc' | 'price_desc' | 'newest'
}


/**
 * The option values a set of choices stands for. Embroidery type, colour and placement count only
 * when there is embroidery, so a plain outfit is never charged for zardosi.
 */
export function selectedValues(
  options: Record<string, string | string[]>,
  groups: GroupWithValues[],
): SelectedValue[] {
  const level = options.embroidery_level
  const out: SelectedValue[] = []
  for (const [groupCode, chosen] of Object.entries(options)) {
    if (EMBROIDERY_DETAILS.has(groupCode) && (level === undefined || level === 'NONE')) continue
    const group = groups.find((g) => g.code === groupCode)
    if (!group) continue
    for (const code of Array.isArray(chosen) ? chosen : [chosen]) {
      const v = group.values.find((x) => x.code === code && x.active)
      if (!v) continue
      out.push({
        groupCode,
        code,
        label: v.label,
        price: v.price,
        taxClass: (v.taxClass as TaxClass | null) ?? null,
        renderKey: v.renderKey,
        extraDays: v.extraDays,
      })
    }
  }
  return out
}

const styleInclude = {
  defaultFabric: true,
  images: { orderBy: { sort: 'asc' }, include: { file: true } },
} satisfies Prisma.StyleInclude
type StyleRow = Prisma.StyleGetPayload<{ include: typeof styleInclude }>

const loadCatalog = cache(async () => {
  const [styles, groups, settings] = await Promise.all([
    db.style.findMany({ where: { active: true }, include: styleInclude, orderBy: { name: 'asc' } }),
    db.optionGroup.findMany({ include: { values: { orderBy: { sort: 'asc' } } }, orderBy: { sort: 'asc' } }),
    getSettings(),
  ])
  return { styles, groups, settings }
})

function toCard(style: StyleRow, groups: GroupWithValues[], settings: Settings): StyleCardData {
  const options = style.defaultOptions as Record<string, string | string[]>
  const values = selectedValues(options, groups)
  const fabric = style.defaultFabric
  const priceFrom = priceItem(
    {
      garmentType: style.garmentType,
      stitchingPrice: style.stitchingPrice,
      fabric: fabric ? { pricePerMetre: fabric.pricePerMetre } : null,
      lengthCode: typeof options.length === 'string' ? options.length : undefined,
      values,
      rush: false,
    },
    settings,
  ).total
  const design: DesignConfig = {
    garmentType: style.garmentType,
    styleSlug: style.slug,
    fabric: fabric ? { kind: 'SHOP', fabricId: fabric.id } : { kind: 'OWN' },
    options,
    addOns: [],
  }
  const spec = specFromDesign(design, {
    fabric: fabric ? { colourHex: fabric.colourHex, texture: fabric.texture } : null,
    values,
  })
  const photo = style.images[0]
  return {
    id: style.id,
    slug: style.slug,
    name: style.name,
    garmentType: style.garmentType,
    occasions: style.occasions,
    priceFrom,
    image: photo ? fileUrl(photo.file) : undefined,
    spec,
    isSample: style.isSample,
    featured: style.featured,
  }
}

export async function listStyles(f: StyleFilters): Promise<StyleCardData[]> {
  const { styles, groups, settings } = await loadCatalog()
  const matching = styles.filter((s) => {
    const options = s.defaultOptions as Record<string, unknown>
    return (
      (!f.garmentType || s.garmentType === f.garmentType) &&
      (!f.occasion || s.occasions.includes(f.occasion)) &&
      (!f.colourFamily || s.defaultFabric?.colourFamily === f.colourFamily) &&
      (!f.fabricType || s.defaultFabric?.type === f.fabricType) &&
      (!f.embroideryLevel || (options.embroidery_level ?? 'NONE') === f.embroideryLevel)
    )
  })
  const rows = matching.map((s) => ({ card: toCard(s, groups, settings), createdAt: s.createdAt }))
  const inRange = rows.filter(
    ({ card }) =>
      (f.minPrice === undefined || card.priceFrom >= f.minPrice) &&
      (f.maxPrice === undefined || card.priceFrom <= f.maxPrice),
  )
  const sorted = [...inRange].sort((a, b) => {
    switch (f.sort) {
      case 'price_asc':
        return a.card.priceFrom - b.card.priceFrom
      case 'price_desc':
        return b.card.priceFrom - a.card.priceFrom
      case 'newest':
        return b.createdAt.getTime() - a.createdAt.getTime()
      default:
        return Number(b.card.featured) - Number(a.card.featured) || a.card.name.localeCompare(b.card.name)
    }
  })
  return sorted.map((r) => r.card)
}

function toFabricCard(f: Prisma.FabricGetPayload<{ include: { swatchFile: true } }>): FabricCard {
  return {
    id: f.id,
    slug: f.slug,
    name: f.name,
    type: f.type,
    colourName: f.colourName,
    colourHex: f.colourHex,
    colourFamily: f.colourFamily,
    texture: f.texture,
    pricePerMetre: f.pricePerMetre,
    swatchUrl: f.swatchFile ? fileUrl(f.swatchFile) : undefined,
    lowStock: f.stockCm < f.lowStockCm,
  }
}

export async function listFabrics(f: { garmentType?: GarmentType; type?: string; colourFamily?: string }): Promise<FabricCard[]> {
  const rows = await db.fabric.findMany({
    where: {
      active: true,
      ...(f.garmentType ? { garmentTypes: { has: f.garmentType } } : {}),
      ...(f.type ? { type: f.type as Prisma.FabricWhereInput['type'] } : {}),
      ...(f.colourFamily ? { colourFamily: f.colourFamily } : {}),
    },
    include: { swatchFile: true },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  })
  return rows.map(toFabricCard)
}

export type StyleDetail = StyleCardData & {
  description: string
  stitchingPrice: number
  seoTitle: string | null
  seoDescription: string | null
  fabric: FabricCard | null
  choices: { group: string; value: string }[]
  addOns: { code: string; label: string; price: number }[]
  images: { url: string; alt: string }[]
  reviews: { id: string; authorName: string; rating: number; title: string; body: string; isSample: boolean; createdAt: Date }[]
  makingDays: number
}

export async function getStyle(slug: string): Promise<StyleDetail | null> {
  const style = await db.style.findFirst({
    where: { slug, active: true },
    include: {
      ...styleInclude,
      defaultFabric: { include: { swatchFile: true } },
      reviews: { where: { status: 'APPROVED' }, orderBy: { createdAt: 'desc' }, take: 12 },
    },
  })
  if (!style) return null
  const { groups, settings } = await loadCatalog()
  const card = toCard(style, groups, settings)
  const options = style.defaultOptions as Record<string, string | string[]>
  const chosen = selectedValues(options, groups)
  const level = (typeof options.embroidery_level === 'string' ? options.embroidery_level : 'NONE') as keyof Settings['deadline']['embroideryExtraDays']
  const addOnGroup = groups.find((g) => g.code === 'addons')

  return {
    ...card,
    description: style.description,
    stitchingPrice: style.stitchingPrice,
    seoTitle: style.seoTitle,
    seoDescription: style.seoDescription,
    fabric: style.defaultFabric ? toFabricCard(style.defaultFabric) : null,
    // In studio order (groups are sorted), one line per group, multi-choices joined.
    choices: groups
      .filter((g) => g.code !== 'fit')
      .map((g) => ({
        group: g.name,
        value: chosen
          .filter((v) => v.groupCode === g.code)
          .map((v) => v.label)
          .join(', '),
      }))
      .filter((c) => c.value),
    addOns: (addOnGroup?.values ?? [])
      .filter((v) => v.active && (v.garmentTypes.length === 0 || v.garmentTypes.includes(style.garmentType)))
      .map((v) => ({ code: v.code, label: v.label, price: v.price })),
    images: style.images.map((i) => ({ url: fileUrl(i.file), alt: i.alt })),
    reviews: style.reviews.map((r) => ({
      id: r.id,
      authorName: r.authorName,
      rating: r.rating,
      title: r.title,
      body: r.body,
      isSample: r.isSample,
      createdAt: r.createdAt,
    })),
    makingDays:
      style.makingDaysOverride ??
      settings.deadline.baseDays[style.garmentType] + (settings.deadline.embroideryExtraDays[level] ?? 0),
  }
}

/** The newest approved reviews (any style), for the home page. */
export async function latestReviews(limit: number) {
  return db.review.findMany({
    where: { status: 'APPROVED' },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { id: true, authorName: true, rating: true, title: true, body: true, isSample: true, createdAt: true },
  })
}

type PostHit = { slug: string; title: string; excerpt: string }

export async function searchCatalog(
  q: string,
): Promise<{ styles: StyleCardData[]; fabrics: FabricCard[]; posts: PostHit[] }> {
  const query = q.trim()
  if (!query) return { styles: [], fabrics: [], posts: [] }

  const [cards, fabrics, posts] = await Promise.all([
    listStyles({}),
    listFabrics({}),
    db.blogPost.findMany({ where: { publishedAt: { lte: new Date() } }, select: { slug: true, title: true, excerpt: true } }),
  ])
  const rank = <T>(items: T[], score: (item: T) => number) =>
    items
      .map((item) => ({ item, s: score(item) }))
      .filter((x) => x.s >= 0.5)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.item)

  return {
    styles: rank(cards, (s) =>
      Math.max(
        fuzzyScore(query, s.name),
        0.9 * fuzzyScore(query, `${GARMENT_LABELS[s.garmentType]} ${s.occasions.join(' ')}`),
      ),
    ),
    fabrics: rank(fabrics, (f) => Math.max(fuzzyScore(query, f.name), 0.8 * fuzzyScore(query, `${f.colourName} ${f.type}`))),
    posts: rank(posts, (p) => Math.max(fuzzyScore(query, p.title), 0.8 * fuzzyScore(query, p.excerpt))),
  }
}
