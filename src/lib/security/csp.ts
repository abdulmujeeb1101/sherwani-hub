export type CspOptions = {
  dev: boolean
  /** Analytics IDs (empty = off). Task 32 adds their hosts to the policy. */
  analytics: { ga?: string; meta?: string; clarity?: string }
}

/** The Content-Security-Policy header value sent with every page. */
export function buildCsp(opts: CspOptions): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    // Next.js inlines its bootstrap scripts; Razorpay Checkout loads its own script.
    // React and Next.js need eval only in development.
    'script-src': [
      "'self'",
      "'unsafe-inline'",
      'https://checkout.razorpay.com',
      ...(opts.dev ? ["'unsafe-eval'"] : []),
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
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
