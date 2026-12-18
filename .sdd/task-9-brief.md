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

