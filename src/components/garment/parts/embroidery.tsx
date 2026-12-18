// Embroidery in the chosen thread colour, at the chosen places, denser for heavier levels.
import type { ReactNode } from 'react'
import type { EmbroideryLevel } from '@/lib/domain/types'
import { FLARE, hemFor, JACKET_HEM, mirrorPath, pointsAlong } from '@/components/garment/geometry'
import { BAND_TOP } from '@/components/garment/parts/collar'
import type { RenderSpec } from '@/components/garment/spec'

const DEFAULT_PLACES: Record<Exclude<EmbroideryLevel, 'NONE'>, string[]> = {
  MINIMAL: ['COLLAR', 'CUFFS'],
  MEDIUM: ['COLLAR', 'CUFFS', 'PLACKET'],
  HEAVY: ['COLLAR', 'CUFFS', 'PLACKET', 'CHEST', 'BORDER'],
  ALL_OVER: ['COLLAR', 'CUFFS', 'PLACKET', 'CHEST', 'BORDER'],
}
const SCALE: Record<Exclude<EmbroideryLevel, 'NONE'>, number> = {
  MINIMAL: 0.8,
  MEDIUM: 1,
  HEAVY: 1.25,
  ALL_OVER: 1.25,
}

/** A small paisley, centred near (0, 0), about 10 units tall. */
const BUTA = 'M0.6 -5c-2.6 0-4.4 2-4.4 4.6 0 3.1 2.5 5.3 5.8 6.2-1-1.2-1.3-2.3-.9-3.4.6-1.4 2.4-1.8 2.4-3.9C3.5 -3.6 2.2 -5 .6 -5z'

const Dot = ({ x, y, r }: { x: number; y: number; r: number }) => <circle cx={x} cy={y} r={r} />
const Diamond = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <path d={`M${x} ${y - 2.6 * s} L${x + 2 * s} ${y} L${x} ${y + 2.6 * s} L${x - 2 * s} ${y} Z`} />
)

export function Embroidery({ spec, id, outline }: { spec: RenderSpec; id: string; outline: string }) {
  const { level, colourHex: c } = spec.embroidery
  if (level === 'NONE') return null
  const s = SCALE[level]
  const places = new Set(spec.embroidery.placements.length ? spec.embroidery.placements : DEFAULT_PLACES[level])
  const hem = spec.garmentType === 'NEHRU_JACKET' ? JACKET_HEM : hemFor(spec.garmentType, spec.length)
  const flare = spec.garmentType === 'NEHRU_JACKET' ? 0 : FLARE[spec.garmentType]
  const parts: ReactNode[] = []

  if (level === 'ALL_OVER') {
    parts.push(
      <g key="allover">
        <defs>
          <pattern id={`${id}-emb`} width="30" height="30" patternUnits="userSpaceOnUse">
            <path d={BUTA} transform="translate(9 10) scale(0.8)" fill={c} />
            <circle cx="24" cy="24" r="1.3" fill={c} />
          </pattern>
          <clipPath id={`${id}-clip`}>
            <path d={outline} />
          </clipPath>
        </defs>
        <rect x="90" y="95" width="220" height={hem - 90} fill={`url(#${id}-emb)`} clipPath={`url(#${id}-clip)`} opacity="0.55" />
      </g>,
    )
  }

  if (places.has('COLLAR')) {
    if (spec.collar in BAND_TOP) {
      const y = ((BAND_TOP[spec.collar] ?? 98) + 113) / 2
      parts.push(
        <g key="collar">
          {pointsAlong(186, y, 214, y, 8).map((p) => (
            <Dot key={p.x} x={p.x} y={p.y} r={0.95 * s} />
          ))}
        </g>,
      )
    } else if (spec.collar === 'ROUND') {
      parts.push(
        <g key="collar">
          {[...pointsAlong(184, 106, 200, 113, 4), ...pointsAlong(200, 113, 216, 106, 4).slice(1)].map((p) => (
            <Dot key={`${p.x}-${p.y}`} x={p.x} y={p.y} r={0.9 * s} />
          ))}
        </g>,
      )
    } else {
      // Along both lapel edges.
      const edge = [...pointsAlong(180, 108, 171, 152, 5), ...pointsAlong(171, 152, 199, 226, 8).slice(1)]
      parts.push(
        <g key="collar">
          {edge.flatMap((p) => [
            <Dot key={`l${p.x}-${p.y}`} x={p.x + 3} y={p.y} r={0.9 * s} />,
            <Dot key={`r${p.x}-${p.y}`} x={400 - p.x - 3} y={p.y} r={0.9 * s} />,
          ])}
        </g>,
      )
    }
  }

  if (places.has('CUFFS') && spec.garmentType !== 'NEHRU_JACKET') {
    const cuff = 'M104 292 L129 292 L129 312 L103 312 Z'
    parts.push(
      <g key="cuffs" fill="none" strokeWidth={0.8 * s}>
        <path d={cuff} />
        <path d={mirrorPath(cuff)} />
        {level !== 'MINIMAL' && (
          <g fill={c} stroke="none">
            {pointsAlong(107, 302, 126, 302, 5).flatMap((p) => [
              <Diamond key={`l${p.x}`} x={p.x} y={p.y} s={0.7 * s} />,
              <Diamond key={`r${p.x}`} x={400 - p.x} y={p.y} s={0.7 * s} />,
            ])}
          </g>
        )}
      </g>,
    )
  }

  if (places.has('PLACKET') && spec.garmentType !== 'SUIT') {
    const end = spec.garmentType === 'KURTA_SET' ? 168 : hem - 20
    const steps = Math.max(2, Math.floor((end - 122) / 16))
    const pts =
      spec.garmentType === 'INDO_WESTERN'
        ? pointsAlong(208, 122, 178, hem - 30, steps)
        : pointsAlong(200, 122, 200, end, steps)
    parts.push(
      <g key="placket">
        {pts.map((p, i) => (
          <Diamond key={`${p.x}-${p.y}`} x={p.x + (i % 2 === 0 ? -8 : 8)} y={p.y} s={0.75 * s} />
        ))}
      </g>,
    )
  }

  if (places.has('CHEST')) {
    parts.push(
      <g key="chest">
        <path d="M150 150 C176 172 224 172 250 150" fill="none" strokeWidth={2.2 * s} />
        <path d="M152 158 C177 180 223 180 248 158" fill="none" strokeWidth={1.2 * s} strokeDasharray="1.5 3" />
        {level !== 'MINIMAL' && (
          <>
            <path d={BUTA} transform={`translate(168 198) scale(${1.1 * s})`} stroke="none" />
            <path d={BUTA} transform={`translate(232 198) scale(${-1.1 * s} ${1.1 * s})`} stroke="none" />
          </>
        )}
      </g>,
    )
  }

  if (places.has('BORDER')) {
    const left = 141 - flare
    const right = 259 + flare
    parts.push(
      <g key="border">
        <path d={`M${left + 1} ${hem - 22} L${right - 1} ${hem - 22}`} fill="none" strokeWidth={0.9 * s} />
        <path d={`M${left} ${hem - 3} L${right} ${hem - 3}`} fill="none" strokeWidth={0.9 * s} />
        {pointsAlong(left + 8, hem - 12.5, right - 8, hem - 12.5, Math.floor((right - left) / 12)).map((p) => (
          <Diamond key={p.x} x={p.x} y={p.y} s={0.8 * s} />
        ))}
      </g>,
    )
  }

  return (
    <g data-layer="embroidery" data-level={level} fill={c} stroke={c}>
      {parts}
    </g>
  )
}
