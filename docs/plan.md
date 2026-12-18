# Sherwani Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Sherwani Hub website described in the design: storefront, admin and extras. It
runs fully on the user's laptop from one folder.

**Architecture:** One Next.js 16 App Router app.
- Pages call thin server actions (`src/actions/*`). Each action checks the input (Zod) and the
  permission, then calls an operation in `src/lib/data/*`.
- Operations use pure rules from `src/lib/domain/*` and Prisma.
- Outside services sit behind adapters in `src/lib/integrations/*`, each with a local stand-in.
- A worker script sends queued messages and runs reminders.

**Tech Stack:** Next.js 16.4.6, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.5, Prisma 7.10.1 +
`@prisma/adapter-pg`, PostgreSQL 17.12 via `embedded-postgres` 17.12.0-beta.19, Zod 4.6.7, Vitest
5.1.2, Playwright 1.65.1.

**Spec:** `docs/design.md` (v2, approved 2026-11-28). Read it with this plan. Section numbers below
(§) refer to it.

## Global Constraints

- **Folder:**
  - Every file lives in `C:\Users\abdul.mohd\Desktop\sherwani-hub`. Never write elsewhere; the only
    exception is OS temp files that the tool itself deletes.
  - **Never run git** (no init, commit or push).
- **Installs:**
  - Install only the packages and versions in §13. Anything else needs the user's OK first.
  - Every install, decision and finished task goes into `docs/project-log.md`.
- **Scripts:**
  - Run as `node --env-file=.env --import tsx scripts/<name>.ts`, never shell-specific syntax.
  - `.env` sets `NEXT_TELEMETRY_DISABLED=1` and `TSX_DISABLE_CACHE=1`.
  - `.npmrc` sets `cache=.cache/npm` and `update-notifier=false`.
  - `PLAYWRIGHT_BROWSERS_PATH=.cache/ms-playwright`.
- **Money:**
  - Always whole paise (`number`, integer). Each priced line is rounded to the rupee (100 paise).
  - Shown with `formatINR`. Prices shown always include GST.
- **Time:**
  - Stored in UTC.
  - Calendar logic (event dates, slots, financial year, deadlines) runs in `Asia/Kolkata`.
- **Trust and access:**
  - The server recomputes every price; any client-sent price is ignored.
  - Every server action and route Zod-parses its input, then calls `requireCustomer()` or
    `requireStaff(...)` before touching data. `proxy.ts` only redirects.
  - Data shown to tailors never includes phone, email, address or payment fields.
- **Sample content:** seed rows have `isSample = true` and show a "Sample" badge.
- **Colours** are exactly as in §6: `#0B3D2E #0F6B4F #B8913A #E6C877 #FBF7EE #F3EAD7 #1E1B16 #7A1F2B`.
- **Next 16:** `params`, `searchParams`, `cookies()` and `headers()` are async. Use `src/proxy.ts`,
  not `middleware.ts`.
- **Prisma 7:**
  - Generator `prisma-client` with output `src/generated/prisma`.
  - `PrismaPg` driver adapter.
  - URL and seed are set in `prisma.config.ts`.
- **Before using a library API you aren't sure of,** check Context7 docs.
- **Database:**
  - Dev: `postgresql://sherwani:<DB_PASSWORD>@localhost:5434/sherwani`.
  - Tests: `…/sherwani_test`.

## Review Focus

1. **The same payment confirmed twice** (checkout callback + webhook, or a double click). The order
   must be counted paid once, with one receipt and one message. Test in Task 20.
2. **A customer edit racing a staff move to CUTTING.** The edit must be rejected once the item is in
   CUTTING; no silent overwrite. Test in Task 22.
3. **A phone number typed in different formats** (`+91 98765 43210`, `098765 43210`, `9876543210`).
   It must resolve to the same customer. Tests in Tasks 4 and 12.
4. **Dates around midnight IST and on 31 March.** The financial year, the slot day and the deadline
   date must use India time. Tests in Tasks 4, 8 and 24.
5. **Two people booking the last place in a slot at the same time.** Only one booking succeeds.
   Test in Task 24.

## Round 1 (core) scope

The user decided on 2026-11-28 to build the core first, with Claude building it directly and one
full review at the end. Everything not listed as round 1 waits for round 2.

- **Round 1, in full:** Tasks 1–8, 10–14, 16, 17, 21–25, 32, 33, 34.
- **Round 1, in part:**
  - **Task 9:** only `fuzzy.ts` (search). Colour, design-from-words and stylist rules → round 2.
  - **Task 15:** seed everything except the demo wedding group.
  - **Task 18:** account pages except Rewards (points/referral). Privacy stays, because the law
    requires it.
  - **Task 19:** the cart, but not the abandoned-cart job. Gift card and swatch kit items are not
    offered yet.
  - **Task 20:** checkout with coupons and store credit. Gift cards, points and referral → round 2.
    The group hook returns 0.
  - **Task 28:** admin for styles, fabrics, options, coupons, enquiries and "Remove sample
    content". Gift cards, swatches, reviews moderation, gallery, blog and FAQ admin → round 2.
  - **Task 29:** dashboard, settings, staff + TOTP, audit log, messages outbox, customers. Reports,
    broadcasts and the daily late-item alert → round 2.
  - **Task 31:** about, FAQ (from seed), contact + enquiry form, policies, sitemap, robots,
    JSON-LD, analytics with consent. Blog, real-grooms gallery, review submission and the Google
    feed → round 2.
- **Round 2:** Tasks 26 (wedding party), 27 (gift cards, swatch kits, points, referral), 30 (AI
  and photo extras), plus the deferred parts above.
- **Home page in round 1:** leave out the sections for round-2 features (AI stylist, design from
  words, bride match, wedding party, real grooms). Sample reviews still show, with their badge.

---

## Milestone A — Foundation

### Task 1: Project skeleton, installs, tooling

