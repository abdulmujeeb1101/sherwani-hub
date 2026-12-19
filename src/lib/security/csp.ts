export type CspOptions = {
  dev: boolean
  /** Analytics IDs (empty = off). Each service's hosts are allowed only when its id is set. */
  analytics: { ga?: string; meta?: string; clarity?: string }
}

/** Hosts each analytics service loads from and reports to. */
const ANALYTICS_HOSTS = {
  ga: {
    script: ['https://www.googletagmanager.com'],
    connect: ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://www.googletagmanager.com'],
    img: ['https://*.google-analytics.com', 'https://www.googletagmanager.com'],
  },
  meta: {
    script: ['https://connect.facebook.net'],
    connect: ['https://www.facebook.com', 'https://connect.facebook.net'],
    img: ['https://www.facebook.com'],
  },
  clarity: {
    script: ['https://www.clarity.ms', 'https://*.clarity.ms'],
    connect: ['https://*.clarity.ms'],
    img: ['https://*.clarity.ms', 'https://c.bing.com'],
  },
} as const

/** The Content-Security-Policy header value sent with every page. */
export function buildCsp(opts: CspOptions): string {
  const on = (Object.keys(ANALYTICS_HOSTS) as (keyof typeof ANALYTICS_HOSTS)[]).filter((k) => opts.analytics[k]?.trim())
  const hosts = (kind: 'script' | 'connect' | 'img') => on.flatMap((k) => ANALYTICS_HOSTS[k][kind])
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    // Next.js inlines its bootstrap scripts; Razorpay Checkout loads its own script.
    // React and Next.js need eval only in development.
    'script-src': [
      "'self'",
      "'unsafe-inline'",
      'https://checkout.razorpay.com',
      ...hosts('script'),
      ...(opts.dev ? ["'unsafe-eval'"] : []),
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...hosts('img')],
    'font-src': ["'self'"],
    'connect-src': ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com', ...hosts('connect')],
    // Razorpay Checkout's frames, and the Google Maps embed on the contact page.
    'frame-src': [
      'https://api.razorpay.com',
      'https://checkout.razorpay.com',
      'https://maps.google.com',
      'https://www.google.com',
    ],
    'frame-ancestors': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'object-src': ["'none'"],
  }

  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ')
}
