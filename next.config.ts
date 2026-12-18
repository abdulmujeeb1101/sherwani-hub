import type { NextConfig } from 'next'
// Relative import (not `@/`), so loading this config never depends on alias resolution.
import { buildCsp } from './src/lib/security/csp'

const dev = process.env.NODE_ENV === 'development'
const production = process.env.NODE_ENV === 'production'

const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: buildCsp({
      dev,
      analytics: {
        ga: process.env.NEXT_PUBLIC_GA_ID,
        meta: process.env.NEXT_PUBLIC_META_PIXEL_ID,
        clarity: process.env.NEXT_PUBLIC_CLARITY_ID,
      },
    }),
  },
  ...(production
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]
    : []),
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    localPatterns: [{ pathname: '/media/**' }],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default nextConfig
