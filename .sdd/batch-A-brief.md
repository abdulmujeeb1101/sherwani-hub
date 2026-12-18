# Batch A brief: Tasks 4, 5 and 6 (pure business rules). Do them in order, each with its own failing-test-first cycle.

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


### Task 5: Typed settings with defaults

**Files:**
- Create: `src/lib/settings-schema.ts` (pure), `src/lib/settings.ts` (DB).
- Test: `tests/unit/settings.test.ts`, `tests/integration/settings.test.ts`.

**Interfaces (Produces):**
- `SettingsSchema` (a Zod object) and `type Settings`. Its keys and defaults:
  - **`shop`:** name `Sherwani Hub`, address placeholder, phone `+910000000000`, whatsapp, email,
    `stateCode: '29'`, gstin `''`, mapQuery, `invoicePrefix: 'SH'`.
  - **`hours`:** Mon–Sat 11:00–20:00, Sun closed; `slotMinutes: 30`; `perSlot: 2`;
    `homeVisitFee: 50000`; `homeVisitCity`.
  - **`payments`:** `advancePercent: 50`; `minAdvance: 100000`.
  - **`gst`:**
    - `registered: true`; `splitSets: false`; `exportZeroRated: false`.
    - `classes`, each `{ hsn, rule }`:

      | Class | HSN/SAC | Rule |
      |---|---|---|
      | APPAREL | 6203 | THRESHOLD low 500 bp / high 1800 bp / threshold 250000 |
      | FOOTWEAR | 6403 | THRESHOLD 500 / 1800 / 250000 |
      | JEWELLERY | 7117 | FLAT 300 |
      | TAILORING_SERVICE | 998821 | FLAT 500 |
      | SERVICE_FEE | 999799 | FLAT 1800 |
      | SHIPPING | 996812 | FLAT 1800 |

  - **`shipping`:** `local: 0`, `india: 25000`, `international: 250000`, `courierDays.in: 4`,
    `courierDays.intl: 8`.
  - **`currency.rates`:** USD 0.0118, GBP 0.0093, AED 0.0433, CAD 0.0163, EUR 0.0109.
  - **`fabric`:**
    - Metres by garment: SHERWANI 300, INDO_WESTERN 300, BANDHGALA 325, KURTA_SET 275,
      NEHRU_JACKET 125, SUIT 325 (in cm).
    - Extra length: ANKLE +50, CALF +25.
    - `sizeFactorAboveChestCm: 111.8`; `sizeFactor: 1.15`.
  - **`deadline`:**
    - `baseDays`: SHERWANI 18, INDO_WESTERN 16, BANDHGALA 16, KURTA_SET 10, NEHRU_JACKET 7, SUIT 14.
    - `embroideryExtraDays`: NONE 0, MINIMAL 2, MEDIUM 4, HEAVY 7, ALL_OVER 10.
    - `capacityItems: 40`, `itemsPerDay: 3`, `trialBufferDays: 2`, `safetyDays: 3`,
      `rushReduction: 0.3`, `rushPercent: 15`, `alterationWeight: 0.25`.
  - **`policies`:** `alterationDays: 15`, `freeCancelBefore: 'CUTTING'`,
    `salesMaxDiscountPercent: 10`.
  - **`loyalty`:** `pointsPer100: 1`, `pointValue: 100`, `maxRedeemPercent: 10`,
    `referralNewCustomerOff: 50000`, `referralPoints: 500`.
  - **`groupTiers`:** `[{minMembers:4, percent:5}, {minMembers:8, percent:10}]`.
  - **`quotes`:** `validDays: 14`.
  - **`swatch`:** `maxSwatches: 6`, `fee: 30000`.
  - **`chat`:** `retentionDays: 30`.
- `getSettings(): Promise<Settings>`: defaults deep-merged with the `Setting` rows. Cached per
  request with React `cache`.
- `updateSettings(key: keyof Settings, value: unknown, staffId: string): Promise<void>`: validates
  against the schema and writes an AuditLog entry.

