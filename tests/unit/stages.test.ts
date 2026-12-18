import { describe, expect, it } from 'vitest'
import {
  canTransition,
  deriveOrderStatus,
  isCustomerEditable,
  nextStages,
  type TransitionContext,
} from '@/lib/domain/stages'

const sales: TransitionContext = {
  role: 'SALES', hasEmbroidery: true, measurementStatus: 'CONFIRMED', balanceDue: 0,
}

describe('canTransition', () => {
  it('moves forward one step', () => {
    expect(canTransition('NEW', 'FABRIC_READY', sales)).toEqual({ ok: true })
  })

  it('blocks cutting until measurements are confirmed', () => {
    expect(canTransition('FABRIC_READY', 'CUTTING', { ...sales, measurementStatus: 'ESTIMATE' })).toEqual({
      ok: false, reason: 'MEASUREMENTS_NOT_CONFIRMED',
    })
    expect(canTransition('FABRIC_READY', 'CUTTING', sales)).toEqual({ ok: true })
  })

  it('skips embroidery only when the design has none', () => {
    expect(canTransition('CUTTING', 'STITCHING', sales)).toEqual({ ok: false, reason: 'SKIP_NOT_ALLOWED' })
    expect(canTransition('CUTTING', 'STITCHING', { ...sales, hasEmbroidery: false })).toEqual({ ok: true })
    expect(canTransition('CUTTING', 'EMBROIDERY', { ...sales, hasEmbroidery: false })).toEqual({
      ok: false, reason: 'SKIP_NOT_ALLOWED',
    })
  })

  it('loops between trial and alterations as often as needed', () => {
    expect(canTransition('TRIAL_READY', 'ALTERATIONS', sales)).toEqual({ ok: true })
    expect(canTransition('ALTERATIONS', 'TRIAL_READY', sales)).toEqual({ ok: true })
    expect(canTransition('ALTERATIONS', 'FINISHING', sales)).toEqual({ ok: true })
  })

  it('needs the balance paid before delivery, unless the owner overrides with a reason', () => {
    const due = { ...sales, balanceDue: 50000 }
    expect(canTransition('READY', 'DELIVERED', due)).toEqual({ ok: false, reason: 'BALANCE_DUE' })
    expect(canTransition('READY', 'DELIVERED', { ...due, override: true, reason: 'Paying at pickup' })).toEqual({
      ok: false, reason: 'BALANCE_DUE',
    })
    expect(
      canTransition('READY', 'DELIVERED', { ...due, role: 'OWNER', override: true, reason: 'Trusted customer' }),
    ).toEqual({ ok: true })
    expect(canTransition('READY', 'DELIVERED', { ...due, role: 'OWNER', override: true })).toEqual({
      ok: false, reason: 'REASON_REQUIRED',
    })
  })

  it('never lets a tailor mark an item delivered', () => {
    expect(canTransition('READY', 'DELIVERED', { ...sales, role: 'TAILOR' })).toEqual({
      ok: false, reason: 'NOT_ALLOWED',
    })
  })

  it('lets owner and sales step back once, with a reason; never a tailor', () => {
    expect(canTransition('STITCHING', 'EMBROIDERY', { ...sales, role: 'TAILOR', reason: 'x' })).toEqual({
      ok: false, reason: 'NOT_ALLOWED',
    })
    expect(canTransition('STITCHING', 'EMBROIDERY', sales)).toEqual({ ok: false, reason: 'REASON_REQUIRED' })
    expect(canTransition('STITCHING', 'EMBROIDERY', { ...sales, reason: 'Wrong thread colour' })).toEqual({
      ok: true,
    })
    expect(
      canTransition('STITCHING', 'CUTTING', { ...sales, hasEmbroidery: false, reason: 'Recut sleeve' }),
    ).toEqual({ ok: true })
  })

  it('refuses jumps of more than one step either way', () => {
    expect(canTransition('NEW', 'STITCHING', sales)).toEqual({ ok: false, reason: 'SKIP_NOT_ALLOWED' })
    expect(canTransition('STITCHING', 'NEW', { ...sales, reason: 'x' })).toEqual({
      ok: false, reason: 'NOT_ALLOWED',
    })
    expect(canTransition('DELIVERED', 'READY', { ...sales, role: 'OWNER', reason: 'x' })).toEqual({
      ok: false, reason: 'NOT_ALLOWED',
    })
  })
})

describe('nextStages', () => {
  it('offers alterations or finishing after a trial', () => {
    expect(nextStages('TRIAL_READY', true)).toEqual(['ALTERATIONS', 'FINISHING'])
    expect(nextStages('CUTTING', false)).toEqual(['STITCHING'])
    expect(nextStages('DELIVERED', true)).toEqual([])
  })
})

describe('isCustomerEditable', () => {
  it('lets customers change an item only before cutting', () => {
    expect(isCustomerEditable(null)).toBe(true)
    expect(isCustomerEditable('NEW')).toBe(true)
    expect(isCustomerEditable('FABRIC_READY')).toBe(true)
    expect(isCustomerEditable('CUTTING')).toBe(false)
    expect(isCustomerEditable('DELIVERED')).toBe(false)
  })
})

describe('deriveOrderStatus', () => {
  const order = {
    cancelled: false, amountPaid: 0, advanceDue: 1428800, total: 2857500,
    fulfilment: 'PICKUP' as const, dispatched: false,
    items: [{ stage: 'NEW' as const }, { stage: 'NEW' as const }],
  }

  it.each([
    ['PENDING_PAYMENT', order],
    ['CONFIRMED', { ...order, amountPaid: 1428800 }],
    ['IN_PRODUCTION', { ...order, amountPaid: 1428800, items: [{ stage: 'CUTTING' as const }, { stage: 'NEW' as const }] }],
    ['IN_PRODUCTION', { ...order, amountPaid: 1428800, items: [{ stage: 'READY' as const }, { stage: 'FINISHING' as const }] }],
    ['READY_FOR_PICKUP', { ...order, amountPaid: 1428800, items: [{ stage: 'READY' as const }, { stage: 'READY' as const }] }],
    ['READY', { ...order, amountPaid: 1428800, fulfilment: 'COURIER_IN' as const, items: [{ stage: 'READY' as const }] }],
    ['DISPATCHED', { ...order, amountPaid: 2857500, fulfilment: 'COURIER_IN' as const, dispatched: true, items: [{ stage: 'READY' as const }] }],
    ['DELIVERED', { ...order, amountPaid: 1428800, items: [{ stage: 'DELIVERED' as const }] }],
    ['COMPLETED', { ...order, amountPaid: 2857500, items: [{ stage: 'DELIVERED' as const }] }],
    ['CANCELLED', { ...order, cancelled: true, amountPaid: 1428800 }],
  ] as const)('%s', (expected, o) => {
    expect(deriveOrderStatus(o)).toBe(expected)
  })
})
