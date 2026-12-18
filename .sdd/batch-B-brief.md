# Batch B brief: Tasks 7, 8 and 9 (pure business rules). Do them in order, each with its own failing-test-first cycle.

### Task 7: Discounts, order totals, repricing

**Files:**
- Create: `src/lib/domain/discounts.ts`, `src/lib/domain/totals.ts`,
  `src/lib/domain/order-change.ts`.
- Test: `tests/unit/discounts.test.ts`, `tests/unit/totals.test.ts`.

**Interfaces (Produces):**
- `type CouponRule = {kind: 'PERCENT'|'FLAT'; value: number; minOrder: number; maxDiscount?: number; startsAt?: Date; endsAt?: Date; usageLimit?: number; perCustomerLimit?: number; firstOrderOnly: boolean; active: boolean}`
  (the same fields as a `Coupon` row).
- `evaluateCoupon(c: CouponRule, ctx: {subtotal; now: Date; isFirstOrder; usedByCustomer; usedTotal}): {ok:true, amount:number} | {ok:false, reason:'INACTIVE'|'NOT_STARTED'|'EXPIRED'|'MIN_ORDER'|'FIRST_ORDER_ONLY'|'USED_UP'|'CUSTOMER_LIMIT'}`
- `groupDiscountPercent(readyMembers: number, tiers): number`
- `maxPointsRedeemable(balance: number, orderTotal: number, l: Settings['loyalty']): number`
- `allocate(amounts: number[], discount: number): number[]` — proportional, largest remainder,
  sums exactly.
- `computeOrderTotals(input: {items: ItemPrice[]; discounts: {kind:'COUPON'|'GROUP'|'POINTS'|'REFERRAL'; label; amount}[]; shipping: number; ctx; settings}): OrderTotals`
  - `OrderTotals = {lines: TaxedLine[]; subtotal; discountTotal; shippingTotal; taxTotal; total; advanceDue}`
  - Discounts are allocated across the non-shipping lines, then `taxLines` runs.
  - `advanceDue = max(minAdvance, ceilToRupee(total × percent / 100))`, capped at `total`.
- `rediscount(before: {kind; percent?; amount}[], newSubtotal: number)` — percent kinds are
  recomputed; flat and points stay as they were.
- `settleChange(newTotal: number, amountPaid: number): {balance: number; credit: number}`

- [ ] **Step 1:** Write the failing tests:
  ```ts
  // PERCENT 10, maxDiscount 200000 on 2857500 → {ok:true, amount:200000}
  // FLAT 100000 minOrder 2000000 on 1500000 → {ok:false, reason:'MIN_ORDER'}
  // ended yesterday → EXPIRED; firstOrderOnly & !isFirstOrder → FIRST_ORDER_ONLY; usedTotal ≥ usageLimit → USED_UP
  expect(groupDiscountPercent(3, tiers)).toBe(0); expect(groupDiscountPercent(4, tiers)).toBe(5)
  expect(groupDiscountPercent(8, tiers)).toBe(10)
  expect(allocate([100000, 200000, 300000], 10000)).toEqual([1700, 3300, 5000])   // sum 10000
  expect(maxPointsRedeemable(5000, 2857500, loyalty)).toBe(2857)
  // computeOrderTotals with one 2857500 item, no discounts, pickup → total 2857500, advanceDue 1428800
  // tax lines: sum(taxable + cgst + sgst + igst) === total for every line
  expect(settleChange(2600000, 1428800)).toEqual({balance: 1171200, credit: 0})
  expect(settleChange(1200000, 1428800)).toEqual({balance: 0, credit: 228800})
  // rediscount: 10% coupon on new subtotal 2600000 → 260000; flat 100000 unchanged
  ```
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.


### Task 8: Stages, deadline, measurements

**Files:**
- Create: `src/lib/domain/stages.ts`, `src/lib/domain/deadline.ts`,
  `src/lib/domain/measurements.ts`.
- Test: `tests/unit/stages.test.ts`, `tests/unit/deadline.test.ts`, `tests/unit/measurements.test.ts`.

