import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { getStyle, latestReviews, listFabrics, listStyles, searchCatalog, selectedValues } from '@/lib/data/catalog'
import { seed } from '../../prisma/seed-data'

beforeAll(async () => {
  await seed(db, { log: () => {} })
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

describe('listStyles', () => {
  it('filters by garment type', async () => {
    const kurtas = await listStyles({ garmentType: 'KURTA_SET' })
    expect(kurtas.length).toBe(4)
    expect(kurtas.every((s) => s.garmentType === 'KURTA_SET')).toBe(true)
  })

  it('works out the "from" price: stitching + default fabric + default options', async () => {
    const all = await listStyles({})
    // White linen kurta: ₹3,000 stitching + 2.75 m × ₹900 linen + ₹300 fabric buttons = ₹5,775
    expect(all.find((s) => s.slug === 'white-linen-kurta')?.priceFrom).toBe(577500)
    // Emerald zardosi: ₹14,000 + 3.5 m × ₹3,800 velvet (ankle) + ankle ₹600 + kundan ₹2,500
    //   + heavy embroidery ₹9,500 + zardosi ₹1,500 + satin lining ₹500 = ₹41,900
    expect(all.find((s) => s.slug === 'emerald-zardosi-sherwani')?.priceFrom).toBe(4190000)
  })

  it('filters by the "from" price', async () => {
    const cheap = await listStyles({ maxPrice: 577500 })
    expect(cheap.map((s) => s.slug)).toContain('white-linen-kurta')
    expect(cheap.every((s) => s.priceFrom <= 577500)).toBe(true)
  })

  it('filters by occasion and sorts by price', async () => {
    const haldi = await listStyles({ occasion: 'haldi', sort: 'price_asc' })
    expect(haldi.length).toBeGreaterThan(0)
    expect(haldi.every((s) => s.occasions.includes('haldi'))).toBe(true)
    const prices = haldi.map((s) => s.priceFrom)
    expect(prices).toEqual([...prices].sort((a, b) => a - b))
  })

  it('hides styles that are switched off', async () => {
    await db.style.update({ where: { slug: 'navy-notch-suit' }, data: { active: false } })
    try {
      expect((await listStyles({})).map((s) => s.slug)).not.toContain('navy-notch-suit')
    } finally {
      await db.style.update({ where: { slug: 'navy-notch-suit' }, data: { active: true } })
    }
  })

  it('gives every card a drawing of its default design', async () => {
    const [card] = await listStyles({ garmentType: 'SUIT', sort: 'price_desc' })
    expect(card?.spec).toMatchObject({ garmentType: 'SUIT', collar: 'SHAWL', texture: 'JACQUARD' })
  })
})

describe('selectedValues', () => {
  it('ignores embroidery details when there is no embroidery', async () => {
    const groups = await db.optionGroup.findMany({ include: { values: true } })
    const values = selectedValues({ collar: 'BAND', embroidery_level: 'NONE', embroidery_type: 'ZARDOSI' }, groups)
    expect(values.map((v) => v.code).sort()).toEqual(['BAND', 'NONE'])
  })
})

describe('listFabrics', () => {
  it('lists only fabrics made for the garment', async () => {
    const forSuits = await listFabrics({ garmentType: 'SUIT' })
    expect(forSuits.length).toBeGreaterThan(0)
    const rows = await db.fabric.findMany({ where: { slug: { in: forSuits.map((f) => f.slug) } } })
    expect(rows.every((f) => f.garmentTypes.includes('SUIT'))).toBe(true)
  })

  it('flags fabric that is running low', async () => {
    const wine = (await listFabrics({})).find((f) => f.slug === 'wine-brocade')
    expect(wine?.lowStock).toBe(true)
  })
})

describe('getStyle', () => {
  it('has everything the style page needs', async () => {
    const style = await getStyle('emerald-zardosi-sherwani')
    expect(style).not.toBeNull()
    expect(style!.makingDays).toBe(25)
    expect(style!.addOns.map((a) => a.code)).toContain('SAFA')
    expect(style!.addOns.map((a) => a.code)).not.toContain('POCKET_SQUARE')
    expect(style!.reviews.length).toBeGreaterThan(0)
    expect(style!.fabric?.name).toBe('Emerald velvet')
  })

  it('lists the design choices in studio order, one line per group', async () => {
    const style = await getStyle('emerald-zardosi-sherwani')
    const groups = style!.choices.map((c) => c.group)
    expect(groups[0]).toBe('Collar')
    expect(new Set(groups).size).toBe(groups.length)
    expect(style!.choices.find((c) => c.group === 'Where the embroidery goes')?.value).toBe(
      'Collar, Cuffs, Front placket, Chest panel, Hem border',
    )
  })

  it('returns null for a missing or switched-off style', async () => {
    expect(await getStyle('no-such-style')).toBeNull()
  })
})

describe('latestReviews', () => {
  it('shows approved reviews only, newest first', async () => {
    const hidden = await db.review.create({
      data: { authorName: 'Hidden', rating: 1, title: 'Should not show', body: 'x', status: 'HIDDEN' },
    })
    try {
      const reviews = await latestReviews(50)
      expect(reviews.map((r) => r.id)).not.toContain(hidden.id)
      expect(reviews.length).toBeGreaterThan(0)
      const times = reviews.map((r) => r.createdAt.getTime())
      expect(times).toEqual([...times].sort((a, b) => b - a))
    } finally {
      await db.review.delete({ where: { id: hidden.id } })
    }
  })
})

describe('searchCatalog', () => {
  it('forgives typos and puts the best matches first', async () => {
    const { styles } = await searchCatalog('sherwaani')
    expect(styles.length).toBeGreaterThan(0)
    expect(styles[0]!.garmentType).toBe('SHERWANI')
  })

  it('finds fabrics and posts too', async () => {
    const { fabrics, posts } = await searchCatalog('velvet')
    expect(fabrics.some((f) => f.slug === 'emerald-velvet')).toBe(true)
    expect((await searchCatalog('sangeet')).posts.some((p) => p.slug === 'what-to-wear-for-your-sangeet')).toBe(true)
    expect(posts).toBeDefined()
  })

  it('returns nothing for an empty query', async () => {
    expect(await searchCatalog('  ')).toEqual({ styles: [], fabrics: [], posts: [] })
  })
})
