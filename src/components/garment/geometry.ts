// Shapes of the outfit on a 400 × 600 canvas (front view, centre line x = 200).
import type { GarmentType } from '@/lib/domain/types'

/** Hem height (y) for each garment type and length; `default` when the length doesn't apply. */
const HEMS: Record<GarmentType, { default: number } & Record<string, number>> = {
  SHERWANI: { KNEE: 405, BELOW_KNEE: 440, CALF: 470, ANKLE: 520, default: 440 },
  INDO_WESTERN: { KNEE: 405, BELOW_KNEE: 440, CALF: 470, ANKLE: 520, default: 470 },
  BANDHGALA: { default: 335 },
  KURTA_SET: { SHORT: 345, KNEE: 405, BELOW_KNEE: 440, default: 405 },
  // The kurta under the jacket; the jacket itself ends at JACKET_HEM.
  NEHRU_JACKET: { SHORT: 345, KNEE: 405, BELOW_KNEE: 440, default: 405 },
  SUIT: { default: 335 },
}

export const JACKET_HEM = 322

export const FLARE: Record<GarmentType, number> = {
  SHERWANI: 14,
  INDO_WESTERN: 18,
  BANDHGALA: 4,
  KURTA_SET: 8,
  NEHRU_JACKET: 8,
  SUIT: 4,
}

export function hemFor(type: GarmentType, length: string): number {
  const hems = HEMS[type]
  return hems[length] ?? hems.default
}

/** Where the outer garment ends: the jacket for a Nehru jacket, otherwise the hem. */
export function outerHem(type: GarmentType, length: string): number {
  return type === 'NEHRU_JACKET' ? JACKET_HEM : hemFor(type, length)
}

/** A coat or kurta body with set-in sleeves left out (they are drawn separately). */
export function coatPath(hem: number, flare: number): string {
  return [
    'M178 103 L133 117',
    'C127 140 128 172 134 205 L140 265',
    `L${140 - flare} ${hem} L${260 + flare} ${hem}`,
    'L260 265 L266 205 C272 172 273 140 267 117',
    'L222 103 C212 109 188 109 178 103 Z',
  ].join(' ')
}

/** A sleeveless waistcoat (Nehru jacket). */
export function vestPath(hem: number): string {
  return [
    'M180 104 L146 118',
    'C151 150 153 172 147 200',
    `L144 ${hem} L256 ${hem}`,
    'L253 200 C247 172 249 150 254 118',
    'L220 104 C212 110 188 110 180 104 Z',
  ].join(' ')
}

export const SLEEVE_LEFT =
  'M133 117 C116 125 109 150 107 190 L103 312 L129 312 L135 215 C136 190 135 160 133 117 Z'
export const SLEEVE_RIGHT = mirrorPath(SLEEVE_LEFT)

/** Mirrors a path drawn with absolute x,y pairs across the centre line. */
export function mirrorPath(d: string): string {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? []
  const out: string[] = []
  let expectX = true
  for (const t of tokens) {
    if (/[A-Za-z]/.test(t)) {
      out.push(t)
      expectX = true
    } else {
      out.push(expectX ? String(400 - Number(t)) : t)
      expectX = !expectX
    }
  }
  return out.join(' ')
}

/** Evenly spaced points from (x1, y1) to (x2, y2), inclusive. */
export function pointsAlong(x1: number, y1: number, x2: number, y2: number, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const t = count === 1 ? 0 : i / (count - 1)
    return { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t }
  })
}
