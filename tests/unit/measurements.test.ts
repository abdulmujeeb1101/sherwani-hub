import { describe, expect, it } from 'vitest'
import {
  estimateMeasurements,
  fromCm,
  standardSize,
  toCm,
  validateMeasurements,
} from '@/lib/domain/measurements'

describe('units', () => {
  it('converts inches to cm and back, to 2 decimals', () => {
    expect(toCm(42, 'in')).toBe(106.68)
    expect(fromCm(106.68, 'in')).toBe(42)
    expect(toCm(100, 'cm')).toBe(100)
  })
})

describe('standardSize', () => {
  it('gives the size chart chest for each size', () => {
    expect(standardSize('S').chest).toBe(91.4)
    expect(standardSize('L').chest).toBe(106.7)
    expect(standardSize('3XL').chest).toBe(121.9)
  })

  it('gives a full, plausible set of measurements', () => {
    expect(validateMeasurements(standardSize('M'))).toEqual({})
  })
})

describe('estimateMeasurements', () => {
  it('gives a plausible chest for an average build', () => {
    const chest = estimateMeasurements({ heightCm: 175, weightKg: 75, build: 'AVERAGE' }).chest!
    expect(chest).toBeGreaterThanOrEqual(95)
    expect(chest).toBeLessThanOrEqual(110)
  })

  it('grows with build', () => {
    const chest = (build: 'SLIM' | 'AVERAGE' | 'HEAVY') =>
      estimateMeasurements({ heightCm: 175, weightKg: 75, build }).chest!
    expect(chest('SLIM')).toBeLessThan(chest('AVERAGE'))
    expect(chest('AVERAGE')).toBeLessThan(chest('HEAVY'))
  })

  it('keeps every estimate within the plausible ranges', () => {
    for (const [heightCm, weightKg] of [[160, 50], [175, 75], [190, 110]] as const) {
      const values = estimateMeasurements({ heightCm, weightKg, build: 'AVERAGE' })
      expect(validateMeasurements(values)).toEqual({})
    }
  })
})

describe('validateMeasurements', () => {
  it('flags an impossible chest', () => {
    expect(validateMeasurements({ chest: 300 })).toHaveProperty('chest')
  })

  it('flags a field it does not know', () => {
    expect(validateMeasurements({ tail: 10 })).toHaveProperty('tail')
  })

  it('accepts a normal set', () => {
    expect(validateMeasurements({ chest: 101.6, waist: 86, height: 175, weight_kg: 72, foot_size: 9 })).toEqual({})
  })
})
