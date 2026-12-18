// Bottom wear: churidar, pajama, dhoti, patiala, trouser, breeches.
import { shade } from '@/components/garment/colour'
import { mirrorPath } from '@/components/garment/geometry'

const LEGS: Record<string, { leg: string; details?: string[]; single?: boolean }> = {
  PAJAMA: { leg: 'M158 300 L198 300 L197 556 L163 556 Z' },
  TROUSER: { leg: 'M160 300 L198 300 L196 556 L166 556 Z', details: ['M181 330 L182 552'] },
  CHURIDAR: {
    leg: 'M159 300 L198 300 L192 556 L171 556 Z',
    details: [512, 522, 532, 542].map((y) => `M171 ${y} C178 ${y + 4} 186 ${y + 4} 193 ${y}`),
  },
  PATIALA: {
    leg: 'M150 300 L198 300 L199 538 C190 552 164 552 157 538 Z',
    details: ['M162 320 C158 400 160 470 162 535', 'M176 316 C173 400 176 480 178 545'],
  },
  BREECHES: {
    leg: 'M152 300 L198 300 L196 470 L191 556 L171 556 L166 470 C158 420 152 360 152 300 Z',
    details: ['M166 470 L196 470'],
  },
  DHOTI: {
    single: true,
    leg: 'M150 300 L250 300 L247 522 C232 542 214 536 203 552 L197 552 C186 536 168 542 153 522 Z',
    details: [
      'M175 320 C170 400 172 470 168 520',
      'M225 320 C230 400 228 470 232 520',
      'M200 310 L200 548',
    ],
  },
}

export function Bottom({ kind, hex }: { kind: string; hex: string }) {
  const shape = LEGS[kind] ?? LEGS.PAJAMA!
  const line = shade(hex, 0.2)
  const paths = shape.single ? [shape.leg] : [shape.leg, mirrorPath(shape.leg)]
  const details = shape.single
    ? (shape.details ?? [])
    : [...(shape.details ?? []), ...(shape.details ?? []).map(mirrorPath)]
  return (
    <g data-layer="bottom" data-bottom={kind}>
      {paths.map((d) => (
        <path key={d} d={d} fill={hex} stroke={line} strokeWidth="1" />
      ))}
      {details.map((d) => (
        <path key={d} d={d} fill="none" stroke={line} strokeWidth="0.9" opacity="0.8" />
      ))}
    </g>
  )
}
