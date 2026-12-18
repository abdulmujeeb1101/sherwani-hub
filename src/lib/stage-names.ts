// Stage names as the shop's staff say them (customers see CUSTOMER_STAGE_LABELS instead).
import type { OrderStatus, Stage } from '@/lib/domain/stages'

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

/** Badge colour for an order's status on staff screens. */
export function orderStatusTone(status: OrderStatus): 'emerald' | 'gold' | 'maroon' | 'neutral' {
  if (status === 'CANCELLED') return 'maroon'
  if (status === 'PENDING_PAYMENT') return 'gold'
  if (status === 'COMPLETED' || status === 'DELIVERED') return 'neutral'
  return 'emerald'
}
