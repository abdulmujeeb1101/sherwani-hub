import { describe, expect, it } from 'vitest'
import { designSummary, embroideryLevelOf } from '@/lib/domain/design'
import type { DesignConfig } from '@/lib/domain/types'

const catalog = {
  fabrics: [{ id: 'f1', name: 'Emerald velvet' }],
  groups: [
    { code: 'collar', name: 'Collar', values: [{ code: 'BAND', label: 'Band collar' }] },
    { code: 'embroidery_level', name: 'Embroidery', values: [{ code: 'NONE', label: 'None' }, { code: 'HEAVY', label: 'Heavy' }] },
    { code: 'embroidery_type', name: 'Embroidery type', values: [{ code: 'ZARDOSI', label: 'Zardosi' }] },
    {
      code: 'embroidery_placement',
      name: 'Where the embroidery goes',
      values: [{ code: 'COLLAR', label: 'Collar' }, { code: 'CUFFS', label: 'Cuffs' }],
    },
    { code: 'addons', name: 'Complete the look', values: [{ code: 'SAFA', label: 'Safa' }, { code: 'MALA', label: 'Pearl mala' }] },
    { code: 'monogram', name: 'Monogram', values: [{ code: 'YES', label: 'Add a monogram' }] },
  ],
}

const base: DesignConfig = {
  garmentType: 'SHERWANI',
  styleSlug: 'emerald-zardosi-sherwani',
  fabric: { kind: 'SHOP', fabricId: 'f1' },
  options: { collar: 'BAND', embroidery_level: 'HEAVY', embroidery_type: 'ZARDOSI', embroidery_placement: ['COLLAR', 'CUFFS'] },
  addOns: ['SAFA', 'MALA'],
}

describe('designSummary', () => {
  it('lists the choices in words, in catalogue order', () => {
    expect(designSummary({ ...base, monogram: 'AM', notes: 'Slightly longer sleeves' }, catalog)).toEqual([
      { label: 'Fabric', value: 'Emerald velvet' },
      { label: 'Collar', value: 'Band collar' },
      { label: 'Embroidery', value: 'Heavy' },
      { label: 'Embroidery type', value: 'Zardosi' },
      { label: 'Where the embroidery goes', value: 'Collar, Cuffs' },
      { label: 'Complete the look', value: 'Safa, Pearl mala' },
      { label: 'Monogram', value: 'AM' },
      { label: 'Notes', value: 'Slightly longer sleeves' },
    ])
  })

  it("leaves out embroidery details when there is no embroidery, and names the customer's own fabric", () => {
    const plain = { ...base, fabric: { kind: 'OWN' as const }, options: { ...base.options, embroidery_level: 'NONE' }, addOns: [] }
    expect(designSummary(plain, catalog)).toEqual([
      { label: 'Fabric', value: 'Your own fabric' },
      { label: 'Collar', value: 'Band collar' },
      { label: 'Embroidery', value: 'None' },
    ])
  })
})

describe('embroideryLevelOf', () => {
  it('reads the level, and treats a missing or unknown one as none', () => {
    expect(embroideryLevelOf(base)).toBe('HEAVY')
    expect(embroideryLevelOf({ ...base, options: {} })).toBe('NONE')
    expect(embroideryLevelOf({ ...base, options: { embroidery_level: 'LOTS' } })).toBe('NONE')
  })
})
