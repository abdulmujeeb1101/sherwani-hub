// /robots.txt: search engines may read the shop, not the private pages.
import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/+$/, '')
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/account', '/api', '/cart', '/checkout', '/pay', '/quotes', '/documents', '/dev'] }],
    sitemap: `${base}/sitemap.xml`,
  }
}