**Files:**
- Create: `package.json`, `.npmrc`, `.env.example`, `tsconfig.json`, `next.config.ts`,
  `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `scripts/setup.ts`,
  `scripts/next.ts`, `scripts/playwright.ts`.
- Create: `src/app/layout.tsx`, `src/app/page.tsx` (placeholder), `tests/unit/smoke.test.ts`.

**Interfaces:**
- **npm scripts:**

  | Script | Runs |
  |---|---|
  | `dev` | `scripts/dev.ts` |
  | `setup` | `scripts/setup.ts` |
  | `worker` | `scripts/worker.ts` |
  | `db:start` | `scripts/db.ts start` |
  | `build` | `scripts/next.ts build` |
  | `start` | `scripts/next.ts start` |
  | `lint` | `eslint .` |
  | `typecheck` | `tsc --noEmit` |
  | `test` | `vitest run --project unit` |
  | `test:int` | `vitest run --project integration` |
  | `e2e` | `scripts/playwright.ts test` |
  | `e2e:install` | `scripts/playwright.ts install chromium` |
  | `postinstall` | `prisma generate` |

- `scripts/setup.ts`:
  - Creates `.env` from `.env.example` if it's missing, filling `SESSION_SECRET`, `OTP_PEPPER`,
    `CRON_SECRET` and `DB_PASSWORD` with 32 random bytes (hex).
  - Then runs the database start, `prisma migrate deploy` and the seed (Tasks 2, 3, 15).
- Path alias: `@/*` → `src/*`.

- [ ] **Step 1:** Before installing, take a snapshot of the directory listings of
  `%LOCALAPPDATA%`, `%APPDATA%`, `%USERPROFILE%\.cache` and `%USERPROFILE%`. Save it to
  `.cache/snapshot-before.txt`.
- [ ] **Step 2:** Write `.npmrc` (`cache=.cache/npm`, `update-notifier=false`, `fund=false`). Write
  `package.json` with the exact pinned versions from §13: dependencies vs devDependencies as listed.
  Include `@anthropic-ai/sdk` only if the user approved it.
- [ ] **Step 3:** Run `npm install` from the project folder. Expected: exit 0, and
  `.cache/npm/_cacache` exists.
- [ ] **Step 4:** Take the snapshot again and diff it with the first. **Expected: no new folders
  outside the project.** If one appears, stop and tell the user. Record the result in the log.
- [ ] **Step 5:** Write `tsconfig.json`:
  - `strict`, `noUncheckedIndexedAccess`, `moduleResolution: bundler`, paths `@/*`.
  - Exclude `.data`, `.cache`, `storage`.
- [ ] **Step 6:** Write `next.config.ts`:
  - `poweredByHeader: false`; `images.localPatterns` for `/media/**`.
  - `headers()` returns the security headers from §7: CSP built by `buildCsp()` in
    `src/lib/security/csp.ts` (Task 32 fills in the analytics hosts), plus HSTS in production,
    `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` and
    `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- [ ] **Step 7:** Write `eslint.config.mjs` from `eslint-config-next` (check Context7 for Next 16 flat
  config). Write `vitest.config.ts` with two projects:
  - `unit`: `tests/unit/**/*.test.ts`, node environment.
  - `integration`: `tests/integration/**/*.test.ts`, `setupFiles: tests/integration/setup.ts`,
    `fileParallelism: false`.
- [ ] **Step 8:** Write `tests/unit/smoke.test.ts` (`expect(1 + 1).toBe(2)`), a minimal layout and a
  minimal page.
- [ ] **Step 9:** Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Expected:
  all exit 0.
- [ ] **Step 10:** Log: every installed package and its size, the snapshot result, and the work done.

### Task 2: Local database and dev runner

**Files:**
- Create: `scripts/db.ts`, `scripts/dev.ts`, `prisma.config.ts`, `prisma/schema.prisma` (generator,
  datasource and `Setting` only), `src/lib/db.ts`, `tests/integration/setup.ts`,
  `tests/integration/db.test.ts`.

**Interfaces:**
- **Produces** `scripts/db.ts`:
  - `startDb(): Promise<EmbeddedPostgres>`: initialises `.data/postgres` if `PG_VERSION` is
    missing; port 5434; `listen_addresses=localhost`; user `sherwani`; password `DB_PASSWORD`.
  - `ensureDatabase(name: string): Promise<void>`: ignores the "already exists" error.
  - `stopDb(): Promise<void>`.
  - CLI `start`: runs until Ctrl+C.
- **Produces** `src/lib/db.ts`: `export const db: PrismaClient`, a singleton on `globalThis` in dev,
  using `PrismaPg({ connectionString: process.env.DATABASE_URL })`.
- **Produces** `scripts/dev.ts`:
  - `startDb()`, then `ensureDatabase('sherwani')`.
  - Spawns `node node_modules/next/dist/bin/next dev` and
    `node --env-file=.env --import tsx scripts/worker.ts` (no shell).
  - On SIGINT it kills both, then `stopDb()`.
- **Produces** `tests/integration/setup.ts`:
  - Starts the db if it isn't reachable, then `ensureDatabase('sherwani_test')`.
  - Sets `DATABASE_URL` to the test DSN, then runs `prisma migrate reset --force --skip-seed` once
    per run (guarded by a lock file in `.cache`).

- [ ] **Step 1:** Write the failing test `tests/integration/db.test.ts`: "Setting round-trips".
  Upsert `{ key: 'probe', value: { a: 1 } }`, read it back, expect `value.a === 1`.
- [ ] **Step 2:** Run `npm run test:int`. Expected: FAIL (no database or schema).
- [ ] **Step 3:** Implement `scripts/db.ts`, `prisma.config.ts` (schema `prisma/schema.prisma`,
  migrations `prisma/migrations`, seed `tsx prisma/seed.ts`), the minimal schema and
  `src/lib/db.ts`. Check the `embedded-postgres` API in `node_modules/embedded-postgres/README.md`.
- [ ] **Step 4:** Run `npm run db:start` in the background, then
  `npx prisma migrate dev --name init`. Expected: the migration is created and applied.
- [ ] **Step 5:** Run `npm run test:int`. Expected: PASS.
- [ ] **Step 6:** Implement `scripts/dev.ts`. Run `npm run dev`. Expected: http://localhost:3000
  returns 200. Ctrl+C stops all three processes (`netstat` shows nothing on 5434 afterwards).
- [ ] **Step 7:** Log.

### Task 3: Full data model

**Files:**
- Modify: `prisma/schema.prisma`.
- Create: a migration; `tests/integration/schema.test.ts`.

**Interfaces (Produces), exact names.** Money is `Int` in paise. `@@unique`/`@@index` are shown where
they matter.

- **Enums:**
  - `StaffRole` OWNER|SALES|TAILOR · `SessionKind` CUSTOMER|STAFF · `OtpPurpose` LOGIN|TRACK.
  - `GarmentType` SHERWANI|INDO_WESTERN|BANDHGALA|KURTA_SET|NEHRU_JACKET|SUIT.
  - `FabricType` RAW_SILK|BROCADE|VELVET|JACQUARD|SILK|COTTON_SILK|LINEN|SUITING|CHANDERI|KHADI.
  - `Texture` PLAIN|BROCADE|VELVET|JACQUARD|RAW_SILK|LINEN|SILK.
  - `TaxClass` APPAREL|FOOTWEAR|JEWELLERY|TAILORING_SERVICE|SERVICE_FEE|SHIPPING.
  - `MeasurementSource` ENTERED|STANDARD_SIZE|ESTIMATE|SHOP_MEASURED.
  - `MeasurementStatus` PENDING|STANDARD_SIZE|ESTIMATE|CONFIRMED|NOT_NEEDED.
  - `Stage` NEW|FABRIC_READY|CUTTING|EMBROIDERY|STITCHING|TRIAL_READY|ALTERATIONS|FINISHING|READY|DELIVERED.
  - `OrderStatus` PENDING_PAYMENT|CONFIRMED|IN_PRODUCTION|READY|READY_FOR_PICKUP|DISPATCHED|DELIVERED|COMPLETED|CANCELLED.
  - `Fulfilment` PICKUP|COURIER_IN|COURIER_INTL · `OrderSource` WEB|WALK_IN|QUOTE|GROUP.
  - `ItemKind` DESIGN|QUOTE|GIFT_CARD|SWATCH_KIT · `LineKind` OUTFIT|ADDON|FEE|SHIPPING.
  - `PaymentPurpose` ADVANCE|BALANCE|FULL|ALTERATION|GIFT_CARD|SWATCH_KIT.
  - `PaymentMethod` RAZORPAY|TEST|CASH|UPI_COUNTER|CARD_COUNTER|GIFT_CARD|STORE_CREDIT.
  - `PaymentState` CREATED|PAID|FAILED|REFUNDED|PARTIALLY_REFUNDED · `InvoiceKind` RECEIPT|TAX_INVOICE.
  - `AppointmentType` CONSULTATION|MEASUREMENT|TRIAL|PICKUP|VIDEO|HOME_VISIT.
  - `AppointmentStatus` BOOKED|DONE|NO_SHOW|CANCELLED.
  - `QuoteStatus` NEW|QUOTED|ACCEPTED|DECLINED|EXPIRED · `GroupPaymentMode` ORGANIZER|SPLIT.
  - `MemberStatus` INVITED|READY|ORDERED · `CouponKind` PERCENT|FLAT.
  - `GiftCardStatus` PENDING_PAYMENT|ACTIVE|USED|VOID.
  - `LoyaltyReason` EARN|REDEEM|REFERRAL|ADJUST · `CreditReason` PRICE_DROP|REFUND_AS_CREDIT|SWATCH_KIT|REDEEM|ADJUST.
  - `ReviewStatus` PENDING|APPROVED|HIDDEN · `Channel` WHATSAPP|SMS|EMAIL.
  - `NotificationStatus` PENDING|SENT|FAILED|SKIPPED.
  - `ConsentKind` MARKETING_WHATSAPP|MARKETING_EMAIL|ANALYTICS.
  - `AlterationStatus` REQUESTED|IN_PROGRESS|READY|DONE|CANCELLED · `ActorKind` CUSTOMER|STAFF.
  - `Visibility` PUBLIC|PRIVATE.
- **People and access:**
  - `StaffUser`(id, name, email @unique, passwordHash, role, totpSecret?, active, createdAt)
  - `Customer`(id, phone @unique, name?, email?, notes?, referralCode @unique, referredById?,
    marketingWhatsapp, marketingEmail, deletedAt?, createdAt)
  - `Session`(id, tokenHash @unique, kind, customerId?, staffId?, expiresAt, createdAt)
  - `OtpCode`(id, phone, purpose, codeHash, attempts, expiresAt, consumedAt?, createdAt;
    @@index[phone, purpose])
  - `RateLimit`(key, windowStart, count; @@id[key, windowStart])
  - `ConsentRecord`(id, customerId, kind, granted, source, createdAt)
  - `AuditLog`(id, staffId?, action, entity, entityId, before Json?, after Json?, ip?, createdAt)
  - `Setting`(key @id, value Json, updatedAt)
- **Files and catalogue:**
  - `File`(id, key @unique, visibility, mime, size, width?, height?, customerId?, staffId?, createdAt)
  - `Fabric`(id, slug @unique, name, type, colourName, colourHex, colourFamily, texture,
    pricePerMetre, stockCm, lowStockCm, garmentTypes GarmentType[], swatchFileId?, active,
    isSample, createdAt)
  - `OptionGroup`(id, code @unique, name, step, garmentTypes[], multi, required, sort, helpText?)
  - `OptionValue`(id, groupId, code, label, price, extraDays, renderKey, taxClass?,
    garmentTypes[], keywords String[], active, sort; @@unique[groupId, code])
  - `Style`(id, slug @unique, name, garmentType, occasions String[], description, stitchingPrice,
    defaultFabricId?, defaultOptions Json, makingDaysOverride?, featured, active, isSample,
    seoTitle?, seoDescription?, createdAt) + `StyleImage`(id, styleId, fileId, alt, sort)
- **Customer data:**
  - `Address`(id, customerId, label, name, phone, line1, line2?, city, state, stateCode,
    postalCode, country, isDefault)
  - `MeasurementProfile`(id, customerId, name, relation?, unit "in"|"cm", values Json, body Json,
    source, standardSize?, verifiedAt?, verifiedById?, updatedAt)
  - `SavedDesign`(id, customerId?, shareToken @unique, title, design Json, createdAt)
  - `WishlistItem`(customerId, styleId, createdAt; @@id)
- **Buying:**
  - `Cart`(id, customerId? @unique, anonId? @unique, updatedAt, reminderSentAt?) +
    `CartItem`(id, cartId, kind, design Json?, personName?, measurementProfileId?, quoteId?,
    giftCard Json?, swatchFabricIds String[], groupMemberId?, createdAt)
  - `Order`(id, number @unique, customerId, status, fulfilment, address Json?, deliveryStateCode?,
    eventDate? @db.Date, deadlineStatus?, rush, subtotal, discountTotal, shippingTotal, taxTotal,
    total, advanceDue, amountPaid, creditIssued, advancePercent, couponId?, groupId?, source,
    utm Json?,
    notes?, courierName?, trackingNumber?, trackingUrl?, dispatchedAt?, deliveredAt?,
    completedAt?, cancelledAt?, cancelReason?, createdAt, updatedAt)
  - `OrderItem`(id, orderId, kind, garmentType?, styleId?, title, personName?, design Json?,
    measurements Json?, measurementStatus, priceBreakdown Json, lineTotal, stage?, tailorId?,
    dueDate?, trialDate?, hasEmbroidery, version Int @default(1), createdAt;
    @@index[stage, dueDate])
  - `OrderLine`(id, orderId, orderItemId?, kind, label, taxClass, hsn, amount, taxable,
    rateBp Int, cgst, sgst, igst)
  - `StageEvent`(id, orderItemId, fromStage?, toStage, staffId?, note?, customerVisible,
    createdAt) + `StageMedia`(id, stageEventId, fileId)
  - `ItemChange`(id, orderItemId, actorKind, actorId, before Json, after Json, priceDelta,
    reason?, createdAt)
  - `AlterationJob`(id, orderItemId, status, description, free, price, paymentId?,
    requestedBy ActorKind, createdAt, updatedAt)
  - `Payment`(id, orderId?, alterationJobId?, giftCardId?, purpose, method, amount, status,
    providerOrderId? @unique, providerPaymentId? @unique, providerLinkId?, raw Json?,
    recordedById?, paidAt?, createdAt)
  - `Refund`(id, paymentId, amount, reason, providerRefundId?, status, staffId, createdAt)
  - `Invoice`(id, orderId?, paymentId?, kind, number @unique, financialYear, data Json, issuedAt)
    + `InvoiceCounter`(financialYear, kind, next; @@id)
- **Services:**
  - `Appointment`(id, customerId?, name, phone, type, startsAt, endsAt, status, orderId?,
    videoUrl?, address Json?, fee, notes?, reminderSentAt?, createdAt; @@index[startsAt])
  - `BlockedDate`(id, date @db.Date @unique, reason)
  - `Quote`(id, customerId, garmentType?, description, budgetMin?, budgetMax?, eventDate?,
    status, price?, makingDays?, staffNote?, validUntil?, createdAt) + `QuoteFile`(quoteId, fileId)
  - `WeddingGroup`(id, organizerId, name, weddingDate @db.Date, events Json,
    themeHexes String[], allowedStyleIds String[], paymentMode, inviteToken @unique, createdAt)
  - `GroupMember`(id, groupId, customerId?, name, role, phone?, design Json?,
    measurementProfileId?, status, orderItemId?, createdAt)
  - `SwatchRequest`(id, customerId, orderId, fabricIds String[], status, couponId?, createdAt)
- **Discounts and rewards:**
  - `Coupon`(id, code @unique, kind, value, minOrder, maxDiscount?, startsAt?, endsAt?,
    usageLimit?, perCustomerLimit?, firstOrderOnly, active, isSample, createdAt) +
    `CouponRedemption`(id, couponId, orderId @unique, customerId, amount, createdAt)
  - `GiftCard`(id, codeHash @unique, last4, initialAmount, balance, purchaserId?,
    recipientName, recipientPhone, message?, expiresAt?, status, purchaseOrderId?, createdAt)
    + `GiftCardTxn`(id, giftCardId, orderId?, amount, kind, createdAt)
  - `LoyaltyLedger`(id, customerId, points, reason, orderId?, createdAt;
    @@unique[orderId, reason])
  - `CreditLedger`(id, customerId, amount, reason, orderId?, createdAt)
- **Content:**
  - `Review`(id, customerId?, orderId?, styleId?, rating, title, body, status, isSample,
    createdAt) + `ReviewPhoto`(reviewId, fileId)
  - `GalleryItem`(id, title, fileId?, styleId?, consentConfirmed, isSample, sort)
  - `BlogPost`(id, slug @unique, title, excerpt, body, coverFileId?, publishedAt?, isSample,
    createdAt)
  - `FaqItem`(id, question, answer, category, sort, isSample)
  - `Enquiry`(id, name, phone, email?, message, status, createdAt)
- **Messaging:**
  - `Notification`(id, channel, to, template, vars Json, body, status, provider?,
    providerMessageId?, error?, attempts, sendAfter, sentAt?, customerId?, orderId?, marketing,
    createdAt; @@index[status, sendAfter])
  - `Broadcast`(id, title, body, channel, status, sentCount, createdById, createdAt)
  - `ChatSession`(id, customerId?, anonId?, createdAt) + `ChatMessage`(id, sessionId, role,
    content, createdAt)

- [ ] **Step 1:** Write the failing tests `tests/integration/schema.test.ts`:
  - "customer phone is unique": a second create with the same phone throws a Prisma error with code
    `P2002`.
  - "order with item and lines round-trips": create a Customer, then an Order with 1 OrderItem and
    2 OrderLines; read them back with includes and check the counts.
  - "payment provider ids are unique": a duplicate `providerPaymentId` throws `P2002`.
- [ ] **Step 2:** Run `npm run test:int -- schema`. Expected: FAIL.
- [ ] **Step 3:** Write the models above. Run `npx prisma migrate dev --name full_model`.
- [ ] **Step 4:** Run `npm run test:int`. Expected: PASS.
- [ ] **Step 5:** Log.

---

## Milestone B — Business rules (pure functions, unit tests)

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

### Task 10: Design system and page shells

**Files:**
- Create: `src/app/globals.css`, `src/components/ui/*` (Button, Input, Select, Textarea,
  Checkbox, RadioCards, Badge, Card, Dialog, Toast, Tabs, Table, Stepper, EmptyState, FileInput,
  Price).
- Create: `src/components/ui/motifs.tsx` (ArchFrame, JaaliPattern, GoldDivider, Buta).
- Create: `src/components/shop/{Header,Footer,WhatsAppButton,CurrencySwitcher,ConsentBanner,SampleBadge}.tsx`.
- Create: `src/app/(shop)/layout.tsx`, `src/components/admin/{Sidebar,AdminShell,StatCard,DataTable}.tsx`,
  `src/app/dev/ui/page.tsx` (shown only when `NODE_ENV !== 'production'`).

**Interfaces (Produces):**
- Tailwind `@theme` tokens: `--color-emerald-deep`, `--color-emerald`, `--color-gold`,
  `--color-gold-light`, `--color-ivory`, `--color-cream`, `--color-ink`, `--color-maroon` (the §6
  hex values). `--font-display` is Cormorant Garamond, `--font-label` Cinzel, `--font-body` Manrope,
  all via `next/font/google` (self-hosted at build).
- `Price` props: `{paise: number}`. It reads the `currency` cookie and shows ₹ plus the `≈` estimate.
- `ConsentBanner` stores the choice in the `consent` cookie and, for logged-in customers, as a
  `ConsentRecord`.

- [ ] **Step 1:** Build the tokens, components, motifs, shop shell (header, footer, floating
  WhatsApp button) and admin shell, following §6 and the §5.10 sketch.
- [ ] **Step 2:** Show every component on `/dev/ui`.
- [ ] **Step 3:** Run `npm run build`. Expected: exit 0.
- [ ] **Step 4:** Open `/dev/ui` at phone (390 px) and desktop widths with the Playwright MCP
  browser and take screenshots. Expected: no horizontal scroll, and text contrast passes AA (check
  ink-on-ivory and ivory-on-emerald).
- [ ] **Step 5:** Log.

### Task 11: SVG outfit renderer

**Files:**
- Create: `src/components/garment/{GarmentSvg.tsx,textures.tsx,parts/*.tsx,spec.ts}`.
- Test: `tests/unit/garment.test.tsx` (uses `react-dom/server` `renderToStaticMarkup`).

**Interfaces (Produces):**
- `type RenderSpec = {garmentType; fabricHex; texture: Texture; collar; length; closure; buttons; embroidery: {level; colourHex; placements: string[]}; bottom; bottomHex; addOns: string[]}`
- `GarmentSvg({spec, title, className}: {spec: RenderSpec; title: string; className?: string})`
  - viewBox `0 0 400 600`, faceless dress form.
  - Layer group ids: `layer-bottom`, `layer-body`, `layer-collar`, `layer-buttons`,
    `layer-embroidery`, `layer-addon-<code>`.
  - Has `role="img"` and `<title>`.
- `specFromDesign(design: DesignConfig, cat: {fabric?: {colourHex; texture}; values: {groupCode; code; renderKey}[]}): RenderSpec`

- [ ] **Step 1:** Write the failing tests:
  - Each of the 6 garment types renders `layer-body`.
  - `embroidery.level 'NONE'` renders no `layer-embroidery`.
  - Collar `SHAWL` vs `BAND` produce different `data-collar` attributes.
  - The add-on `SAFA` renders `layer-addon-SAFA`.
  - The output contains `<title>`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the silhouettes per type and length, the collars, buttons and embroidery
  motif patterns per placement, and the texture `<pattern>`/gradient definitions per Texture.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then view all types on `/dev/ui` and take
  screenshots.
- [ ] **Step 5:** Log.

### Task 12: Sessions, OTP login, staff login, permissions

**Files:**
- Create: `src/lib/auth/{session.ts,otp.ts,staff.ts,permissions.ts,rate-limit.ts}`, `src/proxy.ts`,
  `src/actions/auth.ts`.
- Create: `src/app/(shop)/login/page.tsx`, `src/app/admin/login/page.tsx`,
  `src/app/api/dev/last-otp/route.ts`.
- Test: `tests/integration/auth.test.ts`.

**Interfaces (Produces):**
- **Sessions:**
  - `createSession(kind, subjectId): Promise<void>`: a 32-byte token in a cookie
    (`sh_session` for customers, 30 days, Lax; `sh_admin` for staff, 12 h, Strict). The DB stores
    its sha256.
  - `getCustomer()`, `requireCustomer(nextPath?: string)` (redirects to `/login?next=`),
    `getStaff()`, `requireStaff(...roles)` (redirects to `/admin/login`), `destroySession(kind)`.
- **Rate limits:** `hit(key: string, limit: number, windowSec: number): Promise<boolean>`. It upserts
  `RateLimit` atomically with `INSERT … ON CONFLICT DO UPDATE … RETURNING count`.
- **OTP:**
  - `sendOtp(rawPhone, purpose, ip): Promise<{ok:true} | {ok:false, reason:'INVALID_PHONE'|'RATE_LIMITED'}>`
    - The code is 6 digits; the DB stores `sha256(code + OTP_PEPPER)`.
    - It expires in 10 minutes.
    - Limits: 3 per 10 minutes per phone, 10 per hour per IP.
    - The message is sent immediately (Task 14).
  - `verifyOtp(rawPhone, code, purpose): Promise<{ok:true, phone} | {ok:false, reason:'INVALID'|'EXPIRED'|'TOO_MANY_ATTEMPTS'}>`
    — maximum 5 attempts.
  - `loginOrCreateCustomer(phone, opts: {marketingWhatsapp: boolean}): Promise<Customer>` — makes a
    unique referral code.
- **Staff:**
  - `verifyStaffLogin(email, password, totp?): Promise<StaffUser | null>` — bcrypt cost 12; TOTP is
    required when `totpSecret` is set. Limit: 5 per 15 minutes per email.
- **Permissions:**
  - `can(role, perm: Permission): boolean`, with the matrix from §5.12.
  - Permissions: `orders.read`, `orders.write`, `orders.price`, `orders.refund`,
    `orders.override`, `production.read`, `production.write`, `customers.read`, `catalog.write`,
    `content.write`, `settings.write`, `staff.write`, `reports.read`, `messages.write`.
  - TAILOR has only `production.read` and `production.write`.
- **Dev OTP route:** `GET /api/dev/last-otp?phone=` returns the latest OTP text from the outbox.
  It returns 404 unless `NODE_ENV !== 'production'` and `SMS_PROVIDER === 'test'`.

- [ ] **Step 1:** Write the failing tests:
  - "OTP happy path": the same customer is returned for `'98765 43210'` and `'+919876543210'`
    (Review Focus 3).
  - "wrong code 5 times locks": the 6th attempt with the right code gives `TOO_MANY_ATTEMPTS`.
  - "expired code": with fake timers 11 minutes later, the result is `EXPIRED`.
  - "4th send in 10 min": gives `RATE_LIMITED`.
  - "session token stored hashed": the `tokenHash` is not the raw token.
  - "staff TOTP required": a correct password without TOTP returns null; with a valid `otpauth`
    code it returns the user.
  - "tailor cannot read customers": `can('TAILOR', 'customers.read') === false`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the modules, the actions (`sendLoginOtp`, `verifyLoginOtp`, `logout`,
  `staffLogin`, `staffLogout`), the login pages (two steps: phone → code; a "WhatsApp offers"
  opt-in checkbox; a dev toast showing the OTP) and `src/proxy.ts` (`/admin/*` without
  `sh_admin` → `/admin/login`; `/account/*` without `sh_session` → `/login`).
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

### Task 13: File uploads and serving

**Files:**
- Create: `src/lib/integrations/storage/local.ts`, `src/lib/files.ts`,
  `src/app/api/upload/route.ts`, `src/app/media/[...path]/route.ts`,
  `src/app/api/files/[id]/route.ts`.
- Test: `tests/integration/files.test.ts`.

**Interfaces (Produces):**
- `saveUpload(bytes: Uint8Array, meta: {filename: string; visibility: Visibility; customerId?: string; staffId?: string; allow: 'image'|'image+video'}): Promise<File>`
  - Sniffs magic bytes: JPEG, PNG, WebP; MP4 when video is allowed.
  - Maximum 10 MB.
  - Images are re-encoded to WebP (max 2000 px) with `sharp`, which drops all metadata.
  - Saved to `storage/<visibility>/<yyyy>/<mm>/<id>.<ext>`.
- `publicUrl(file): string` → `/media/<key>`.
- `canReadFile(file, viewer: {customerId?: string; staff?: StaffUser}): boolean`
- `POST /api/upload` (multipart, one file): needs a customer or staff session; rate limited to
  30/hour; returns `{id, url}`.

- [ ] **Step 1:** Write the failing tests:
  - An EXE renamed `.jpg` is rejected with `UNSUPPORTED_TYPE`.
  - An 11 MB image is rejected with `TOO_LARGE`.
  - A JPEG with EXIF GPS → the stored WebP has no EXIF (`sharp(...).metadata()` has no `exif`).
  - A private file can't be read by another customer, but can be read by its owner and by staff.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. `/media` serves only PUBLIC files with
  `Cache-Control: public, max-age=31536000, immutable`. `/api/files/[id]` checks `canReadFile`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

### Task 14: Message outbox, senders, worker

**Files:**
- Create: `src/lib/integrations/messaging/{templates.ts,outbox.ts,test.ts,whatsapp-meta.ts,sms-msg91.ts,email-smtp.ts,index.ts}`.
- Create: `src/lib/data/worker.ts`, `scripts/worker.ts`, `src/app/api/cron/route.ts`.
- Test: `tests/integration/messaging.test.ts`.

**Interfaces (Produces):**
- `TemplateName` covers the §9 list plus PRICE_CHANGED, ALTERATION_UPDATE and BALANCE_LINK.
- `renderTemplate(name, vars): {text: string; whatsapp: {template: string; params: string[]}}`
- `enqueueMessage(m: {channel; to; template; vars; customerId?; orderId?; sendAfter?: Date; marketing?: boolean; immediate?: boolean}): Promise<Notification>`
  - A marketing message to someone who isn't opted in is stored as SKIPPED.
  - `immediate` sends inline.
- `processOutbox(limit = 50): Promise<number>`: picks PENDING rows where `sendAfter ≤ now()` using
  `FOR UPDATE SKIP LOCKED`, and retries with backoff 1, 5, then 30 minutes. After 4 attempts the
  row is FAILED.
- Senders: `test` (marks SENT, provider 'test'), `meta` (WhatsApp Cloud API template message),
  `msg91` (flow API), `smtp` (nodemailer).
- **SMS fallback:** when a WhatsApp message ends FAILED and it isn't marketing, the same text is
  enqueued once by SMS.
- `runWorkerTick(): Promise<void>` calls processOutbox plus the jobs that later tasks register
  through `registerJob(name, fn)`.
- `scripts/worker.ts` loops every 30 seconds.
- `POST /api/cron` with `Authorization: Bearer CRON_SECRET` runs one tick.

- [ ] **Step 1:** Write the failing tests:
  - A marketing message without opt-in is SKIPPED.
  - The test sender marks the row SENT, and `body` equals the rendered text.
  - A sender that throws: attempts=1, `sendAfter` about +1 minute; after 4 failures the row is
    FAILED.
  - Two parallel `processOutbox` calls never send the same row twice.
  - A non-marketing WhatsApp row that ends FAILED creates exactly one SMS row with the same body.
  - The Meta sender builds `{messaging_product:'whatsapp', to, type:'template', template:{name, language:{code:'en'}, components:[{type:'body', parameters}]}}`
    (with `fetch` mocked).
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

### Task 15: Seed data (all sample)

**Files:**
- Create: `prisma/seed.ts`, `prisma/seed-data/{options.ts,fabrics.ts,styles.ts,content.ts,demo.ts}`.
- Test: `tests/integration/seed.test.ts`.

**Interfaces (Produces):**
- **Option groups**, by code: `collar`, `length`, `closure`, `buttons`, `embroidery_level`,
  `embroidery_type`, `embroidery_colour`, `embroidery_placement` (multi), `bottom`, `lining`,
  `fit`, `addons` (multi), `monogram`.
  - Each value has a price, extra days, `renderKey`, keywords and garment types.
  - Add-ons have tax classes: safa/stole/pocket square → APPAREL, mojari → FOOTWEAR,
    mala/brooch/kalgi → JEWELLERY.
- **Catalogue:** about 30 fabrics across all types, and about 20 styles (3–4 per garment type),
  with occasions and default options. All have `isSample: true`.
- **Staff:** `owner@sherwanihub.local`, `sales@…`, `tailor@…`. Random passwords are printed once.
- **Demo:**
  - 4 customers, and 6 orders spread across stages.
  - 1 wedding group, 1 quote, 5 upcoming appointments.
  - 8 sample reviews, 3 blog posts, 10 FAQs, 6 gallery items.
- `seed()` is idempotent (upsert by slug/code/email).

- [ ] **Step 1:** Write the failing tests:
  - After running the seed twice, the counts equal the counts after one run.
  - Every review/style/fabric/blog row has `isSample === true`.
  - Every OptionValue in group `addons` has a non-null tax class.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Wire `npm run setup` to: start the db, `migrate deploy`, seed, stop.
- [ ] **Step 4:** Run the tests. Expected: PASS. Run `npm run setup` on the dev DB. Expected: it
  prints the staff passwords and exits 0.
- [ ] **Step 5:** Log, recording where the demo passwords are shown (never written to files).

---

## Milestone D — Catalogue, studio, account

### Task 16: Catalogue pages and search

**Files:**
- Create: `src/lib/data/catalog.ts`, `src/app/(shop)/page.tsx`,
  `src/app/(shop)/collections/page.tsx`, `src/app/(shop)/collections/[type]/page.tsx`,
  `src/app/(shop)/occasions/[occasion]/page.tsx`, `src/app/(shop)/styles/[slug]/page.tsx`,
  `src/app/(shop)/fabrics/page.tsx`, `src/app/(shop)/search/page.tsx`.
- Create: `src/components/shop/{StyleCard,StyleGallery,FilterBar,ReviewList,JsonLd}.tsx`.
- Test: `tests/integration/catalog.test.ts`.

**Interfaces (Produces):**
- `listStyles(f: {garmentType?; occasion?; colourFamily?; fabricType?; embroideryLevel?; minPrice?; maxPrice?; sort?: 'featured'|'price_asc'|'price_desc'|'newest'}): Promise<StyleCardData[]>`
  - `StyleCardData = {id; slug; name; garmentType; occasions; priceFrom; image?: string; spec: RenderSpec; isSample}`
- `listFabrics(f: {garmentType?; type?; colourFamily?}): Promise<FabricCard[]>`
  - `FabricCard = {id; slug; name; type; colourName; colourHex; colourFamily; texture; pricePerMetre; swatchUrl?: string; lowStock: boolean}`
- `getStyle(slug): Promise<StyleDetail | null>`
- `priceFrom(style, defaultFabric, defaultValues, settings): number` (uses `priceItem`).
- `searchCatalog(q: string): Promise<{styles; fabrics; posts}>` — Postgres
  `to_tsvector`/`plainto_tsquery` plus `fuzzyScore` over names, ranked.

- [ ] **Step 1:** Write the failing tests:
  - A `garmentType` filter returns only that type.
  - The `maxPrice` filter uses `priceFrom`.
  - Inactive styles are hidden.
  - `searchCatalog('sherwaani')` returns sherwani styles first.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the data functions and pages (home per the §5.10 sketch; the style page
  per §5.1 with JSON-LD `Product` + `BreadcrumbList`), with `generateMetadata` per page.
- [ ] **Step 4:** Run the tests. Expected: PASS. Run `npm run build`. Expected: exit 0.
- [ ] **Step 5:** Log.

### Task 17: Design studio

**Files:**
- Create: `src/lib/data/studio.ts`, `src/actions/studio.ts`,
  `src/components/studio/{Studio.tsx,StepPicker.tsx,PriceSummary.tsx,DeadlineBadge.tsx}`.
- Create: `src/app/(shop)/design/page.tsx`, `src/app/(shop)/design/s/[token]/page.tsx` (shared,
  read-only).
- Test: `tests/integration/studio.test.ts`.

**Interfaces:**
- Consumes `priceItem`, `checkDeadline`, `specFromDesign`, `GarmentSvg`.
- **Produces** `loadStudioCatalog(garmentType): Promise<{groups: {code; name; step; multi; required; values: {code; label; price; renderKey; extraDays}[]}[]; fabrics: FabricCard[]}>`
- **Produces** `quoteDesign(design: DesignConfig, opts?: {chestCm?: number; eventDate?: string; courier?: 'NONE'|'IN'|'INTL'; rush?: boolean}): Promise<{ok:true, price: ItemPrice, deadline?: DeadlineResult} | {ok:false, errors: Record<string,string>}>`
  - It rejects values not valid for the garment type, a missing required group, and inactive
    fabrics.
- **Produces** actions `saveDesign(design, title)` → `{shareToken}` and
  `addDesignToCart(design, personName, measurementProfileId?)`.
- **Produces** `activeLoad(): Promise<number>` in `src/lib/data/load.ts`: the number of items in
  orders that aren't cancelled, with a stage before READY, plus `alterationWeight` × alteration jobs
  that aren't DONE or CANCELLED. Every deadline check uses it.
- Reference photos in the studio's last step upload through `/api/upload` (PRIVATE) and are kept
  in `design.referenceFileIds`. Uploading needs a login; logged-out users are asked to log in at
  that step.
- The studio state lives in the URL (`?style=` prefill, `?saved=` token) and React state. Every
  change calls `quoteDesign`, debounced by 250 ms.

- [ ] **Step 1:** Write the failing tests:
  - `quoteDesign` with collar `NOTCH` on a SHERWANI returns `errors.collar`.
  - A valid design returns a price equal to `priceItem` on the same inputs.
  - A missing required `length` returns `errors.length`.
  - A shared design page can't change the saved design (the save action needs the owner).
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the UI per the §5.2 sketch: steps, live `GarmentSvg`, price, deadline
  badge, "Save", "Share on WhatsApp" (a `wa.me` link) and "Add to cart".
- [ ] **Step 4:** Run the tests. Expected: PASS. Check the studio at 390 px and desktop
  (screenshots).
- [ ] **Step 5:** Log.

### Task 18: Measurements and customer account

**Files:**
- Create: `src/lib/data/account.ts`, `src/actions/account.ts`, `src/components/shop/MeasureGuide.tsx`.
- Create: `src/app/(shop)/account/{page,measurements/page,designs/page,addresses/page,wishlist/page,rewards/page,privacy/page}.tsx`.
- Test: `tests/integration/account.test.ts`.

**Interfaces (Produces):**
- `saveMeasurementProfile(customerId, input: {id?; name; relation?; unit; values; body; source; standardSize?}): Promise<MeasurementProfile>`
  — validates with `validateMeasurements`.
- `exportMyData(customerId): Promise<object>` — includes only this customer's rows.
- `deleteMyAccount(customerId): Promise<void>`:
  - Clears name, email and addresses; sets the phone to `deleted:<id>`; sets `deletedAt`; deletes
    measurement profiles, saved designs and sessions.
  - Keeps orders, lines and invoices.
- `setConsent(customerId, kind, granted, source)` writes a `ConsentRecord` and updates the flags.
- `pointsBalance(customerId)` and `creditBalance(customerId)` are sums over the ledgers.
- `toggleWishlist(customerId, styleId): Promise<boolean>` (true = now saved). The heart button on
  style cards and the style page calls it; logged-out users go to `/login`.

- [ ] **Step 1:** Write the failing tests:
  - An implausible chest value is rejected.
  - The export contains no other customer's data.
  - After deletion: no profiles; the invoice still exists; the old phone can sign up fresh.
  - A consent change writes a record.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the pages:
  - Measurements: the 5 ways from §5.3. Standard size and estimate prefill the values and set the
    source; "book a visit" links to `/book?type=MEASUREMENT`.
  - Rewards: points and the referral link.
  - Privacy: consent switches, export download, delete with confirmation.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

---

## Milestone E — Cart, checkout, payments, documents

### Task 19: Cart

**Files:**
- Create: `src/lib/data/cart.ts`, `src/actions/cart.ts`, `src/app/(shop)/cart/page.tsx`.
- Test: `tests/integration/cart.test.ts`.

**Interfaces (Produces):**
- `getCart({customerId?; anonId?})`.
- `addItem(cartRef, item: {kind; design?; personName?; measurementProfileId?; quoteId?; giftCard?: {amount; recipientName; recipientPhone; message?}; swatchFabricIds?: string[]; groupMemberId?})`.
- `removeItem(cartRef, itemId)`.
- `priceCart(cartRef): Promise<{items: {id; title; price: ItemPrice}[]; subtotal}>` — always
  recomputed from current data.
- `mergeAnonCart(anonId, customerId)` runs at login.
- The anon cart id lives in the `sh_cart` cookie (random 16 bytes, 30 days).
- Worker job `abandonedCarts`: a customer cart with items, idle more than 24 h, with
  `reminderSentAt` null and the customer opted in to WhatsApp marketing → enqueue ABANDONED_CART
  (marketing) and set `reminderSentAt`.

- [ ] **Step 1:** Write the failing tests:
  - When an anonymous cart with 1 item merges into a customer cart with 1 item, the customer cart
    has 2 items.
  - `abandonedCarts` reminds an opted-in idle cart exactly once, and skips a customer who isn't
    opted in.
  - After a fabric price change, `priceCart` reflects the new price.
  - A swatch kit with 7 fabrics is rejected (max 6).
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Call `mergeAnonCart` inside `verifyLoginOtp`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

### Task 20: Checkout, payments, receipts and invoices

**Files:**
- Create: `src/lib/data/checkout.ts`, `src/lib/data/payments.ts`, `src/lib/data/documents.ts`.
- Create: `src/lib/integrations/payments/{types.ts,index.ts,test.ts,razorpay.ts}`.
- Create: `src/actions/checkout.ts`, `src/app/(shop)/checkout/page.tsx`,
  `src/app/(shop)/checkout/success/page.tsx`, `src/app/(shop)/pay/[paymentId]/page.tsx`,
  `src/app/(shop)/pay/test/[paymentId]/page.tsx`, `src/app/api/webhooks/razorpay/route.ts`,
  `src/app/(shop)/documents/[id]/page.tsx`.
- Test: `tests/integration/checkout.test.ts`, `tests/integration/payments.test.ts`.

**Interfaces (Produces):**
- `placeOrder(customerId, input: {fulfilment; addressId?; eventDate?; rush: boolean; couponCode?; usePoints?: number; useCredit?: boolean; giftCardCode?: string; utm?}): Promise<{orderId; number; paymentId; amountDue}>`
  - All in one transaction.
  - It prices the cart, applies discounts in this order: coupon, group, referral, points. Gift
    card and store credit come after as payment methods.
  - It runs the deadline check (refusing NOT_POSSIBLE unless the item is a gift card or swatch
    kit) and calls `computeOrderTotals`.
  - It creates the Order (number `SH-<yyyy>-<5-digit seq>`), OrderItems (status `PENDING` unless
    the profile is shop-measured, which gives `CONFIRMED`), OrderLines, and a CREATED Payment of
    `advanceDue`. Gift cards and swatch kits need the full amount.
  - It records the coupon redemption, then clears the cart.
- `PaymentProvider`:
  - `{name; createIntent({paymentId, amount, receipt, customer}): Promise<{providerOrderId}>; verifyCheckout({providerOrderId, providerPaymentId, signature}): boolean; verifyWebhook(raw, signature): boolean; createPaymentLink({paymentId, amount, customer, description, expireBy}): Promise<{id, url}>; refund({providerPaymentId, amount}): Promise<{id}>}`
  - Razorpay: `POST /v1/orders`; HMAC-SHA256 of `order_id|payment_id` with the key secret; the
    webhook HMAC over the raw body with the webhook secret; `POST /v1/payment_links`;
    `POST /v1/payments/{id}/refund`. Uses `fetch` with Basic auth.
- `markPaymentPaid(paymentId: string, evidence: {providerPaymentId?: string; method: PaymentMethod; amount: number; raw?: unknown}): Promise<'APPLIED'|'ALREADY_APPLIED'>`
  - **Idempotent**: a conditional update `WHERE status='CREATED'`.
  - It checks that the amount matches.
  - It updates `amountPaid` and `deriveOrderStatus`, issues a RECEIPT invoice, enqueues
    ORDER_CONFIRMED or a payment message, and activates the gift card if this was one.
- `nextInvoiceNumber(kind, date): Promise<string>` uses `InvoiceCounter` with
  `UPDATE … RETURNING`.
- `issueTaxInvoice(orderId)` runs when the order is DELIVERED.

- [ ] **Step 1:** Write the failing tests:
  - `placeOrder` with one 2857500 design gives `amountDue === 1428800` and a CREATED payment.
  - **Review Focus 1:** calling `markPaymentPaid` twice with the same evidence gives `APPLIED`
    then `ALREADY_APPLIED`; `amountPaid` is counted once, there's 1 receipt and 1 ORDER_CONFIRMED
    notification.
  - A wrong amount throws `AMOUNT_MISMATCH`.
  - The webhook route with a bad signature returns 401.
  - Receipt numbers for two payments are consecutive (`SH/2026-27/0001`, `/0002`).
  - Coupon `usageLimit: 1` used by two `placeOrder` calls in parallel: one succeeds and the other
    gets `COUPON_USED_UP`.
  - Gift card partial use: a 500000 card on a 1428800 advance leaves a 0 balance and a remaining
    payment of 928800.
  - The test provider's `verifyCheckout` returns true only for its own `test_sig`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the services, the provider pair and the pages:
  - Checkout steps per §5.6.
  - The pay page loads `checkout.js` for Razorpay, or redirects to `/pay/test/[id]` for test mode.
  - The test page has Success/Fail buttons that call the same `markPaymentPaid`.
  - Documents are printable HTML with a GST breakdown per line.
  - UTM capture: `src/proxy.ts` copies `utm_source/medium/campaign` from any landing URL into
    the `sh_utm` cookie (7 days); `placeOrder` saves it in `Order.utm`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

---

## Milestone F — Orders, production, changes, alterations

### Task 21: Admin orders and production

**Files:**
- Create: `src/lib/data/production.ts`, `src/lib/data/admin-orders.ts`, `src/actions/admin/orders.ts`.
- Create: `src/app/admin/(panel)/layout.tsx`, `src/app/admin/(panel)/orders/page.tsx`,
  `src/app/admin/(panel)/orders/[id]/page.tsx`,
  `src/app/admin/(panel)/orders/[id]/job-card/[itemId]/page.tsx`,
  `src/app/admin/(panel)/production/page.tsx`,
  `src/app/admin/(panel)/production/item/[id]/page.tsx`.
- Create: `src/lib/integrations/shipping/{manual.ts,shiprocket.ts}`.
- Test: `tests/integration/production.test.ts`.

**Interfaces (Produces):**
- `moveStage(itemId, to: Stage, actor: StaffUser, opts: {note?; reason?; override?; mediaFileIds?: string[]; expectedVersion: number}): Promise<void>`
  - Uses `canTransition`.
  - Updates with `WHERE id AND version = expectedVersion` and increments `version`; otherwise
    throws `STALE`.
  - Writes a StageEvent and enqueues a STAGE_UPDATE, TRIAL_READY or ORDER_READY message (the
    latter with a balance payment link).
  - Re-derives the order status.
- `tailorItemView(itemId): Promise<TailorItem>` — includes only design, measurements, fabric,
  dates, notes, reference/stage media, the customer's **first name** and the order number.
- `recordOfflinePayment(orderId, {method, amount}, staff)`, `sendBalanceLink(orderId, staff)`,
  `setTracking(orderId, {courierName, trackingNumber, trackingUrl}, staff)` (→ DISPATCHED message),
  `markDelivered(orderId, staff, {override?, reason?})`.
- `cancelOrder(orderId, staff, reason)`:
  - Owner only.
  - Before CUTTING: refund in real mode, or credit if chosen.
  - After CUTTING: the advance is kept.
- The job card is an A5 print page with a QR code (`qrcode` → SVG) linking to
  `/admin/production/item/<id>`.

- [ ] **Step 1:** Write the failing tests:
  - `moveStage` enqueues a STAGE_UPDATE to the customer's phone.
  - A stale `expectedVersion` throws `STALE`.
  - `tailorItemView` JSON has no `phone`, `email`, `address`, `payments` or `amountPaid` keys (deep
    key scan).
  - `markDelivered` with a balance due as SALES throws `BALANCE_DUE`.
  - Cancelling before CUTTING with the credit option adds `CreditLedger` +amountPaid.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the services, the pages (orders list with filters, order detail, board
  columns by stage, tailor phone page with big buttons and a photo upload) and the job card print
  CSS.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

### Task 22: Tracking, order changes, alterations

**Files:**
- Create: `src/lib/data/order-changes.ts`, `src/lib/data/alterations.ts`, `src/lib/data/tracking.ts`.
- Create: `src/actions/orders.ts`, `src/app/(shop)/account/orders/[number]/page.tsx`,
  `src/app/(shop)/account/orders/[number]/edit/[itemId]/page.tsx`, `src/app/(shop)/track/page.tsx`.
- Create: `src/app/admin/(panel)/orders/[id]/items/[itemId]/edit/page.tsx`.
- Test: `tests/integration/changes.test.ts`.

**Interfaces (Produces):**
- `changeItem(itemId, patch: {design?: DesignConfig; measurements?: {values; source}; extras?: {label; amount}[]; priceAdjustment?: {amount: number; reason: string}}, actor: {kind:'CUSTOMER', customerId} | {kind:'STAFF', staff: StaffUser}, expectedVersion: number): Promise<{totalDelta; balance; credit}>`
  - Customers only while `isCustomerEditable`. Staff may change design and measurements before
    CUTTING, and only add extras after it.
  - Sales may adjust the price by at most `salesMaxDiscountPercent` of the line; the owner has no
    limit; a reason is required.
  - It reprices with `priceItem`, `rediscount` and `computeOrderTotals`, then rewrites the lines.
  - `settleChange` → credit goes to the `CreditLedger`.
  - It writes an `ItemChange` and enqueues PRICE_CHANGED when the total changes.
- `confirmMeasurements(itemId, values, staff)` sets `CONFIRMED` and reprices when the size factor
  changes.
- `requestAlteration(itemId, actor, description)`:
  - `free` = within `alterationDays` of `deliveredAt`.
  - A paid job gets its price from staff (`priceAlteration`) and a payment link.
- `moveAlteration(jobId, to, staff)`.
- `completeOrderIfDone(orderId)`: COMPLETED when every item is DELIVERED and `amountPaid ≥ total`.
  It adds points (EARN, unique per order) and the referral reward once.
- `trackOrder(number, phone, otpCode)` → a public timeline (customer-visible events + media).

- [ ] **Step 1:** Write the failing tests:
  - **Review Focus 2:** a customer `changeItem` with a version read before a staff `moveStage`
    to CUTTING throws `NOT_EDITABLE` or `STALE`, and the design is unchanged.
  - Sales `priceAdjustment` of −15% throws `LIMIT`; the owner's is applied.
  - An upgrade from MEDIUM to HEAVY embroidery raises the total, increases the balance and
    enqueues PRICE_CHANGED.
  - A downgrade below the amount paid credits the difference.
  - An alteration 10 days after delivery is free; at 20 days it isn't.
  - `completeOrderIfDone` called twice adds points once.
  - Tracking with the wrong OTP shows no data.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the services and pages: account order timeline (with stage photos), edit
  page (the studio in edit mode), guest tracking, and staff item edit. Add an "Alterations"
  column group to the production board (from Task 21) and a "Request alteration" button on
  delivered items in the account.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

### Task 23: Walk-in orders

**Files:**
- Create: `src/lib/data/walk-in.ts`, `src/actions/admin/walk-in.ts`,
  `src/app/admin/(panel)/orders/new/page.tsx`.
- Test: `tests/integration/walk-in.test.ts`.

**Interfaces (Produces):**
- `createWalkInOrder(staff, input: {phone; name; items: {design: DesignConfig; personName; measurements?: {values; source}}[]; eventDate?; advance: {method: 'CASH'|'UPI_COUNTER'|'CARD_COUNTER'; amount}}): Promise<{orderId; number}>`
  - Reuses `placeOrder` internals with `source: 'WALK_IN'`.
  - It creates the customer if needed and marks the advance paid through `markPaymentPaid`.

- [ ] **Step 1:** Write the failing test: the walk-in order has source WALK_IN, amountPaid equal to
  the advance, a receipt, and status CONFIRMED.
- [ ] **Step 2:** Run the test. Expected: FAIL.
- [ ] **Step 3:** Implement. The page reuses `Studio` in admin mode, plus a measurement form and a
  payment block.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** Log.

---

## Milestone G — Services

### Task 24: Appointments

**Files:**
- Create: `src/lib/domain/slots.ts`, `src/lib/data/appointments.ts`, `src/actions/appointments.ts`,
  `src/lib/integrations/video/jitsi.ts`.
- Create: `src/app/(shop)/book/page.tsx`, `src/app/admin/(panel)/appointments/page.tsx`.
- Test: `tests/unit/slots.test.ts`, `tests/integration/appointments.test.ts`.

**Interfaces (Produces):**
- `daySlots(dateStr: string, hours: Settings['hours'], blocked: string[], bookedCounts: Record<string, number>): {start: string; available: boolean}[]`
  (IST `HH:mm`).
- `bookAppointment(input: {phone; name; type; date; time; orderId?; address?; notes?}, customerId?): Promise<Appointment>`
  - Runs in a transaction that locks the slot's count:
    `SELECT … FOR UPDATE` on a per-slot advisory lock `pg_advisory_xact_lock(hashtext(slotKey))`.
  - VIDEO gets `https://meet.jit.si/SherwaniHub-<random 12>`. HOME_VISIT adds `homeVisitFee`.
  - Enqueues APPOINTMENT_BOOKED.
- A worker job sends `APPOINTMENT_REMINDER` 24 h before (once, using `reminderSentAt`).

- [ ] **Step 1:** Write the failing tests:
  - Monday 11:00–20:00 with 30-minute slots gives 18 slots; Sunday gives 0; a blocked date gives 0;
    2 bookings at 11:00 with `perSlot` 2 make it unavailable.
  - **Review Focus 4:** a date string is taken as IST: `2026-12-07 11:00` is stored as
    `2026-12-07T05:30:00Z`.
  - **Review Focus 5:** two parallel bookings for the last place → one succeeds, the other gets
    `SLOT_FULL`.
  - The reminder job sends once.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the services, booking page (type → date → slot → OTP if logged out) and
  admin day/week list with status buttons.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

### Task 25: Quotes from reference photos

**Files:**
- Create: `src/lib/data/quotes.ts`, `src/actions/quotes.ts`, `src/app/(shop)/quote/page.tsx`,
  `src/app/(shop)/quotes/[id]/page.tsx`, `src/app/admin/(panel)/quotes/page.tsx`.
- Test: `tests/integration/quotes.test.ts`.

**Interfaces (Produces):**
- `requestQuote(customerId, {description; fileIds (≤5, PRIVATE, owned); garmentType?; budgetMin?; budgetMax?; eventDate?})`
- `answerQuote(id, {price; makingDays; staffNote}, staff)`: sets `validUntil = now + validDays` and
  enqueues QUOTE_READY.
- `acceptQuote(id, customerId)` → a QUOTE cart item at exactly `price`.
- A worker job marks quotes EXPIRED.

- [ ] **Step 1:** Write the failing tests:
  - Accepting someone else's quote throws `NOT_FOUND`.
  - Accepting an expired quote throws `EXPIRED`.
  - The cart line equals the quoted price.
  - A file the customer doesn't own is rejected.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

### Task 26: Wedding party

**Files:**
- Create: `src/lib/data/groups.ts`, `src/actions/groups.ts`,
  `src/app/(shop)/wedding-party/page.tsx`, `src/app/(shop)/wedding-party/[id]/page.tsx`,
  `src/app/(shop)/join/[token]/page.tsx`, `src/app/(shop)/account/groups/page.tsx`,
  `src/app/admin/(panel)/groups/page.tsx`.
- Test: `tests/integration/groups.test.ts`.

**Interfaces (Produces):**
- `createGroup(organizerId, {name; weddingDate; events; themeHexes; allowedStyleIds; paymentMode})`
  → `{id; inviteToken}`.
- `joinGroup(token, customerId, {name; role})`.
- `inviteMember(groupId, organizerId, {name; role; phone})` creates an INVITED member and enqueues
  GROUP_INVITE with the join link. The organizer can also share the link on WhatsApp.
- `saveMemberDetails(memberId, customerId, {design; measurementProfileId})` sets READY.
- `groupCheckoutItems(groupId, actor)` — ORGANIZER mode: all READY members' items go to the
  organizer's cart; SPLIT mode: only the actor's own.
- `groupPercent(groupId)` uses `groupDiscountPercent(readyCount)`; `placeOrder` applies it when the
  cart has group items.

- [ ] **Step 1:** Write the failing tests:
  - A member can't pick a style outside `allowedStyleIds`.
  - 4 ready members give 5%.
  - In SPLIT mode, each member's order links to `groupId` and contains only their item.
  - ORGANIZER mode puts all items in one order.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement, including the event planner section on the organizer board (outfits
  per event).
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

### Task 27: Gift cards, swatch kits, points, referral

**Files:**
- Create: `src/lib/data/gift-cards.ts`, `src/lib/data/swatches.ts`, `src/lib/data/rewards.ts`.
- Create: `src/app/(shop)/gift-cards/page.tsx`, `src/app/(shop)/swatch-kit/page.tsx`.
- Test: `tests/integration/rewards.test.ts`.

**Interfaces (Produces):**
- `issueGiftCardOnPayment(paymentId)`: the code is 16 characters
  (`XXXX-XXXX-XXXX-XXXX` from an unambiguous alphabet); the DB stores the sha256 + last4. It
  enqueues GIFT_CARD to the recipient.
- `redeemGiftCard(code, orderId, amount)` / `giftCardBalance(code)`.
- `onSwatchKitPaid(orderId)` creates a single-use FLAT coupon worth the fee, tied to the customer.
- `applyReferral(customerId, code)`: first order only, and not your own code.
- `earnPoints(orderId)` (called from `completeOrderIfDone`).

- [ ] **Step 1:** Write the failing tests:
  - The gift card code is stored hashed and isn't recoverable from the DB.
  - A balance can be used over 2 orders.
  - Using your own referral code is rejected.
  - Paying for a swatch kit creates a coupon equal to the fee, usable once by that customer only.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

---

## Milestone H — Admin management

### Task 28: Catalogue and content admin

**Files:**
- Create: `src/actions/admin/{catalog,content}.ts`.
- Create: `src/app/admin/(panel)/{styles,fabrics,options,coupons,gift-cards,swatches,reviews,gallery,blog,faq,enquiries}/page.tsx`
  plus `[id]` edit pages where needed.
- Create: `src/lib/data/sample-content.ts`.
- Test: `tests/integration/admin-catalog.test.ts`.

**Interfaces (Produces):**
- CRUD actions per entity, gated by `can(role, 'catalog.write' | 'content.write')`, each writing an
  AuditLog row.
- `removeSampleContent(staff)` (OWNER only): deletes rows with `isSample = true` and the demo
  customers/orders the seed created (tracked with a `seed:` note), in an order that respects
  foreign keys.
- Fabric `stockCm` below `lowStockCm` shows a badge and a dashboard alert.
- Swatch requests: "Mark dispatched" (with tracking) enqueues SWATCH_DISPATCHED.

- [ ] **Step 1:** Write the failing tests:
  - A SALES user calling `removeSampleContent` throws `FORBIDDEN`.
  - After the owner runs it, `count(isSample) === 0` and non-sample rows created in the test
    remain.
  - Editing an OptionValue price changes `quoteDesign`'s output.
  - Every write adds an AuditLog row.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the list and edit pages with `DataTable` and forms; style images go
  through the upload route.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

### Task 29: Settings, staff, audit, reports, dashboard, messages

**Files:**
- Create: `src/actions/admin/{settings,staff,messages}.ts`, `src/lib/data/reports.ts`.
- Create: `src/app/admin/(panel)/{page,settings/page,staff/page,audit/page,reports/page,messages/page,broadcasts/page}.tsx`.
- Create: `src/app/admin/(panel)/customers/page.tsx` and `customers/[id]/page.tsx` (profiles,
  orders, appointments, notes; needs `customers.read`, so tailors can't open it), and
  `src/actions/admin/customers.ts` (`saveCustomerNotes`).
- Test: `tests/integration/admin-ops.test.ts`.

**Interfaces (Produces):**
- `dashboard(): Promise<{todayAppointments; dueThisWeek; lateItems; pendingBalances; newQuotes; newEnquiries; lowStock}>`
  — `lateItems` are items with `dueDate < today` and a stage before READY.
- `salesByMonth(fromIso, toIso)`, `paymentsReceived(...)`, `itemsByStage()`, `topStyles(n)`,
  `avgDaysPerStage()`, `quoteConversion()`.
- `createStaff`, `setRole`, `deactivate`, `setupTotp` (returns an `otpauth://` URI plus a QR
  code).
- `sendBroadcast(broadcastId, staff)` enqueues to opted-in customers only.
- Worker job `lateItemAlerts` sends LATE_ITEMS to the owner every day at 09:00 IST.

- [ ] **Step 1:** Write the failing tests:
  - A broadcast to 3 customers (1 opted in) creates 1 PENDING and 2 SKIPPED.
  - `salesByMonth` adds up the seeded test orders correctly.
  - A late item shows on the dashboard.
  - A non-owner can't open settings (`requireStaff('OWNER')` throws or redirects).
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. The settings page edits each settings key with a Zod-backed form; the
  integration status is read-only from env.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

---

## Milestone I — Extras, content, SEO

### Task 30: AI and photo extras

**Files:**
- Create: `src/lib/integrations/llm/{types.ts,index.ts,anthropic.ts,openai-compatible.ts}`,
  `src/lib/data/stylist.ts`, `src/app/api/stylist/route.ts`.
- Create: `src/components/shop/StylistWidget.tsx`, `src/app/(shop)/stylist/page.tsx`,
  `src/app/(shop)/design/describe/page.tsx`, `src/app/(shop)/bride-match/page.tsx`,
  `src/app/(shop)/try-on/page.tsx`.
- Test: `tests/integration/stylist.test.ts`, `tests/unit/llm-adapters.test.ts`.

**Interfaces (Produces):**
- `LlmProvider = {name; chat({system; messages; maxTokens}): Promise<string>}`
- `getLlm(): LlmProvider | null` (null when `LLM_PROVIDER=rules`).
- Load the `claude-api` skill before writing `anthropic.ts`, for current model ids and SDK usage.
  Without the SDK (user choice), use `fetch` to `/v1/messages`.
- `POST /api/stylist {sessionId?, message ≤ 500 chars}` → `{text, suggestions}`.
  - Rate limit: 20 per 10 minutes per IP.
  - The system prompt contains only the catalogue summary and FAQ, never customer data.
  - "Order status" intents answer with a link to `/account` (the stylist never reads orders).
  - The `rules` provider uses `stylistReply`.
- Bride match and try-on are **client-only**: `<input type=file>` → canvas → `dominantColours` /
  overlay. **There's no upload call** (checked by test).
- `design/describe` calls `parseDesignText` on the server (or the LLM, which returns the same JSON
  shape validated by Zod) and redirects to `/design?…` with the choices prefilled.
- Worker job: delete `ChatSession`s older than `chat.retentionDays`.

- [ ] **Step 1:** Write the failing tests:
  - The stylist (rules) answers "sangeet under 20000" with suggestions.
  - The 21st message in 10 minutes gets 429.
  - The prompt sent to a mocked provider contains no phone numbers (regex `\+?\d{10,}`).
  - The Anthropic and OpenAI-compatible adapters build the right request (`fetch` mocked).
  - The try-on/bride-match page modules don't reference `/api/upload` (static source check).
  - Chats older than 30 days are deleted.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

### Task 31: Content, trust, SEO, analytics

**Files:**
- Create: `src/app/(shop)/{about,faq,contact,real-grooms,blog,blog/[slug],policies/[slug]}/page.tsx`.
- Create: `src/actions/reviews.ts`, `src/actions/enquiries.ts`, `src/app/sitemap.ts`,
  `src/app/robots.ts`, `src/app/feeds/google.xml/route.ts`, `src/components/shop/Analytics.tsx`.
- Test: `tests/integration/content.test.ts`.

**Interfaces (Produces):**
- `submitReview(customerId, {orderId; styleId?; rating 1–5; title; body; photoFileIds ≤ 3})` — only
  for that customer's DELIVERED or COMPLETED order; one per order; PENDING until approved.
- `submitEnquiry` (rate limited) creates an `Enquiry`.
- Policy slugs: `privacy`, `terms`, `shipping`, `returns-alterations`, `cancellation-refund`,
  `grievance-officer`. Text comes from templates filled from `settings.shop`, with
  "[to be confirmed]" placeholders.
- The Google feed lists active styles (`id, title, description, link, image_link,
  price "<rupees> INR", availability "in_stock", brand, condition "new"`) in RSS 2.0 with the
  `g:` namespace.
- `Analytics` renders GA4, Meta Pixel and Clarity only when the env id is set **and** the
  `consent` cookie includes analytics.

- [ ] **Step 1:** Write the failing tests:
  - A review without a delivered order throws `NOT_ELIGIBLE`.
  - A second review for the same order throws `ALREADY_REVIEWED`.
  - The feed XML parses and has no inactive styles.
  - The sitemap includes style, blog and policy URLs.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - Contact page: Google Maps iframe `https://maps.google.com/maps?q=<encoded>&output=embed`.
  - Real grooms: only items with `consentConfirmed`.
  - JSON-LD: `ClothingStore`, `FAQPage`, `Article`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Log.

---

## Milestone J — Hardening and finish

### Task 32: Production guards and security headers

**Files:**
- Create: `src/lib/env.ts`, `src/lib/security/csp.ts`, `src/app/error.tsx`, `src/app/not-found.tsx`.
- Modify: `next.config.ts`, `src/instrumentation.ts` (calls `assertEnv()` at startup).
- Test: `tests/unit/env.test.ts`, `tests/unit/csp.test.ts`.

**Interfaces (Produces):**
- `assertEnv(env = process.env): Env`:
  - Zod-checks every §7 variable.
  - In production it throws when `PAYMENTS_PROVIDER === 'test'` or `SMS_PROVIDER === 'test'`, or
    when any secret is shorter than 32 characters.
- `buildCsp({dev: boolean; analytics: {ga?; meta?; clarity?}}): string`:
  - `default-src 'self'`.
  - `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com` (+ analytics hosts;
    + `'unsafe-eval'` only in dev).
  - `frame-src https://api.razorpay.com https://checkout.razorpay.com https://maps.google.com https://www.google.com`.
  - `img-src 'self' data: blob:`.
  - `connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com`.
  - `frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`.

- [ ] **Step 1:** Write the failing tests:
  - Production with test payments throws.
  - The dev CSP has `'unsafe-eval'`; production doesn't.
  - Analytics hosts appear only when their ids are given.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Wire up the error pages in the brand style.
- [ ] **Step 4:** Run the tests. Expected: PASS. Run `npm run build`, start it, and check the
  response headers with `curl -I http://localhost:3000`.
- [ ] **Step 5:** Log.

### Task 33: End-to-end journeys

**Files:**
- Create: `playwright.config.ts`, `e2e/customer-journey.spec.ts`, `e2e/admin-journey.spec.ts`.

- [ ] **Step 1:** Get the user's OK (already part of §13 approval), then run `npm run e2e:install`.
  Expected: Chromium lands in `.cache/ms-playwright`. Log the size.
- [ ] **Step 2:** Write `customer-journey`:
  1. Home → Collections → a sherwani style → "Customise".
  2. Change the embroidery and see the price change.
  3. Add to cart → checkout → phone `9876500001` → OTP from `/api/dev/last-otp` → pickup → event
     date in 60 days.
  4. Pay advance → test Success → the success page shows the order number → `/account/orders/<n>`
     shows "Order confirmed".
- [ ] **Step 3:** Write `admin-journey`:
  1. Owner login (seed password from the env var `E2E_OWNER_PASSWORD` that `setup` writes to
     `.env`).
  2. Open that order → confirm measurements → move FABRIC_READY → CUTTING.
  3. The messages outbox shows the STAGE_UPDATE.
  4. As the customer, the tracker shows "Cutting".
- [ ] **Step 4:** Run `npm run e2e`. Expected: 2 passed.
- [ ] **Step 5:** Log.

### Task 34: Docs and final check

**Files:**
- Create: `README.md`, `docs/architecture.md`.
- Modify: `docs/project-log.md`.

- [ ] **Step 1:** Write `README.md`:
  - What it is.
  - First run (`npm install` already done → `npm run setup` → `npm run dev`).
  - Demo logins, where OTPs show.
  - How to switch each service to real (env table).
  - Go-live checklist: replace placeholders, remove sample content, policies reviewed, GST checked
    by the CA, real keys, hosting (e.g. Vercel + Neon), backups, owner TOTP.
  - How to remove everything.
- [ ] **Step 2:** Write `docs/architecture.md` for a beginner: the request flow diagram (text), what
  each folder does, and where to start reading.
- [ ] **Step 3:** Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:int`,
  `npm run build` and `npm run e2e`. Expected: all pass. Paste the summary lines into the log.
- [ ] **Step 4:** Re-take the outside-folder snapshot and diff it with Task 1's. Expected: no new
  folders outside the project. Log it.
- [ ] **Step 4b:** Lighthouse scores (§6 targets) need the `lighthouse` package, which isn't in
  §13. Ask the user before installing it. If they say no, skip it and say so in the log and the
  final report.
- [ ] **Step 5:** Ask a fresh reviewer (most capable model) for a whole-project review against
  `docs/design.md`. Fix confirmed issues. Log what was found and fixed.
