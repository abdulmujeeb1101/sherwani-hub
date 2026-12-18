// Body measurements (design §5.3). Lengths are stored in cm; weight in kg; foot size is UK size.

/** Every measurement, with the range a real person falls in. */
export const MEASUREMENT_RANGES = {
  // upper body (cm)
  neck: [30, 60],
  chest: [70, 170],
  stomach: [60, 180],
  seat: [70, 180],
  shoulder: [35, 65],
  sleeve: [45, 80],
  armhole: [35, 70],
  bicep: [22, 55],
  wrist: [13, 25],
  garment_length: [60, 150],
  // lower body (cm)
  waist: [55, 170],
  thigh: [40, 90],
  knee: [30, 60],
  calf: [25, 60],
  bottom: [12, 50],
  outseam: [80, 125],
  inseam: [60, 100],
  rise: [18, 45],
  // other
  height: [140, 215],
  head: [50, 65],
  weight_kg: [35, 200],
  foot_size: [5, 14],
} as const satisfies Record<string, readonly [number, number]>

export type MeasurementField = keyof typeof MEASUREMENT_RANGES
export const MEASUREMENT_FIELDS = Object.keys(MEASUREMENT_RANGES) as MeasurementField[]
/** Fields that are not lengths, so never converted between inches and cm. */
const NOT_LENGTHS: ReadonlySet<MeasurementField> = new Set(['weight_kg', 'foot_size'])

export type Measurements = Partial<Record<MeasurementField, number>>
export type Unit = 'in' | 'cm'
export const STANDARD_SIZES = ['S', 'M', 'L', 'XL', 'XXL', '3XL'] as const
export type StandardSize = (typeof STANDARD_SIZES)[number]

const round2 = (v: number) => Math.round(v * 100) / 100
const roundHalf = (v: number) => Math.round(v * 2) / 2

export function toCm(value: number, unit: Unit): number {
  return unit === 'cm' ? value : round2(value * 2.54)
}

export function fromCm(cm: number, unit: Unit): number {
  return unit === 'cm' ? cm : round2(cm / 2.54)
}

export function isLengthField(field: MeasurementField): boolean {
  return !NOT_LENGTHS.has(field)
}

const CHEST_BY_SIZE: Record<StandardSize, number> = {
  S: 91.4, M: 96.5, L: 106.7, XL: 111.8, XXL: 116.8, '3XL': 121.9,
}

/** A size-chart starting point; the tailor adjusts it at the trial. */
export function standardSize(size: StandardSize): Measurements {
  const chest = CHEST_BY_SIZE[size]
  const step = (chest - CHEST_BY_SIZE.M) / 5.08 // one size ≈ 2 inches of chest
  return {
    chest,
    stomach: roundHalf(chest - 6),
    seat: roundHalf(chest + 3),
    waist: roundHalf(chest - 12),
    neck: roundHalf(38.5 + step * 1.25),
    shoulder: roundHalf(44.5 + step * 1.25),
    sleeve: roundHalf(63.5 + step * 0.6),
    armhole: roundHalf(chest * 0.48),
    bicep: roundHalf(chest * 0.32),
    wrist: roundHalf(16.5 + step * 0.4),
    thigh: roundHalf(chest * 0.58),
    knee: roundHalf(38 + step * 0.8),
  }
}

/**
 * A rough set from height, weight and build. Always labelled "Estimate — confirmed at trial":
 * it stands in for measuring from photos until a body-scan service is connected.
 */
export function estimateMeasurements(i: {
  heightCm: number
  weightKg: number
  build: 'SLIM' | 'AVERAGE' | 'HEAVY'
}): Measurements {
  const h = i.heightCm
  const bmiOver22 = i.weightKg / (h / 100) ** 2 - 22
  const buildAdj = { SLIM: -3, AVERAGE: 0, HEAVY: 4 }[i.build]
  const chest = 0.54 * h + 1.2 * bmiOver22 + buildAdj
  const stomach = chest - 8 + 1.5 * bmiOver22 + buildAdj * 0.5
  const seat = chest + 3
  const raw: Measurements = {
    height: h,
    weight_kg: i.weightKg,
    chest,
    stomach,
    seat,
    waist: stomach - 4,
    neck: 0.21 * h + 0.5 * bmiOver22,
    shoulder: 0.26 * h,
    sleeve: 0.36 * h,
    armhole: chest * 0.47,
    bicep: chest * 0.32,
    wrist: 0.095 * h,
    thigh: seat * 0.58,
    knee: 0.22 * h,
    calf: 0.22 * h - 1,
    bottom: 0.1 * h,
    outseam: 0.59 * h,
    inseam: 0.45 * h,
    rise: 0.15 * h,
    head: 57,
  }
  return clampToRanges(raw)
}

/** Field → problem, for values out of range or fields that don't exist. Empty when all fine. */
export function validateMeasurements(values: Record<string, unknown>): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const [field, value] of Object.entries(values)) {
    const range = MEASUREMENT_RANGES[field as MeasurementField]
    if (!range) {
      errors[field] = 'Unknown measurement'
      continue
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      errors[field] = 'Enter a number'
      continue
    }
    const [min, max] = range
    if (value < min || value > max) errors[field] = `Should be between ${min} and ${max}`
  }
  return errors
}

function clampToRanges(values: Measurements): Measurements {
  const out: Measurements = {}
  for (const [field, value] of Object.entries(values) as [MeasurementField, number][]) {
    const [min, max] = MEASUREMENT_RANGES[field]
    out[field] = isLengthField(field) ? roundHalf(Math.min(max, Math.max(min, value))) : value
  }
  return out
}
