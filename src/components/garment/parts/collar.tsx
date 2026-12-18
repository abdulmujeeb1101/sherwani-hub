// Collars and lapels: band, high band, round neck, shawl, notch, peak.
import { shade, tint } from '@/components/garment/colour'
import { mirrorPath } from '@/components/garment/geometry'
import type { RenderSpec } from '@/components/garment/spec'

const LAPELS: Record<string, string> = {
  SHAWL: 'M180 104 C168 140 170 190 200 232 L200 120 C192 116 186 110 180 104 Z',
  NOTCH: 'M182 104 L166 146 L176 150 L172 160 L200 232 L200 118 Z',
  PEAK: 'M182 104 L160 136 L178 142 L172 160 L200 232 L200 118 Z',
}

export const BAND_TOP: Record<string, number> = { BAND: 98, HIGH_BAND: 90 }

export function Collar({ spec, fill }: { spec: RenderSpec; fill: string }) {
  const line = shade(spec.fabricHex, 0.34)
  const lapel = LAPELS[spec.collar]
  const top = BAND_TOP[spec.collar] ?? 98

  return (
    <g data-layer="collar" data-collar={spec.collar}>
      {lapel ? (
        <>
          {spec.garmentType === 'SUIT' && (
            // The shirt showing in the V of a suit, with a slim tie.
            <>
              <path d="M186 106 L214 106 L200 232 Z" fill="#faf7f0" stroke="#d8d0c0" />
              <path d="M197 114 L203 114 L205 206 L200 214 L195 206 Z" fill="#7a1f2b" />
            </>
          )}
          <path d={lapel} fill={shade(spec.fabricHex, 0.08)} stroke={line} strokeWidth="1.1" />
          <path d={mirrorPath(lapel)} fill={shade(spec.fabricHex, 0.08)} stroke={line} strokeWidth="1.1" />
        </>
      ) : spec.collar === 'ROUND' ? (
        <path d="M182 103 C188 117 212 117 218 103" fill="none" stroke={line} strokeWidth="1.4" />
      ) : (
        <path
          d={`M182 ${top} C190 ${top - 4} 210 ${top - 4} 218 ${top} L220 113 C210 117 190 117 180 113 Z`}
          fill={fill}
          stroke={line}
          strokeWidth="1.1"
        />
      )}
      {/* a thin highlight on the collar edge */}
      {!lapel && spec.collar !== 'ROUND' && (
        <path d="M182 112 C190 115 210 115 218 112" fill="none" stroke={tint(spec.fabricHex, 0.3)} opacity="0.5" />
      )}
    </g>
  )
}
