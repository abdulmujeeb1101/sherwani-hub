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

