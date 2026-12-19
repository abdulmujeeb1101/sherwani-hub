'use server'
// The walk-in screen's buttons: open the studio for a style, price the order, and place it with
// the advance paid at the counter. Owner and sales only.
import { requireStaff } from '@/lib/auth/session'
import { loadStudioCatalog, quoteDesign, styleStartDesign, type StudioCatalog } from '@/lib/data/studio'
import { createWalkInOrder, previewWalkIn, type WalkInDraft, type WalkInErrorCode, type WalkInInput } from '@/lib/data/walk-in'
import type { StudioQuote } from '@/actions/studio'
import type { DesignConfig } from '@/lib/domain/types'
import { formatINR } from '@/lib/money'

export type WalkInStudio = { styleName: string; design: DesignConfig; catalog: StudioCatalog; quote: StudioQuote }

/** Everything the studio needs to start from a style. */
export async function walkInStudio(styleSlug: string): Promise<WalkInStudio | null> {
  await requireStaff('OWNER', 'SALES')
  if (typeof styleSlug !== 'string' || styleSlug.length > 120) return null
  const start = await styleStartDesign(styleSlug)
  if (!start) return null
  const [catalog, quote] = await Promise.all([loadStudioCatalog(start.design.garmentType), quoteDesign(start.design)])
  return { styleName: start.name, design: start.design, catalog, quote: quote.ok ? { ok: true, price: quote.price } : quote }
}

const MESSAGES: Partial<Record<WalkInErrorCode, string>> = {
  NOT_ALLOWED: "Your role can't take orders.",
  BAD_INPUT: 'Please check the details.',
  INVALID_PHONE: 'Enter a valid phone number (with the country code if not Indian).',
  BAD_MEASUREMENTS: 'Some measurements are outside the usual range.',
  ITEM_PROBLEM: 'An outfit has a choice that is no longer offered. Remove it and add it again.',
  BAD_EVENT_DATE: 'Choose a real event date.',
  DEADLINE_NOT_POSSIBLE: "We can't have it ready by the event date, even with rush.",
  ADVANCE_TOO_LOW: 'That is less than the advance needed.',
  ADVANCE_TOO_HIGH: 'That is more than the order total.',
  EMPTY_CART: 'Add an outfit first.',
}

const explain = (code: WalkInErrorCode, item?: number) => (item === undefined ? '' : `Outfit ${item + 1}: `) + (MESSAGES[code] ?? 'Please check the details.')

export type WalkInPreview =
  | { ok: true; subtotal: number; taxTotal: number; total: number; advanceDue: number; deadline: string | null; tight: boolean }
  | { ok: false; error: string }

export async function previewWalkInAction(draft: WalkInDraft): Promise<WalkInPreview> {
  await requireStaff('OWNER', 'SALES')
  const r = await previewWalkIn(draft)
  if (!r.ok) return { ok: false, error: explain(r.code, r.item) }
  return {
    ok: true,
    subtotal: r.totals.subtotal,
    taxTotal: r.totals.taxTotal,
    total: r.totals.total,
    advanceDue: r.totals.advanceDue,
    deadline: r.deadline ? r.deadline.readyDate : null,
    tight: r.deadline?.status === 'TIGHT',
  }
}

export async function placeWalkInAction(input: WalkInInput): Promise<{ ok: true; orderId: string; message: string } | { ok: false; error: string }> {
  const staff = await requireStaff('OWNER', 'SALES')
  const r = await createWalkInOrder(staff, input)
  if (!r.ok) return { ok: false, error: explain(r.code, r.item) }
  return { ok: true, orderId: r.orderId, message: `Order ${r.number} placed; ${formatINR(input.advance?.amount ?? 0)} received.` }
}
