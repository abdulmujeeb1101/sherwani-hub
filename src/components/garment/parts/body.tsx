// The upper garment: coat, kurta, jacket, or a Nehru jacket over a kurta.
import { shade } from '@/components/garment/colour'
import {
  coatPath,
  FLARE,
  hemFor,
  JACKET_HEM,
  SLEEVE_LEFT,
  SLEEVE_RIGHT,
  vestPath,
} from '@/components/garment/geometry'
import type { RenderSpec } from '@/components/garment/spec'

const KURTA_UNDER = '#f4ecdb'

/** The outline of the outermost garment, used to clip all-over embroidery. */
export function outerOutline(spec: RenderSpec): string {
  return spec.garmentType === 'NEHRU_JACKET'
    ? vestPath(JACKET_HEM)
    : coatPath(hemFor(spec.garmentType, spec.length), FLARE[spec.garmentType])
}

export function Body({ spec, fill, id }: { spec: RenderSpec; fill: string; id: string }) {
  const hem = hemFor(spec.garmentType, spec.length)
  const flare = FLARE[spec.garmentType]
  const line = shade(spec.fabricHex, 0.32)
  const coat = coatPath(hem, flare)

  if (spec.garmentType === 'NEHRU_JACKET') {
    const kurtaLine = shade(KURTA_UNDER, 0.18)
    const vest = vestPath(JACKET_HEM)
    return (
      <g data-layer="body" data-hem={hem}>
        <path d={SLEEVE_LEFT} fill={KURTA_UNDER} stroke={kurtaLine} />
        <path d={SLEEVE_RIGHT} fill={KURTA_UNDER} stroke={kurtaLine} />
        <path d={coat} fill={KURTA_UNDER} stroke={kurtaLine} />
        <path d={`M200 112 L200 ${hem}`} stroke={kurtaLine} />
        <path d={vest} fill={fill} stroke={line} strokeWidth="1.2" />
        <path d={vest} fill={`url(#${id}-shade)`} />
        <path d={`M200 112 L200 ${JACKET_HEM}`} stroke={line} />
      </g>
    )
  }

  return (
    <g data-layer="body" data-hem={hem}>
      <path d={SLEEVE_LEFT} fill={fill} stroke={line} strokeWidth="1.2" />
      <path d={SLEEVE_RIGHT} fill={fill} stroke={line} strokeWidth="1.2" />
      <path d={SLEEVE_LEFT} fill={`url(#${id}-shade)`} opacity="0.7" />
      <path d={SLEEVE_RIGHT} fill={`url(#${id}-shade)`} opacity="0.7" />
      <path d={coat} fill={fill} stroke={line} strokeWidth="1.2" />
      <path d={coat} fill={`url(#${id}-shade)`} />
      {spec.garmentType === 'INDO_WESTERN' ? (
        // Asymmetric front: the opening runs from the right of the neck to the left hem.
        <path
          d={`M214 110 C206 200 188 330 ${150 - flare * 0.4} ${hem}`}
          fill="none"
          stroke={line}
          strokeWidth="1.4"
        />
      ) : spec.garmentType === 'KURTA_SET' ? (
        <>
          <path d="M200 112 L200 168" stroke={line} />
          {/* side slits */}
          <path d={`M${146 - flare / 2} ${hem - 38} L${140 - flare} ${hem}`} stroke={line} fill="none" />
          <path d={`M${254 + flare / 2} ${hem - 38} L${260 + flare} ${hem}`} stroke={line} fill="none" />
        </>
      ) : (
        <path d={`M200 112 L200 ${hem}`} stroke={line} />
      )}
    </g>
  )
}
