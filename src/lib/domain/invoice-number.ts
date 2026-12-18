import { istDate } from '@/lib/dates'

/** The Indian financial year (1 April – 31 March, India time), e.g. "2026-27". */
export function financialYear(instant: Date): string {
  const [yearStr, monthStr] = istDate(instant).split('-')
  const year = Number(yearStr)
  const start = Number(monthStr) >= 4 ? year : year - 1
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}

/** A receipt/invoice number, e.g. ("SH", "2026-27", 1) → "SH/2026-27/0001". */
export function formatInvoiceNumber(prefix: string, fy: string, seq: number): string {
  return `${prefix}/${fy}/${String(seq).padStart(4, '0')}`
}
