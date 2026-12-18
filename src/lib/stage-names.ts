// Stage names as the shop's staff say them (customers see CUSTOMER_STAGE_LABELS instead).
import type { Stage } from '@/lib/domain/stages'

export const STAGE_NAMES: Record<Stage, string> = {
  NEW: 'New',
  FABRIC_READY: 'Fabric ready',
  CUTTING: 'Cutting',
  EMBROIDERY: 'Embroidery',
  STITCHING: 'Stitching',
  TRIAL_READY: 'Trial ready',
  ALTERATIONS: 'Alterations',
  FINISHING: 'Finishing',
  READY: 'Ready',
  DELIVERED: 'Delivered',
}
