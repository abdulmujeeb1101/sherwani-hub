import { describe, expect, it } from 'vitest'
import { buildCsp } from '@/lib/security/csp'

describe('buildCsp', () => {
  it('allows only our own origin by default and never eval in production', () => {
    const csp = buildCsp({ dev: false, analytics: {} })

    expect(csp).toContain("default-src 'self'")
    expect(csp).not.toContain("'unsafe-eval'")
  })

  it("allows 'unsafe-eval' in development", () => {
    expect(buildCsp({ dev: true, analytics: {} })).toContain("'unsafe-eval'")
  })
})
