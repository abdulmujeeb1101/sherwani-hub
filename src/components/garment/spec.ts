// What to draw for a design: the studio's choices turned into drawing instructions.
import type { DesignConfig, EmbroideryLevel, GarmentType, Texture } from '@/lib/domain/types'
import { EMBROIDERY_LEVELS, TEXTURES } from '@/lib/domain/types'
import { brightness, shade, tint } from '@/components/garment/colour'

export type RenderSpec = {
  garmentType: GarmentType
  fabricHex: string
  texture: Texture
  /** BAND, HIGH_BAND, ROUND, SHAWL, NOTCH, PEAK */
  collar: string
  /** KNEE, BELOW_KNEE, CALF, ANKLE, SHORT, HIP */
  length: string
  closure: 'CONCEALED' | 'VISIBLE'
  /** GOLD, BRASS, PEARL, KUNDAN, SELF */
  buttons: string
  embroidery: {
    level: EmbroideryLevel
    colourHex: string
    /** COLLAR, CUFFS, PLACKET, CHEST, BORDER */
    placements: string[]
  }
  /** CHURIDAR, PAJAMA, DHOTI, PATIALA, TROUSER, BREECHES */
  bottom: string
  bottomHex: string
  /** SAFA, STOLE, MOJARI, MALA, BROOCH, KALGI, POCKET_SQUARE */
  addOns: string[]
}

export const IVORY_BOTTOM = '#efe6d2'
export const OWN_FABRIC_HEX = '#cdbb98'

const DEFAULTS: Record<GarmentType, Pick<RenderSpec, 'collar' | 'length' | 'bottom' | 'closure'>> = {
  SHERWANI: { collar: 'BAND', length: 'BELOW_KNEE', bottom: 'CHURIDAR', closure: 'VISIBLE' },
  INDO_WESTERN: { collar: 'HIGH_BAND', length: 'CALF', bottom: 'TROUSER', closure: 'VISIBLE' },
  BANDHGALA: { collar: 'BAND', length: 'HIP', bottom: 'TROUSER', closure: 'VISIBLE' },
  KURTA_SET: { collar: 'ROUND', length: 'KNEE', bottom: 'PAJAMA', closure: 'VISIBLE' },
  NEHRU_JACKET: { collar: 'BAND', length: 'KNEE', bottom: 'CHURIDAR', closure: 'VISIBLE' },
  SUIT: { collar: 'NOTCH', length: 'HIP', bottom: 'TROUSER', closure: 'VISIBLE' },
}

/** Tailored sets have trousers in the same fabric; the rest default to ivory bottoms. */
const MATCHING_BOTTOMS: ReadonlySet<GarmentType> = new Set(['SUIT', 'BANDHGALA'])

export function defaultSpec(garmentType: GarmentType, fabricHex = '#0f6b4f'): RenderSpec {
  return {
    garmentType,
    fabricHex,
    texture: 'PLAIN',
    ...DEFAULTS[garmentType],
    buttons: 'GOLD',
    embroidery: { level: 'NONE', colourHex: '#d4af37', placements: [] },
    bottomHex: MATCHING_BOTTOMS.has(garmentType) ? fabricHex : IVORY_BOTTOM,
    addOns: [],
  }
}

/** Gold, silver, tone-on-tone (a shade of the fabric) or multi-colour thread. */
export function embroideryHex(key: string | undefined, fabricHex: string): string {
  switch (key) {
    case 'SILVER':
      return '#c8cdd3'
    case 'TONE_ON_TONE':
      return brightness(fabricHex) > 0.5 ? shade(fabricHex, 0.28) : tint(fabricHex, 0.32)
    case 'MULTI':
      return '#d99a4e'
    default:
      return '#d4af37'
  }
}

export type RenderCatalog = {
  /** The chosen shop fabric, or null for the customer's own fabric. */
  fabric: { colourHex: string; texture: Texture } | null | undefined
  values: { groupCode: string; code: string; renderKey: string }[]
}

export function specFromDesign(design: DesignConfig, cat: RenderCatalog): RenderSpec {
  const fabricHex = cat.fabric?.colourHex ?? OWN_FABRIC_HEX
  const base = defaultSpec(design.garmentType, fabricHex)

  const keyOf = (group: string, code: string) =>
    cat.values.find((v) => v.groupCode === group && v.code === code)?.renderKey
  const one = (group: string): string | undefined => {
    const chosen = design.options[group]
    const code = Array.isArray(chosen) ? chosen[0] : chosen
    return code === undefined ? undefined : keyOf(group, code)
  }
  const many = (group: string): string[] => {
    const chosen = design.options[group]
    const codes = Array.isArray(chosen) ? chosen : chosen ? [chosen] : []
    return codes.map((c) => keyOf(group, c)).filter((k): k is string => Boolean(k))
  }

  const level = one('embroidery_level')
  const texture = cat.fabric?.texture
  return {
    ...base,
    texture: texture && (TEXTURES as readonly string[]).includes(texture) ? texture : 'PLAIN',
    collar: one('collar') ?? base.collar,
    length: one('length') ?? base.length,
    closure: one('closure') === 'CONCEALED' ? 'CONCEALED' : base.closure,
    buttons: one('buttons') ?? base.buttons,
    embroidery: {
      level: level && (EMBROIDERY_LEVELS as readonly string[]).includes(level) ? (level as EmbroideryLevel) : 'NONE',
      colourHex: embroideryHex(one('embroidery_colour'), fabricHex),
      placements: many('embroidery_placement'),
    },
    bottom: one('bottom') ?? base.bottom,
    addOns: design.addOns.map((c) => keyOf('addons', c)).filter((k): k is string => Boolean(k)),
  }
}
