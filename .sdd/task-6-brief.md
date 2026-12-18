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

