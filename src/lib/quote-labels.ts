// Quote status names for customers and staff, with badge tones.
import type { QuoteStatus } from '@/generated/prisma/enums'

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  NEW: 'Waiting for a reply',
  QUOTED: 'Quote ready',
  ACCEPTED: 'Accepted',
  DECLINED: 'Closed',
  EXPIRED: 'Expired',
}

export const QUOTE_STATUS_TONES = { NEW: 'gold', QUOTED: 'emerald', ACCEPTED: 'emerald', DECLINED: 'neutral', EXPIRED: 'maroon' } as const
