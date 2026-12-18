### Task 4: Money, phone, dates, invoice numbers

**Files:**
- Create: `src/lib/money.ts`, `src/lib/phone.ts`, `src/lib/dates.ts`,
  `src/lib/domain/invoice-number.ts`.
- Test: `tests/unit/basics.test.ts`.

**Interfaces (Produces):**
- `formatINR(paise: number): string` — whole rupees in Indian grouping, via
  `Intl.NumberFormat('en-IN')`.
- `roundToRupee(paise: number): number`.
- `convertForDisplay(paise: number, currency: 'USD'|'GBP'|'AED'|'CAD'|'EUR', rates: Record<string, number>): string`
  — `rates` is "units of the currency per ₹1". Prefix with `≈`.
- `normalizePhone(input: string): string | null` (E.164).
- `istDate(d: Date): string` (`YYYY-MM-DD` in Asia/Kolkata), `istStartOfDay(dateStr: string): Date`,
  `addDays(dateStr: string, n: number): string`, `diffDays(a: string, b: string): number`.
- `financialYear(d: Date): string`, `formatInvoiceNumber(prefix: string, fy: string, seq: number): string`.

- [ ] **Step 1:** Write the failing tests:
  ```ts
  expect(formatINR(2857500)).toBe('₹28,575')
  expect(formatINR(1234567890)).toBe('₹1,23,45,679')
  expect(roundToRupee(1066625)).toBe(1066600)
  for (const p of ['+91 98765 43210', '098765 43210', '9876543210', '919876543210'])
    expect(normalizePhone(p)).toBe('+919876543210')
  expect(normalizePhone('+44 7700 900123')).toBe('+447700900123')
  expect(normalizePhone('12345')).toBeNull()
  expect(normalizePhone('5876543210')).toBeNull()          // Indian mobiles start 6–9
  expect(financialYear(new Date('2027-03-31T18:29:59Z'))).toBe('2026-27')
  expect(financialYear(new Date('2027-03-31T18:30:00Z'))).toBe('2027-28')
  expect(istDate(new Date('2026-12-01T19:00:00Z'))).toBe('2026-12-02')
  expect(formatInvoiceNumber('SH', '2026-27', 1)).toBe('SH/2026-27/0001')
  ```
- [ ] **Step 2:** Run `npm test -- basics`. Expected: FAIL.
- [ ] **Step 3:** Implement. Phone rule:
  - Strip spaces, dashes and brackets.
  - If it starts with `+`, accept 8–15 digits.
  - Otherwise strip a leading `0` or `91` from a 12-digit number; then 10 digits starting with 6–9
    become `+91…`.
- [ ] **Step 4:** Run `npm test -- basics`. Expected: PASS.
- [ ] **Step 5:** Log.

