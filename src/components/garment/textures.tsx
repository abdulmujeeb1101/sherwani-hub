// Fabric looks: flat colour, brocade, velvet sheen, jacquard lattice, raw-silk slubs, linen weave,
// silk sheen. Each returns SVG <defs> and the fill to use.
import type { Texture } from '@/lib/domain/types'
import { shade, tint } from '@/components/garment/colour'

export function textureFill(id: string, texture: Texture, hex: string): string {
  return texture === 'PLAIN' ? hex : `url(#${id}-tex)`
}

export function TextureDefs({ id, texture, hex }: { id: string; texture: Texture; hex: string }) {
  const light = tint(hex, 0.22)
  const dark = shade(hex, 0.14)
  return (
    <>
      {/* Soft shadow at the sides, so the outfit looks rounded. */}
      <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity="0.2" />
        <stop offset="0.22" stopColor="#000" stopOpacity="0" />
        <stop offset="0.78" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.2" />
      </linearGradient>

      {texture === 'SILK' && (
        <linearGradient id={`${id}-tex`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={shade(hex, 0.1)} />
          <stop offset="0.42" stopColor={tint(hex, 0.2)} />
          <stop offset="0.55" stopColor={tint(hex, 0.08)} />
          <stop offset="1" stopColor={shade(hex, 0.12)} />
        </linearGradient>
      )}

      {texture === 'VELVET' && (
        <radialGradient id={`${id}-tex`} cx="0.5" cy="0.35" r="0.8">
          <stop offset="0" stopColor={tint(hex, 0.14)} />
          <stop offset="0.55" stopColor={hex} />
          <stop offset="1" stopColor={shade(hex, 0.38)} />
        </radialGradient>
      )}

      {texture === 'BROCADE' && (
        <pattern id={`${id}-tex`} width="28" height="28" patternUnits="userSpaceOnUse">
          <rect width="28" height="28" fill={hex} />
          <path
            d="M8 4c-3 0-5 2.4-5 5.6 0 3.6 3 6.2 6.8 7.2-1.2-1.4-1.6-2.6-1-4 .7-1.6 2.8-2 2.8-4.6C11.6 5.8 10 4 8 4z"
            fill={light}
            opacity="0.65"
          />
          <circle cx="21" cy="21" r="2.2" fill={light} opacity="0.6" />
          <circle cx="21" cy="7" r="1" fill={light} opacity="0.5" />
          <circle cx="7" cy="22" r="1" fill={light} opacity="0.5" />
        </pattern>
      )}

      {texture === 'JACQUARD' && (
        <pattern id={`${id}-tex`} width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill={hex} />
          <path d="M8 0 L16 8 L8 16 L0 8 Z" fill="none" stroke={light} strokeWidth="0.8" opacity="0.6" />
          <circle cx="8" cy="8" r="1.2" fill={light} opacity="0.55" />
        </pattern>
      )}

      {texture === 'RAW_SILK' && (
        <pattern id={`${id}-tex`} width="40" height="12" patternUnits="userSpaceOnUse">
          <rect width="40" height="12" fill={hex} />
          <path d="M2 3 H16 M22 3 H30 M6 7 H12 M18 7 H36 M0 11 H9 M14 11 H26" stroke={dark} strokeWidth="0.9" />
          <path d="M28 5 H38 M10 9 H16" stroke={light} strokeWidth="0.7" opacity="0.7" />
        </pattern>
      )}

      {texture === 'LINEN' && (
        <pattern id={`${id}-tex`} width="5" height="5" patternUnits="userSpaceOnUse">
          <rect width="5" height="5" fill={hex} />
          <path d="M0 2.5 H5 M2.5 0 V5" stroke={light} strokeWidth="0.5" opacity="0.45" />
        </pattern>
      )}
    </>
  )
}
