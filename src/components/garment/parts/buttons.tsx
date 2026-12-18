// Front buttons (only for a visible closure): gold, antique brass, pearl, kundan or self-fabric.
import { shade } from '@/components/garment/colour'
import { hemFor, pointsAlong } from '@/components/garment/geometry'
import type { RenderSpec } from '@/components/garment/spec'

function positions(spec: RenderSpec): { x: number; y: number }[] {
  const hem = hemFor(spec.garmentType, spec.length)
  const column = (from: number, to: number, step: number) =>
    Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => ({ x: 200, y: from + i * step }))
  switch (spec.garmentType) {
    case 'SHERWANI':
      return column(126, Math.min(hem - 40, 360), 24)
    case 'INDO_WESTERN':
      return pointsAlong(212, 124, 188, 300, 7)
    case 'BANDHGALA':
      return column(126, 300, 29)
    case 'KURTA_SET':
      return column(124, 156, 16)
    case 'NEHRU_JACKET':
      return column(126, 300, 25)
    case 'SUIT':
      return [
        { x: 200, y: 252 },
        { x: 200, y: 284 },
      ]
  }
}

export function Buttons({ spec }: { spec: RenderSpec }) {
  if (spec.closure !== 'VISIBLE') return null
  const r = spec.garmentType === 'KURTA_SET' ? 2.4 : 3.4
  return (
    <g data-layer="buttons" data-buttons={spec.buttons}>
      {positions(spec).map(({ x, y }) => (
        <ButtonDot key={`${x}-${y}`} x={x} y={y} r={r} kind={spec.buttons} fabricHex={spec.fabricHex} />
      ))}
    </g>
  )
}

function ButtonDot({ x, y, r, kind, fabricHex }: { x: number; y: number; r: number; kind: string; fabricHex: string }) {
  switch (kind) {
    case 'BRASS':
      return <circle cx={x} cy={y} r={r} fill="#9c7a3c" stroke="#5e4720" strokeWidth="0.8" />
    case 'PEARL':
      return (
        <g>
          <circle cx={x} cy={y} r={r} fill="#f7f2e6" stroke="#cfc4ab" strokeWidth="0.8" />
          <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.3} fill="#ffffff" />
        </g>
      )
    case 'KUNDAN':
      return (
        <g>
          <circle cx={x} cy={y} r={r + 0.6} fill="#d4af37" stroke="#8c6a2f" strokeWidth="0.8" />
          <circle cx={x} cy={y} r={r * 0.55} fill="#7a1f2b" />
        </g>
      )
    case 'SELF':
      return <circle cx={x} cy={y} r={r} fill={shade(fabricHex, 0.2)} stroke={shade(fabricHex, 0.45)} strokeWidth="0.8" />
    default:
      return (
        <g>
          <circle cx={x} cy={y} r={r} fill="#d4af37" stroke="#8c6a2f" strokeWidth="0.8" />
          <circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.3} fill="#f3e2a6" />
        </g>
      )
  }
}
