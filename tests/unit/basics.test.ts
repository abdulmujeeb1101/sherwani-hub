import { describe, expect, it } from 'vitest'
import { convertForDisplay, formatINR, roundToRupee, wholeRupeesToPaise } from '@/lib/money'
import { normalizePhone } from '@/lib/phone'
import { addDays, diffDays, isCalendarDate, istDate, istStartOfDay } from '@/lib/dates'
import { financialYear, formatInvoiceNumber } from '@/lib/domain/invoice-number'

describe('money', () => {
  it('formats paise as whole rupees with Indian digit grouping', () => {
    expect(formatINR(2857500)).toBe('₹28,575')
    expect(formatINR(1234567890)).toBe('₹1,23,45,679')
    expect(formatINR(0)).toBe('₹0')
  })

  it('rounds paise to the nearest whole rupee', () => {
    expect(roundToRupee(1066625)).toBe(1066600)
    expect(roundToRupee(1066650)).toBe(1066700)
    expect(roundToRupee(100)).toBe(100)
  })

  it('reads an amount typed at the counter only as whole rupees', () => {
    expect(wholeRupeesToPaise('4000')).toBe(400000)
    expect(wholeRupeesToPaise(' 12500 ')).toBe(1250000)
    for (const bad of ['4000.50', '4000.0', '', '0', '-5', 'abc', '1e5', '4,000', null]) {
      expect(wholeRupeesToPaise(bad), String(bad)).toBeNull()
    }
  })

  it('shows a rough foreign-currency price from the rates staff set', () => {
    // ₹28,575 × 0.0118 = $337.185
    expect(convertForDisplay(2857500, 'USD', { USD: 0.0118 })).toBe('≈ $337')
    // ₹28,575 × 0.0093 = £265.75
    expect(convertForDisplay(2857500, 'GBP', { GBP: 0.0093 })).toBe('≈ £266')
  })
})

describe('phone numbers', () => {
  it.each(['+91 98765 43210', '098765 43210', '9876543210', '919876543210', '(+91) 98765-43210'])(
    'reads %s as the same Indian mobile',
    (input) => {
      expect(normalizePhone(input)).toBe('+919876543210')
    },
  )

  it('keeps international numbers that start with +', () => {
    expect(normalizePhone('+44 7700 900123')).toBe('+447700900123')
  })

  it.each(['12345', '5876543210', '', 'call me', '+12'])('rejects %j', (input) => {
    expect(normalizePhone(input)).toBeNull()
  })
})

describe('India dates', () => {
  it('gives the calendar date in India time', () => {
    expect(istDate(new Date('2026-12-01T19:00:00Z'))).toBe('2026-12-02')
    expect(istDate(new Date('2026-12-01T18:29:59Z'))).toBe('2026-12-01')
  })

  it('gives the UTC instant when an India day starts', () => {
    expect(istStartOfDay('2026-12-07').toISOString()).toBe('2026-12-06T18:30:00.000Z')
  })

  it('adds and counts calendar days across a year end', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2027-01-02', -3)).toBe('2026-12-30')
    expect(diffDays('2026-12-01', '2026-12-30')).toBe(29)
  })

  it('tells a real calendar date from anything else, without throwing', () => {
    expect(isCalendarDate('2028-02-29')).toBe(true)
    expect(isCalendarDate('2026-02-29')).toBe(false)
    expect(isCalendarDate('2026-13-45')).toBe(false)
    expect(isCalendarDate('31/12/2026')).toBe(false)
  })
})

describe('invoice numbers', () => {
  it('uses the Indian financial year (April–March) in India time', () => {
    expect(financialYear(new Date('2027-03-31T18:29:59Z'))).toBe('2026-27')
    expect(financialYear(new Date('2027-03-31T18:30:00Z'))).toBe('2027-28')
    expect(financialYear(new Date('2026-11-28T10:00:00Z'))).toBe('2026-27')
  })

  it('pads the running number to four digits', () => {
    expect(formatInvoiceNumber('SH', '2026-27', 1)).toBe('SH/2026-27/0001')
    expect(formatInvoiceNumber('SH', '2026-27', 12345)).toBe('SH/2026-27/12345')
  })
})