- [ ] **Step 1:** Write the failing tests:
  - Unit: `SettingsSchema.parse({})` returns the defaults, e.g.
    `payments.advancePercent === 50` and `gst.classes.JEWELLERY.rule.rate === 300`.
  - Integration: after `updateSettings('payments', {advancePercent: 40, minAdvance: 100000}, staffId)`,
    `getSettings()` returns 40 and an AuditLog row exists.
  - Integration: an invalid value (`advancePercent: 150`) throws a ZodError.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.


### Task 6: GST and pricing

**Files:**
- Create: `src/lib/domain/types.ts`, `src/lib/domain/gst.ts`, `src/lib/domain/pricing.ts`.
- Test: `tests/unit/gst.test.ts`, `tests/unit/pricing.test.ts`.

**Interfaces (Produces):**
- `types.ts`:
  ```ts
  type DesignConfig = {
    garmentType; styleSlug?;
    fabric: {kind:'SHOP', fabricId} | {kind:'OWN'};
    options: Record<string, string | string[]>; addOns: string[];
    monogram?; notes?; referenceFileIds?: string[];
  }
  ```
  Plus the Zod `DesignConfigSchema`: monogram `/^[A-Z]{1,3}$/`, notes ≤ 1000 characters, ≤ 5
  reference files.
- `gst.ts`:
  - `type TaxRule = {kind:'FLAT', rate:number} | {kind:'THRESHOLD', low:number, high:number, threshold:number}`
    (rates in basis points).
  - `rateFor(amountInclusive: number, rule: TaxRule): number`: for THRESHOLD, if
    `round(amount × 10000 / (10000 + low)) ≤ threshold` use `low`, else `high`.
  - `taxLines(lines: {kind: LineKind; label: string; amount: number; taxClass: TaxClass}[], ctx: {deliveryStateCode: string|null; international: boolean}, gst: Settings['gst'], shopStateCode: string): TaxedLine[]`
    - `TaxedLine` adds `hsn, taxable, rateBp, cgst, sgst, igst`.
    - `taxable = round(amount × 10000 / (10000 + rate))`.
    - The tax is split CGST/SGST as `floor(tax / 2)` and the remainder when the state is the same
      or the order is a pickup (`deliveryStateCode` null).
    - Otherwise IGST. International with `exportZeroRated` gives rate 0.
- `pricing.ts`:
  - `priceItem(input: {garmentType; stitchingPrice; fabric: {pricePerMetre:number} | null; lengthCode?: string; chestCm?: number; values: {groupCode:string; code:string; label:string; price:number; taxClass: TaxClass|null}[]; rush: boolean}, s: Pick<Settings,'fabric'|'deadline'>): ItemPrice`
  - `ItemPrice = { lines: {kind; label; amount; taxClass}[]; total: number; parts: {stitching; fabric; options; addOns; rush} }`
  - The outfit line's tax class is APPAREL, or TAILORING_SERVICE when the fabric is null.
  - A value with a tax class becomes its own ADDON line.
  - Rush = `rushPercent` of the outfit line.
  - Each line is rounded to the rupee.

- [ ] **Step 1:** Write the failing tests (default settings):
  ```ts
  expect(rateFor(262500, APPAREL)).toBe(500);  expect(rateFor(262600, APPAREL)).toBe(1800)
  // 262500 @5% → taxable 250000, cgst 6250, sgst 6250 (pickup)
  // 262600 @18% → taxable 222542, tax 40058 → IGST 40058 when deliveryStateCode '27' ≠ shop '29'
  // JEWELLERY 103000 → taxable 100000, tax 3000
  // international + exportZeroRated → rateBp 0, taxable === amount
  // odd tax 12501 → cgst 6250, sgst 6251
  // priceItem: SHERWANI, stitching 1400000, fabric 265000/m, ANKLE, chest 101.6, values
  //   [embroidery MEDIUM 450000, buttons GOLD 80000] → fabric 927500, total 2857500
  // same with chest 116.8 → fabric 1066600 (×1.15, rounded), total 2996600
  // fabric null → outfit taxClass 'TAILORING_SERVICE', no fabric part
  // mojari add-on (FOOTWEAR, 250000) → separate ADDON line with taxClass FOOTWEAR
  // rush true → parts.rush === roundToRupee(outfitBeforeRush × 0.15)
  ```
- [ ] **Step 2:** Run `npm test -- gst pricing`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

