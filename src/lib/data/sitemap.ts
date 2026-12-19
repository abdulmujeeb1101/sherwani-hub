// Every public page for search engines: the fixed pages, collections, occasions, active styles and
// policies. Private pages (account, cart, checkout, admin) are never listed.
import type { MetadataRoute } from 'next'
import { db } from '@/lib/db'
import { GARMENT_SLUGS, OCCASIONS } from '@/lib/catalog-routes'
import { POLICY_SLUGS } from '@/lib/policies'

const PAGES = ['', '/collections', '/design', '/fabrics', '/quote', '/book', '/track', '/about', '/faq', '/contact']

export async function sitemapEntries(base: string): Promise<MetadataRoute.Sitemap> {
  const root = base.replace(/\/+$/, '')
  const styles = await db.style.findMany({ where: { active: true }, select: { slug: true, createdAt: true }, orderBy: { createdAt: 'asc' } })
  return [
    ...PAGES.map((p) => ({ url: `${root}${p}`, changeFrequency: 'weekly' as const, priority: p === '' ? 1 : 0.6 })),
    ...Object.keys(GARMENT_SLUGS).map((slug) => ({ url: `${root}/collections/${slug}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...Object.keys(OCCASIONS).map((slug) => ({ url: `${root}/occasions/${slug}`, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...styles.map((s) => ({ url: `${root}/styles/${s.slug}`, lastModified: s.createdAt, changeFrequency: 'monthly' as const, priority: 0.8 })),
    ...POLICY_SLUGS.map((slug) => ({ url: `${root}/policies/${slug}`, changeFrequency: 'yearly' as const, priority: 0.2 })),
  ]
}
