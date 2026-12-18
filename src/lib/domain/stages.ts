// Production stages of one outfit and the rules for moving between them (design §5.7).

export const STAGES = [
  'NEW',
  'FABRIC_READY',
  'CUTTING',
  'EMBROIDERY',
  'STITCHING',
  'TRIAL_READY',
  'ALTERATIONS',
  'FINISHING',
  'READY',
  'DELIVERED',
] as const
export type Stage = (typeof STAGES)[number]

export type StaffRole = 'OWNER' | 'SALES' | 'TAILOR'
export type MeasurementStatus = 'PENDING' | 'STANDARD_SIZE' | 'ESTIMATE' | 'CONFIRMED' | 'NOT_NEEDED'
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'IN_PRODUCTION'
  | 'READY'
  | 'READY_FOR_PICKUP'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CANCELLED'

/** How an order's status reads to the customer. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Waiting for payment',
  CONFIRMED: 'Confirmed',
  IN_PRODUCTION: 'Being made',
  READY: 'Ready',
  READY_FOR_PICKUP: 'Ready to collect',
  DISPATCHED: 'On its way',
  DELIVERED: 'Delivered',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

/** What the customer sees for each stage. */
export const CUSTOMER_STAGE_LABELS: Record<Stage, string> = {
  NEW: 'Order confirmed',
  FABRIC_READY: 'Your fabric is ready',
  CUTTING: 'Cutting has started',
  EMBROIDERY: 'Your outfit is being embroidered',
  STITCHING: 'Your outfit is being stitched',
  TRIAL_READY: 'Ready for your trial',
  ALTERATIONS: 'Making your trial changes',
  FINISHING: 'Final finishing touches',
  READY: 'Ready',
  DELIVERED: 'Delivered',
}

export type TransitionContext = {
  role: StaffRole
  hasEmbroidery: boolean
  measurementStatus: MeasurementStatus
  /** Paise still owed on the order. */
  balanceDue: number
  reason?: string
  /** Owner only: deliver despite a balance due. Needs a reason. */
  override?: boolean
}

export type TransitionRefusal =
  | 'NOT_ALLOWED'
  | 'MEASUREMENTS_NOT_CONFIRMED'
  | 'BALANCE_DUE'
  | 'REASON_REQUIRED'
  | 'SKIP_NOT_ALLOWED'

/** The stages an item may move forward to. */
export function nextStages(from: Stage, hasEmbroidery: boolean): Stage[] {
  switch (from) {
    case 'NEW':
      return ['FABRIC_READY']
    case 'FABRIC_READY':
      return ['CUTTING']
    case 'CUTTING':
      return hasEmbroidery ? ['EMBROIDERY'] : ['STITCHING']
    case 'EMBROIDERY':
      return ['STITCHING']
    case 'STITCHING':
      return ['TRIAL_READY']
    case 'TRIAL_READY':
      return ['ALTERATIONS', 'FINISHING']
    case 'ALTERATIONS':
      return ['TRIAL_READY', 'FINISHING']
    case 'FINISHING':
      return ['READY']
    case 'READY':
      return ['DELIVERED']
    case 'DELIVERED':
      return []
  }
}

/** The one step back owner and sales may take (with a reason). Delivered items never go back. */
function previousStage(from: Stage, hasEmbroidery: boolean): Stage | null {
  switch (from) {
    case 'NEW':
    case 'DELIVERED':
      return null
    case 'STITCHING':
      return hasEmbroidery ? 'EMBROIDERY' : 'CUTTING'
    case 'ALTERATIONS':
    case 'FINISHING':
      return 'TRIAL_READY'
    case 'TRIAL_READY':
      return 'STITCHING'
    default:
      return STAGES[STAGES.indexOf(from) - 1] ?? null
  }
}

export function canTransition(
  from: Stage,
  to: Stage,
  ctx: TransitionContext,
): { ok: true } | { ok: false; reason: TransitionRefusal } {
  if (nextStages(from, ctx.hasEmbroidery).includes(to)) {
    if (to === 'DELIVERED' && ctx.role === 'TAILOR') return { ok: false, reason: 'NOT_ALLOWED' }
    if (to === 'CUTTING' && ctx.measurementStatus !== 'CONFIRMED') {
      return { ok: false, reason: 'MEASUREMENTS_NOT_CONFIRMED' }
    }
    if (to === 'DELIVERED' && ctx.balanceDue > 0) {
      if (!(ctx.role === 'OWNER' && ctx.override)) return { ok: false, reason: 'BALANCE_DUE' }
      if (!ctx.reason?.trim()) return { ok: false, reason: 'REASON_REQUIRED' }
    }
    return { ok: true }
  }

  if (previousStage(from, ctx.hasEmbroidery) === to) {
    if (ctx.role === 'TAILOR') return { ok: false, reason: 'NOT_ALLOWED' }
    if (!ctx.reason?.trim()) return { ok: false, reason: 'REASON_REQUIRED' }
    return { ok: true }
  }

  return STAGES.indexOf(to) > STAGES.indexOf(from)
    ? { ok: false, reason: 'SKIP_NOT_ALLOWED' }
    : { ok: false, reason: 'NOT_ALLOWED' }
}

/** Customers may change an item's design and measurements only before cutting starts. */
export function isCustomerEditable(stage: Stage | null): boolean {
  return stage === null || stage === 'NEW' || stage === 'FABRIC_READY'
}

/** The order's status, worked out from its items and payments. */
export function deriveOrderStatus(o: {
  cancelled: boolean
  amountPaid: number
  advanceDue: number
  total: number
  fulfilment: 'PICKUP' | 'COURIER_IN' | 'COURIER_INTL'
  dispatched: boolean
  items: ReadonlyArray<{ stage: Stage | null }>
}): OrderStatus {
  if (o.cancelled) return 'CANCELLED'
  if (o.amountPaid < o.advanceDue) return 'PENDING_PAYMENT'

  const stages = o.items.map((i) => i.stage).filter((s): s is Stage => s !== null)
  const fullyPaid = o.amountPaid >= o.total
  if (stages.length === 0) return fullyPaid ? 'COMPLETED' : 'CONFIRMED'

  if (stages.every((s) => s === 'DELIVERED')) return fullyPaid ? 'COMPLETED' : 'DELIVERED'
  const allReady = stages.every((s) => s === 'READY' || s === 'DELIVERED')
  if (allReady && o.dispatched) return 'DISPATCHED'
  if (allReady) return o.fulfilment === 'PICKUP' ? 'READY_FOR_PICKUP' : 'READY'
  if (stages.some((s) => s !== 'NEW')) return 'IN_PRODUCTION'
  return 'CONFIRMED'
}
