import { describe, expect, it } from 'vitest'
import { buildCsp } from '@/lib/security/csp'

const directive = (csp: string, name: string) => csp.split('; ').find((d) => d.startsWith(`${name} `)) ?? ''

describe('buildCsp', () => {
  it("allows eval only in development", () => {
    expect(directive(buildCsp({ dev: true, analytics: {} }), 'script-src')).toContain("'unsafe-eval'")
    expect(buildCsp({ dev: false, analytics: {} })).not.toContain("'unsafe-eval'")
  })

  it('keeps the base rules', () => {
    const csp = buildCsp({ dev: false, analytics: {} })
    expect(directive(csp, 'default-src')).toBe("default-src 'self'")
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'")
    expect(directive(csp, 'object-src')).toBe("object-src 'none'")
    expect(directive(csp, 'frame-src')).toContain('https://maps.google.com')
    expect(directive(csp, 'script-src')).toContain('https://checkout.razorpay.com')
  })

  it('adds analytics hosts only for the services that have an id', () => {
    const none = buildCsp({ dev: false, analytics: {} })
    expect(none).not.toMatch(/googletagmanager|facebook|clarity/)
    const ga = buildCsp({ dev: false, analytics: { ga: 'G-1' } })
    expect(directive(ga, 'script-src')).toContain('https://www.googletagmanager.com')
    expect(directive(ga, 'connect-src')).toContain('https://*.google-analytics.com')
    expect(ga).not.toMatch(/facebook|clarity/)
    const all = buildCsp({ dev: false, analytics: { ga: 'G-1', meta: '1', clarity: 'c' } })
    expect(directive(all, 'script-src')).toContain('https://connect.facebook.net')
    expect(directive(all, 'img-src')).toContain('https://www.facebook.com')
    expect(directive(all, 'script-src')).toContain('https://www.clarity.ms')
    expect(directive(all, 'connect-src')).toContain('https://*.clarity.ms')
  })
})
