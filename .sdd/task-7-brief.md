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

