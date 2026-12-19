// /sitemap.xml, built from the database on each request (styles change from the admin).
import type { MetadataRoute } from 'next'
import { connection } from 'next/server'
import { sitemapEntries } from '@/lib/data/sitemap'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection()
  return sitemapEntries(process.env.APP_URL ?? 'http://localhost:3000')
}
