import { describe, expect, it } from 'vitest'
import { analyticsToLoad } from '@/lib/analytics'
import { POLICY_SLUGS, policyPage } from '@/lib/policies'
import { SettingsSchema } from '@/lib/settings-schema'

const settings = SettingsSchema.parse({})

describe('policy pages', () => {
  it('fills every policy from the shop settings', () => {
    expect(POLICY_SLUGS).toEqual(['privacy', 'terms', 'shipping', 'returns-alterations', 'cancellation-refund', 'grievance-officer'])
    for (const slug of POLICY_SLUGS) {
      const page = policyPage(slug, settings)
      expect(page, slug).not.toBeNull()
      const text = JSON.stringify(page)
      expect(text, slug).toContain(settings.shop.name)
      expect(text, slug).not.toMatch(/undefined|NaN|\[object/)
    }
    expect(JSON.stringify(policyPage('returns-alterations', settings))).toContain(`${settings.policies.alterationDays} days`)
    expect(JSON.stringify(policyPage('grievance-officer', settings))).toContain('[to be confirmed]')
    expect(policyPage('nope', settings)).toBeNull()
  })

  it('the terms say an order whose advance is not paid within 48 hours is cancelled', () => {
    expect(JSON.stringify(policyPage('terms', settings))).toMatch(/not paid within 48 hours[^"]*cancelled/)
  })
})

describe('analyticsToLoad', () => {
  const ids = { ga: 'G-TEST', meta: '123', clarity: 'abc' }
  it('loads nothing without consent, or without an id', () => {
    expect(analyticsToLoad(ids, undefined)).toEqual({})
    expect(analyticsToLoad(ids, 'necessary')).toEqual({})
    expect(analyticsToLoad({}, 'analytics')).toEqual({})
  })
  it('loads only the services that have an id, once analytics are allowed', () => {
    expect(analyticsToLoad(ids, 'analytics')).toEqual(ids)
    expect(analyticsToLoad({ ga: 'G-TEST', meta: '', clarity: undefined }, 'analytics')).toEqual({ ga: 'G-TEST' })
  })
  it('ignores ids that could break out of a script', () => {
    expect(analyticsToLoad({ ga: "G-1');alert(1)//" }, 'analytics')).toEqual({})
  })
})
