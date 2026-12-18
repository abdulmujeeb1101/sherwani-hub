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

