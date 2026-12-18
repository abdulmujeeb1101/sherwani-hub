// URL names for garment types and occasions, and their display labels.
import { GARMENT_LABELS, type GarmentType } from '@/lib/domain/types'

export const GARMENT_SLUGS: Record<string, GarmentType> = {
  sherwanis: 'SHERWANI',
  'indo-western': 'INDO_WESTERN',
  bandhgala: 'BANDHGALA',
  'kurta-sets': 'KURTA_SET',
  'nehru-jackets': 'NEHRU_JACKET',
  suits: 'SUIT',
}

export const slugForGarment = (g: GarmentType) =>
  Object.entries(GARMENT_SLUGS).find(([, type]) => type === g)?.[0] ?? 'sherwanis'

export const GARMENT_PLURALS: Record<GarmentType, string> = {
  SHERWANI: 'Sherwanis',
  INDO_WESTERN: 'Indo-western',
  BANDHGALA: 'Bandhgala & Jodhpuri',
  KURTA_SET: 'Kurta sets',
  NEHRU_JACKET: 'Nehru jacket sets',
  SUIT: 'Suits',
}

export const OCCASIONS: Record<string, string> = {
  wedding: 'Wedding',
  reception: 'Reception',
  sangeet: 'Sangeet',
  mehendi: 'Mehendi',
  haldi: 'Haldi',
  eid: 'Eid',
  festive: 'Festive',
  party: 'Party',
}

export const EMBROIDERY_LABELS: Record<string, string> = {
  NONE: 'No embroidery',
  MINIMAL: 'Minimal',
  MEDIUM: 'Medium',
  HEAVY: 'Heavy',
  ALL_OVER: 'All over',
}

export const garmentLabel = (g: GarmentType) => GARMENT_LABELS[g]