**Interfaces (Produces):**
- `stages.ts`:
  - `canTransition(from: Stage, to: Stage, ctx: {role: StaffRole; hasEmbroidery: boolean; measurementStatus: MeasurementStatus; balanceDue: number; reason?: string; override?: boolean}): {ok:true} | {ok:false, reason:'NOT_ALLOWED'|'MEASUREMENTS_NOT_CONFIRMED'|'BALANCE_DUE'|'REASON_REQUIRED'|'SKIP_NOT_ALLOWED'}`
  - `nextStages(from, hasEmbroidery): Stage[]`
  - `isCustomerEditable(stage: Stage | null): boolean` — true for null, NEW and FABRIC_READY.
  - `deriveOrderStatus(o: {cancelled; amountPaid; advanceDue; total; fulfilment; dispatched; items: {stage: Stage|null}[]}): OrderStatus`
  - `CUSTOMER_STAGE_LABELS: Record<Stage, string>` (e.g. EMBROIDERY → "Your outfit is being
    embroidered").
- `deadline.ts`:
  - `checkDeadline(i: {today: string; eventDate: string; items: {garmentType; embroideryLevel}[]; courier: 'NONE'|'IN'|'INTL'; rush: boolean; activeLoad: number}, d: Settings['deadline'], ship: Settings['shipping']): DeadlineResult`
    where `DeadlineResult = {status:'SAFE'|'TIGHT'|'NOT_POSSIBLE'; readyDate: string; neededBy: string; makingDays: number; backlogDays: number}`.
  - `makingDays` is the max over items; rush uses `ceil(days × (1 − rushReduction))`.
- `measurements.ts`:
  - `MEASUREMENT_FIELDS` — the §5.3 list, in snake_case.
  - `toCm(v, unit)`, `fromCm(v, unit)`.
  - `standardSize(size: 'S'|'M'|'L'|'XL'|'XXL'|'3XL'): Record<string, number>` — chest S 91.4,
    M 96.5, L 106.7, XL 111.8, XXL 116.8, 3XL 121.9, other fields from a proportion table.
  - `estimateMeasurements({heightCm, weightKg, build:'SLIM'|'AVERAGE'|'HEAVY'}): Record<string, number>`
  - `validateMeasurements(values): Record<string, string>` — field → error, using plausible ranges
    (e.g. chest 70–170 cm).

- [ ] **Step 1:** Write the failing tests:
  - **Stages:**
    - NEW→FABRIC_READY is ok.
    - FABRIC_READY→CUTTING with status ESTIMATE gives `MEASUREMENTS_NOT_CONFIRMED`.
    - CUTTING→STITCHING with `hasEmbroidery: true` gives `SKIP_NOT_ALLOWED`; with `false` it's ok.
    - TRIAL_READY⇄ALTERATIONS is ok both ways.
    - READY→DELIVERED with `balanceDue > 0`: SALES gets `BALANCE_DUE`; OWNER with `override` and a
      reason is ok.
    - A TAILOR moving to DELIVERED gets `NOT_ALLOWED`.
    - STITCHING→CUTTING: a TAILOR gets `NOT_ALLOWED`; SALES without a reason gets
      `REASON_REQUIRED`.
    - `isCustomerEditable('CUTTING') === false`.
    - `deriveOrderStatus` gives PENDING_PAYMENT before the advance, CONFIRMED after it,
      IN_PRODUCTION once any item is past NEW, and READY_FOR_PICKUP when all items are READY for a
      pickup.
  - **Deadline:**
    ```ts
    // today '2026-12-01', event '2027-01-15', SHERWANI HEAVY, activeLoad 46, pickup → backlog 2, ready '2026-12-30', SAFE
    // event '2027-01-03' → neededBy '2026-12-31' → TIGHT ; with rush → makingDays 18 → SAFE
    // event '2026-12-20' → NOT_POSSIBLE ; courier INTL on '2027-01-15' → neededBy '2027-01-04'
    ```
  - **Measurements:**
    - `standardSize('L').chest === 106.7`.
    - `validateMeasurements({chest: 300})` has a `chest` error.
    - `toCm(42, 'in') === 106.68`.
    - The estimate for 175 cm / 75 kg AVERAGE has chest between 95 and 110.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.


### Task 9: Colour, design-from-words, stylist rules, fuzzy search

**Files:**
- Create: `src/lib/domain/colour.ts`, `src/lib/domain/design-parser.ts`,
  `src/lib/domain/stylist-rules.ts`, `src/lib/domain/fuzzy.ts`.
- Test: `tests/unit/extras.test.ts`.

**Interfaces (Produces):**
- `colour.ts`:
  - `hexToLab(hex): [number, number, number]`
  - `deltaE(a, b): number` (CIEDE2000)
  - `harmonies(hex): {kind:'COMPLEMENTARY'|'ANALOGOUS'|'TONE_ON_TONE'|'CLASSIC'; hexes: string[]}[]`
    — CLASSIC is always ivory `#FBF7EE` + gold `#B8913A`.
  - `nearestFabrics(hex, fabrics: {id; colourHex}[], n): {id; distance}[]`
  - `dominantColours(rgba: Uint8ClampedArray, k: number): string[]` — k-means with fixed seeds,
    skipping near-white background pixels.
- `design-parser.ts`:
  - `parseDesignText(text: string, cat: {fabrics: {id; type; colourFamily; colourHex}[]; values: {groupCode; code; keywords: string[]}[]}): {garmentType?: GarmentType; fabricId?: string; options: Record<string,string>; matched: string[]}`
- `stylist-rules.ts`:
  - `stylistReply(msg: string, ctx: {styles: {slug; name; garmentType; occasions: string[]; priceFrom: number}[]; faq: {question; answer}[]}): {text: string; suggestions: {slug; name}[]}`
- `fuzzy.ts`:
  - `fuzzyScore(query: string, text: string): number` (0–1). It allows Levenshtein distance 1 for
    tokens ≥ 4 characters and 2 for ≥ 8.

- [ ] **Step 1:** Write the failing tests:
  - **Colour:**
    - `hexToLab('#ffffff')[0]` is about 100.
    - `deltaE(x, x) === 0`.
    - `nearestFabrics('#7A1F2B', [maroon, emerald], 1)[0].id === maroon.id`.
    - `dominantColours` on a 2-colour buffer returns both hexes.
  - **Design parser:** "maroon velvet sherwani with gold zardosi, ankle length, churidar" gives
    `garmentType 'SHERWANI'`, `options.embroidery_type 'ZARDOSI'`, `options.embroidery_colour 'GOLD'`,
    `options.length 'ANKLE'`, `options.bottom 'CHURIDAR'`, and a VELVET maroon fabric id.
  - **Stylist:**
    - "what to wear for sangeet under 20000" suggests only styles with the `sangeet` occasion and
      `priceFrom ≤ 2000000`.
    - "how long does stitching take" answers with the matching FAQ.
  - **Fuzzy:** `fuzzyScore('sherwaani', 'Ivory Sherwani') > 0.8` and
    `fuzzyScore('kurta', 'Velvet Bandhgala') === 0`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

---

## Milestone C — Look, renderer, auth, files, messages, seed

