import { describe, expect, it } from 'vitest'
import { needsTwoStepSetup } from '@/lib/auth/permissions'

describe('needsTwoStepSetup', () => {
  it('asks only an owner without 2-step sign-in, and only in production', () => {
    expect(needsTwoStepSetup({ role: 'OWNER', totpSecret: null }, 'production')).toBe(true)
    expect(needsTwoStepSetup({ role: 'OWNER', totpSecret: 'JBSWY3DPEHPK3PXP' }, 'production')).toBe(false)
    expect(needsTwoStepSetup({ role: 'SALES', totpSecret: null }, 'production')).toBe(false)
    expect(needsTwoStepSetup({ role: 'TAILOR', totpSecret: null }, 'production')).toBe(false)
    expect(needsTwoStepSetup({ role: 'OWNER', totpSecret: null }, 'development')).toBe(false)
  })
})
