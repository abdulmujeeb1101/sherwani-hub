// Shared names for the business rules. They match the enums in prisma/schema.prisma.
import { z } from 'zod'

export const GARMENT_TYPES = [
  'SHERWANI',
  'INDO_WESTERN',
  'BANDHGALA',
  'KURTA_SET',
  'NEHRU_JACKET',
  'SUIT',
] as const
export type GarmentType = (typeof GARMENT_TYPES)[number]

export const GARMENT_LABELS: Record<GarmentType, string> = {
  SHERWANI: 'Sherwani',
  INDO_WESTERN: 'Indo-western',
  BANDHGALA: 'Bandhgala',
  KURTA_SET: 'Kurta set',
  NEHRU_JACKET: 'Nehru jacket',
  SUIT: 'Suit',
}

/** How a fabric looks in the drawn preview (matches the Texture enum). */
export const TEXTURES = ['PLAIN', 'BROCADE', 'VELVET', 'JACQUARD', 'RAW_SILK', 'LINEN', 'SILK'] as const
export type Texture = (typeof TEXTURES)[number]

export const EMBROIDERY_LEVELS = ['NONE', 'MINIMAL', 'MEDIUM', 'HEAVY', 'ALL_OVER'] as const
export type EmbroideryLevel = (typeof EMBROIDERY_LEVELS)[number]

export const TAX_CLASSES = [
  'APPAREL',
  'FOOTWEAR',
  'JEWELLERY',
  'TAILORING_SERVICE',
  'SERVICE_FEE',
  'SHIPPING',
] as const
export type TaxClass = (typeof TAX_CLASSES)[number]

export type LineKind = 'OUTFIT' | 'ADDON' | 'FEE' | 'SHIPPING'

/** What a customer chose in the design studio. Prices are never part of it. */
export const DesignConfigSchema = z.object({
  garmentType: z.enum(GARMENT_TYPES),
  styleSlug: z.string().max(120).optional(),
  fabric: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('SHOP'), fabricId: z.string().min(1) }),
    z.object({ kind: z.literal('OWN') }),
  ]),
  /** Option group code → chosen value code (or codes, for multi-choice groups). */
  options: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  /** Add-on value codes (safa, mojari, …). */
  addOns: z.array(z.string()).max(10),
  monogram: z.string().regex(/^[A-Z]{1,3}$/, 'Up to 3 capital letters').optional(),
  notes: z.string().max(1000).optional(),
  referenceFileIds: z.array(z.string()).max(5).optional(),
})
export type DesignConfig = z.infer<typeof DesignConfigSchema>
