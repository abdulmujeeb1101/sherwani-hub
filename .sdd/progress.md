# SDD ledger — plan: C:\Users\abdul.mohd\Desktop\sherwani-hub\docs\plan.md

- **Spec:** `docs/design.md` (v2, approved by the user 2026-11-28).
- **Execution:** subagent-driven (user's choice).
- **Workspace:** `.sdd/` inside the project.
- **Global constraints for every dispatch:** `.sdd/global-constraints.md`.

## Setup rulings

- **R0:** There's no git (user rule), so no worktree and no commits.
  - BASE/HEAD = filesystem snapshots (`.sdd/tools/snapshot.sh <label>`).
  - Review packages = `diff -ruN` from `.sdd/tools/review-package.sh <base> <out>`.
  - The implementer's "commit" step becomes a row in `docs/project-log.md`.
  - Why: git is forbidden. Cost if wrong: none.
- **Execution order** (from R10, R13): 1–11, 14, 12, 13, 15, 16, 19, 17, 18, 20–34.

## Pre-flight scan

### Task pairs that share a file or an interface (producer → consumer)

| Pair | Shared | Finding | Ruling |
|---|---|---|---|
| T1→T2 | `package.json` `postinstall: prisma generate` | At T1 there's no schema or `.env`, so `npm install` would fail | R1 |
| T1→T2,T15 | `scripts/setup.ts` | T1 can't run db/migrate/seed; setup must run before `.env` exists, but npm scripts use `--env-file=.env` | R2 |
| T1→T32 | `src/lib/security/csp.ts` `buildCsp()` | T1 imports it, T32 creates it | R3 |
| T1/T10/T11/T17→T33 | the Chromium browser | Visual checks in T10/T11/T17 need a browser that T33 installs; a Playwright MCP could download one outside the folder | R4 |
| T2→T14 | `scripts/worker.ts` | T2's `dev` spawns a worker that T14 creates | R5 |
| T2 | Prisma 7 CLI flags | `migrate reset --skip-seed` may not exist in Prisma 7 | R6 |
| T4→T6,T7 | `roundToRupee` | consistent | — |
| T4→T8,T24 | `istDate`/`addDays`/`diffDays` | consistent | — |
| T5→T6,T7,T8,T24 | `Settings` keys | consistent (`fabric`, `deadline`, `loyalty`, `payments`, `shipping`, `hours`) | — |
| T6→T7 | `ItemPrice`, `TaxedLine`, `taxLines` | consistent | — |
| T7 | `allocate` expected `[1700,3300,5000]` | only true if allocation is in whole rupees | R7 |
| T8→T17,T20 | `DeadlineResult`, `checkDeadline` | consistent | — |
| T8 | `toCm(42,'in') === 106.68` | float `42*2.54` may not be exact | R8 |
| T1→T11 | vitest include `*.test.ts` | T11's test is `garment.test.tsx`, which wouldn't run | R9 |
| T14→T12 | `enqueueMessage({immediate})`, outbox for the dev OTP route | T12 comes before T14 in numbering | R10 |
| T15→T33 | demo owner password | T15 says "never written to files"; T33 reads `E2E_OWNER_PASSWORD` from `.env` | R11 |
| T15→T28 | the `seed:` tag | T28 deletes demo customers/orders "tracked with a seed: note", but T15 doesn't say to write it | R12 |
| T19→T17 | `addItem` used by `addDesignToCart` | T17 comes before T19 in numbering | R13 |
| T18→T16,T17 | wishlist heart, profile picker | T18 modifies T16/T17 components | R13 |
| T20→T23 | `placeOrder` internals | the walk-in needs a cart-free entry point | R14 |
| T20↔T26,T27,T22 | gift-card redeem, referral, group %, `onPaymentApplied` | T20 tests need T27 functions; T20 needs a group hook | R15 |
| T21↔T22↔T27 | `completeOrderIfDone`, `earnPoints` | T22's test needs `earnPoints` (T27) and wiring into `markDelivered` (T21) | R16 |
| T12→T13,T24,T22 | sessions, OTP (TRACK purpose) | consistent | — |
| T13→T17,T25,T28,T21 | `saveUpload`, `/api/upload` | consistent | — |
| T14→T19,T24,T25,T29,T30 | `registerJob` | consistent | — |
| T16→T19,T31 | catalogue functions, feed | consistent | — |
| T11→T16,T17,T21 | `RenderSpec`, `GarmentSvg`, `specFromDesign` | consistent | — |
| T9→T30 | `parseDesignText`, `stylistReply`, `dominantColours` | consistent | — |
| T21→T22 | `moveStage` `version` lock; alteration column on the board | consistent | — |
| T12→T29 | TOTP (`otpauth`) | consistent | — |
| T3→all | model and enum names (LoyaltyLedger, advanceDue, Customer.notes) | consistent after the plan's self-review fixes | — |

### Per-task self-consistency

| Task | Check | Finding | Ruling |
|---|---|---|---|
| T1 | scripts vs files; smoke test | `postinstall` too early (R1); setup needs .mjs (R2); csp import (R3); `expect(1+1)` asserts nothing (rubric defect) | R1, R2, R3, R17 |
| T2 | dev runner vs worker; migrate flags | R5, R6 | R5, R6 |
| T3 | tests vs models | ok | — |
| T4 | tests vs rules (12-digit `91…` strip, FY at 18:30Z) | ok | — |
| T5 | defaults vs tests (`JEWELLERY.rule.rate === 300`) | ok | — |
| T6 | expected numbers recomputed by hand (927500, 2857500, 1066600, 2996600, 222542/40058, 100000/3000) | ok | — |
| T7 | allocate/coupon/rediscount | R7 | R7 |
| T8 | deadline numbers recomputed (backlog 2, ready 12-30, TIGHT/SAFE/NOT_POSSIBLE, INTL 01-04) | ok; `toCm` R8 | R8 |
| T9 | tests vs signatures | ok | — |
| T10 | visual check tooling | R4 | R4 |
| T11 | `.tsx` test vs include | R9 | R9 |
| T12 | dev OTP route needs outbox | R10 | R10 |
| T13 | EXIF fixture needs creating (sharp can write EXIF) | ok | — |
| T14 | tests vs interfaces | ok | — |
| T15 | passwords; seed tags | R11, R12 | R11, R12 |
| T16 | home links to pages built later (T26, T30) | temporary 404s until those tasks; final state complete | — |
| T17 | add-to-cart needs T19 | R13 | R13 |
| T18 | edits T16/T17 components | R13 | R13 |
| T19 | ok | — | — |
| T20 | gift card / referral / group / payment hooks; walk-in entry | R14, R15 | R14, R15 |
| T21 | `markDelivered` → completion | R16 | R16 |
| T22 | `earnPoints` | R16 | R16 |
| T23 | reuses `placeOrderFromItems` | R14 | R14 |
| T24 | "FOR UPDATE … advisory lock" wording mixed | use `pg_advisory_xact_lock(hashtext(slotKey))` then count inside the transaction | R18 |
| T25–T31 | tests vs interfaces | ok | — |
| T32 | completes T1's csp.ts | R3 | R3 |
| T33 | Chromium install moved to T1; password var | R4, R11 | R4, R11 |
| T34 | Lighthouse not installed | already in the plan (ask the user) | — |

### Rulings

Each ruling: what I decided — why — what it costs if wrong.

- **R1:** T1 leaves out `postinstall`. T2 adds `"postinstall": "prisma generate"` once the schema and
  `.env` exist.
  - Why: generate fails without a schema or `DATABASE_URL`.
  - If wrong: one manual `npx prisma generate`.
- **R2:** Scripts that run before `.env` exists, or don't import app code, are plain `.mjs` run with
  plain `node`: `scripts/setup.mjs`, `next.mjs`, `playwright.mjs`, `db.mjs`, `dev.mjs`,
  `screenshot.mjs`. App-importing scripts (`scripts/worker.ts`, `prisma/seed.ts`) use tsx. npm
  scripts use `node --env-file-if-exists=.env`.
  - `setup.mjs` grows over three tasks: T1 creates `.env` with secrets (`SESSION_SECRET`,
    `OTP_PEPPER`, `CRON_SECRET`, `DB_PASSWORD`, `DATABASE_URL`, `NEXT_TELEMETRY_DISABLED=1`,
    `TSX_DISABLE_CACHE=1`, `PLAYWRIGHT_BROWSERS_PATH=.cache/ms-playwright`); T2 adds db start +
    migrate deploy; T15 adds the seed and demo passwords.
  - Why: avoids the chicken-and-egg problem and a tsx cache outside the folder.
  - If wrong: file renames only.
- **R3:** T1 creates `src/lib/security/csp.ts` exporting `buildCsp({dev, analytics})` with T32's
  base policy and no analytics hosts. `next.config.ts` imports it by relative path. T32 adds the
  analytics hosts and tests.
  - If wrong: small edit.
- **R4:** T1 installs Chromium (`npm run e2e:install` → `.cache/ms-playwright`; the user approved
  it). T1 also adds `scripts/screenshot.mjs <url> <out.png> [width]`. Visual checks save to
  `.sdd/shots/`. No Playwright MCP. T33 Step 1 becomes "check Chromium is present".
  - Why: one-folder rule.
  - If wrong: none.
- **R5:** T2 creates a stub `scripts/worker.ts` (a 30-second loop with no jobs) so `npm run dev`
  works. T14 replaces it.
- **R6:** T2 checks `npx prisma migrate reset --help` (and `migrate dev`) for Prisma 7's actual flags
  and uses those.
- **R7:** `allocate` works in whole rupees: inputs and outputs are multiples of 100 paise; the
  discount is rounded to the rupee first; the result sums exactly. Coupon and percent amounts are
  floored to the rupee. `rediscount` keeps a percent discount's `max` cap (input
  `{kind, percent?, max?, amount}`).
  - Why: the plan's numbers imply rupee allocation, and every line is rupee-rounded.
  - If wrong: small change to one function.
- **R8:** `toCm`/`fromCm` round to 2 decimals.
- **R9:** The vitest unit project includes `tests/unit/**/*.test.{ts,tsx}`, with the automatic JSX
  runtime.
- **R10:** T14 runs before T12.
  - Why: `sendOtp` needs an immediate send, and the dev OTP route reads the outbox.
  - If wrong: none.
- **R11:** Setup writes the generated demo staff passwords to `.env` (`DEMO_OWNER_PASSWORD`,
  `DEMO_SALES_PASSWORD`, `DEMO_TAILOR_PASSWORD`) and prints them. The log names the variables, never
  the values. E2E reads `DEMO_OWNER_PASSWORD`.
  - Why: e2e needs it; `.env` already holds secrets and stays local.
  - If wrong: the user rotates them.
- **R12:** T15 marks demo customers and orders with `notes` starting `seed:`.
  `removeSampleContent` deletes those plus the `isSample` rows.
- **R13:** T19 runs before T17. T18 adds the measurement-profile picker to the studio's
  add-to-cart dialog, and the wishlist heart to `StyleCard` and the style page.
- **R14:** T20 exposes
  `placeOrderFromItems(customerId, items, input, opts: {source; tx?})`. `placeOrder` (the cart
  wrapper) and T23's walk-in both use it.
- **R15:** How T20 handles features that later tasks complete:
  - T20 creates `src/lib/data/gift-cards.ts` with `redeemGiftCard`/`giftCardBalance`; its test
    inserts a card row directly. T27 adds issuing.
  - T20 applies the first-order referral discount when `customer.referredById` is set. T27 adds
    `applyReferral`.
  - T20's `groupPercentForCart(items)` returns 0; T26 implements it.
  - `markPaymentPaid` calls `onPaymentApplied(payment)` by purpose. T27 handles GIFT_CARD and
    SWATCH_KIT; T22 handles ALTERATION.
- **R16:** T22 creates `src/lib/data/rewards.ts` with `earnPoints(orderId)` and
  `rewardReferrer(orderId)`, and wires `completeOrderIfDone` into T21's `markDelivered` and T20's
  `markPaymentPaid`. T27 adds `applyReferral` to the same file.
- **R17:** T1's smoke test asserts real output:
  `buildCsp({dev:false, analytics:{}})` contains `default-src 'self'` and no `'unsafe-eval'`. This
  replaces `expect(1+1)`.
  - Why: the rubric flags tests that assert nothing.
- **R18:** T24 locks each slot with `pg_advisory_xact_lock(hashtext(slotKey))` inside the
  transaction, then counts and inserts.

## Progress
- Task 1: dispatched implementer (opus), base snapshot task-1-base, brief .sdd/task-1-brief.md, report .sdd/task-1-report.md
- Task 1: implementer reported DONE_WITH_CONCERNS (the concerns are observations, not correctness), so the task went to review with reviewer sonnet and diff .sdd/review-task-1.diff.
  - Concerns:
    - Folders outside the project: %APPDATA%\Prisma (20 MB engine cache from Prisma's install), %LOCALAPPDATA%\vitest (one token file), %APPDATA%\nextjs-nodejs\Config (empty), plus entries in %TEMP%\node-compile-cache.
    - Playwright browsers take 744 MB; .cache\npm is 1.2 GB.
    - Deviations: vitest.config.mts; Tailwind source(".."); .sdd excluded from tsc/eslint.
    - npm audit: 3 high, all from the ReDoS in the Prisma CLI's `effect` dependency.
- Ruling R19: from Task 2 on, .env.example/.env and the .mjs wrappers set NODE_DISABLE_COMPILE_CACHE=1 and CHECKPOINT_DISABLE=1, so the Node compile cache and Prisma's update check stay out of the user's folders.
  - Why: the one-folder rule.
  - Cost if wrong: none.
  - The outside folders stay until the user OKs deleting them (asked the user; deleting needs their permission).
- Ruling R20: accept the npm audit ReDoS, which is in the Prisma CLI (a dev-time migration tool, never in the running site). Don't downgrade to Prisma 6.
  - Why: no runtime exposure, and Prisma 7 is the design's choice.
  - Cost if wrong: re-check at the final review.
- Task 1: complete (snapshots task-1-base..task-2-base, review clean). How I settled the reviewer's ⚠️ items:
  - Outside-folder diff = vitest + Prisma (plus nextjs-nodejs, reported later).
  - typecheck, unit tests (2/2) and lint all pass on my rerun.
  - The missing dev/db/worker scripts come in T2.
  - Minor notes carried forward: the CSP test is thin (T32 adds tests); wrapper SIGINT handling (watch for it in T2's dev runner).
- Task 2: dispatched implementer (opus), base snapshot task-2-base
- Ruling R21: Tasks 4–6 run as batch A and 7–9 as batch B. Each batch has one implementer and one reviewer, and every task keeps its own failing-test-first cycle.
  - Why: the user raised wall-clock time. These are pure, test-pinned functions, so a combined diff stays small enough to review.
  - Deviation: the skill reserves batching for one-line edits.
  - Cost if wrong: a bigger review surface might let a defect slip; the final whole-project review is the backstop.
- Executor change (user, 2026-11-28): "Core first, native". From Task 3 on, I execute inline (superpowers:executing-plans) with one final whole-project review on the most capable model. Round 1 scope is in docs/plan.md, "Round 1 (core) scope". Batches A/B (R21) are dropped; inline execution runs the tasks in order.
- Ruling R22: Task 2's helper (already running) finishes its task. I check its result myself (a test run plus a read of its report) instead of dispatching a task reviewer.
  - Why: native mode has no per-task reviewers.
  - Cost if wrong: Task 2 is covered only by its own tests and the final review.
- Task 2: complete (helper; my checks: typecheck, lint, unit 2/2, int 1/1; dev serves 200 on localhost only; nothing left on 3000/5434 after stop).
  - Ruling R23: the integration setup drops and re-creates sherwani_test, then runs `migrate deploy`.
    - Why: Prisma 7.10.1 refuses `migrate reset` when an AI agent runs it. Faking consent would bypass a safety guard. The code only accepts localhost:5434/sherwani_test.
    - Cost if wrong: none (same end state).
  - Ruling R24: prisma.config.ts uses process.env.DATABASE_URL instead of env().
    - Why: `npm install`'s postinstall generate must work before .env exists.
    - Cost if wrong: none.
  - Ruling R25: keep the AGENTS.md that `next dev` writes (it guides AI tools to version-matched Next docs) and stop deleting it.
    - Cost if wrong: one extra file.
  - Ruling R26: stopDb() runs pg_ctl itself and clears one internal field of embedded-postgres (version pinned exactly).
    - Why: a clean shutdown avoids ~5 s of crash recovery on every start.
    - Cost if wrong: re-check on any embedded-postgres upgrade.
  - Ruling R27: dev.mjs runs `next dev --hostname localhost`.
    - Why: Next listened on the whole network; this keeps the dev site on this laptop and avoids a firewall prompt.
    - Verified with netstat: [::1]:3000 only.
  - Outside the folder: %APPDATA%\prisma-nodejs (52 B), logged.
- Task 3: started inline (base snapshot task-3-base).
- Task 3: complete (snapshot task-3-base..task-4-base; tests: npm run test:int → 2 files, 4/4 passed; typecheck + lint clean). RED seen first (db.customer undefined).
  - Task 3 Ruling: the plan left status fields untyped, so I added enums: RefundStatus, EnquiryStatus, SwatchStatus, GiftCardTxnKind, BroadcastStatus, ChatRole, DeadlineStatus.
    - Cost if wrong: rename only.
  - Task 3 Ruling: added Review.authorName and Coupon.customerId; dropped AlterationJob.paymentId.
    - Why: authorName is needed because sample and anonymised reviews have no customer; customerId lets a coupon be tied to one customer (swatch kit, Task 27); Payment.alterationJobId already links payments to a job.
    - Cost if wrong: small migration.
- Task 4: complete (snapshot task-4-base..task-5-base; tests: npm test → 21/21; typecheck+lint clean). RED seen (modules missing).
- Task 5: complete (snapshot task-5-base..task-6-base; tests: npm test → 25/25, npm run test:int → 6/6; typecheck+lint clean). RED seen (modules missing). Task 5 Ruling: added a 'closing after opening' check and shop fields (addressLines, city, whatsapp, email) the pages need; src/lib/domain/types.ts was created early (Task 6 extends it) — cost if wrong: none.
- Task 6: complete (snapshot task-6-base..task-7-base; tests: npm test → 49/49; typecheck+lint clean). RED seen (modules missing). Task 6 Ruling: a shop that isn't GST-registered gets rate 0 on every line (the plan didn't say what happens then) — cost if wrong: one branch in taxLines.
- Task 7: complete (snapshot task-7-base..task-8-base; tests: npm test → 79/79; typecheck+lint clean). RED seen (modules missing). Rulings R7 applied (rupee allocation, coupon floor, max cap kept on rediscount); computeOrderTotals takes an optional advancePercent override (needed for gift cards and swatch kits) — cost if wrong: none.
- Task 8: complete (snapshot task-8-base..task-9-base; tests: npm test → 115/115; typecheck+lint clean). RED seen (modules missing). Task 8 Ruling: weight_kg and foot_size sit beside the cm lengths (never converted); a delivered item can't step back (alterations after delivery are separate jobs, Task 22); the epsilon in rush/backlog ceilings avoids float noise — cost if wrong: small.
- Task 9 (round-1 part, fuzzy only): complete (snapshot task-9-base..task-10-base; tests: npm test → 123/123; typecheck+lint clean). RED seen. Task 9 Ruling: I replaced my own 'milk/silk' test, which contradicted the plan's 'distance 1 from 4 letters', with a 3-letter case; I follow the plan — cost if wrong: none.
- User rule (2026-11-28 19:30): keep building; from 21:30 start no new task, write docs/handoff.md, stop the DB, and end before 22:00. Backup reminder set for 21:27 (session-only). Check the clock at every task boundary.
- 22:05 stop (user cut-off; wrap-up started 3 min late because the reminder can't interrupt mid-turn). Task 10 half-done, unverified — see docs/handoff.md. DB stopped cleanly. Resume at Task 10 step 'admin components + /dev/ui', then verification.
- Task 10: complete (snapshot task-10-base..task-11-base; tests: npm test → 130/130; typecheck+lint+build clean; screenshots .sdd/shots/home-390/1280, ui-390/1280 checked).
  - Task 10 Ruling: formatPrice is a pure function in src/lib/money.ts (the Price server component uses it).
    - Why: so it can be unit tested without the Next request APIs.
  - Task 10 Ruling: I fixed two of my own imprecise tests: the Stepper test now checks the spoken text, not the raw HTML; the "valid" test now matches the attribute, not a class name. The code was right both times.
  - Task 10 Ruling: the shop layout and Price await cookies() before getSettings().
    - Why: otherwise a build-time pre-render fires a database query against a stopped database (it logged a PrismaClientKnownRequestError).
  - Task 10 Ruling: the cookie banner stores only a cookie for now; logged-in customers' ConsentRecord comes with account work (T18). Admin sidebar roles are inline until T12's can().
    - Cost if wrong: small.
- Task 11: complete (snapshot task-11-base..task-12-base; tests: npm test → 146/146; typecheck+lint clean; gallery screenshot .sdd/shots/outfits-1280.png checked).
  - Task 11 Ruling: layers are marked with data-layer attributes, not the plan's id="layer-…".
    - Why: pages show many outfits, and repeated ids are invalid HTML.
    - Pattern/clip ids are a hash of spec+title, so they're unique per outfit and identical on server and browser.
    - Cost if wrong: none.
  - Task 11 Ruling: TEXTURES were added to src/lib/domain/types.ts. Render keys used by the renderer (the seed must use these):
    - collar BAND/HIGH_BAND/ROUND/SHAWL/NOTCH/PEAK; length KNEE/BELOW_KNEE/CALF/ANKLE/SHORT/HIP; closure CONCEALED/VISIBLE.
    - buttons GOLD/BRASS/PEARL/KUNDAN/SELF.
    - embroidery_level NONE..ALL_OVER; embroidery_colour GOLD/SILVER/TONE_ON_TONE/MULTI; embroidery_placement COLLAR/CUFFS/PLACKET/CHEST/BORDER.
    - bottom CHURIDAR/PAJAMA/DHOTI/PATIALA/TROUSER/BREECHES; addons SAFA/STOLE/MOJARI/MALA/BROOCH/KALGI/POCKET_SQUARE.
- Task 14: complete (snapshot task-14-base = task-12-base..current; tests: npm run test:int → 5 files, 18/18; npm test → 146/146; typecheck+lint clean). RED seen for the messaging tests and for the cron route.
  - Task 14 Ruling: the outbox claims rows with an atomic UPDATE … WHERE id IN (SELECT … FOR UPDATE SKIP LOCKED) and a 10-minute lease (sendAfter pushed ahead), instead of a SENDING status.
    - Why: no extra enum, and a crashed worker's rows come back by themselves.
    - Cost if wrong: small.
  - Task 14 Ruling: senders are passed in (defaultSenders() reads .env), so tests use fakes without test-only hooks in production code. MSG91 fills the registered DLT template's var1..n from the WhatsApp params (OTP: the code), else the body.
  - Task 14 note (TDD): the cron route was written before its test. I removed it, wrote tests/integration/cron.test.ts, saw it fail (module missing), then restored the same code instead of rewriting it fresh. Disclosed here.
  - Skipped: an optional live run of `npm run worker`. The cron test already runs a real worker tick against the database.
- Next: Task 12 (sessions, OTP login, staff login, permissions), then 13, 15, 16, 19, 17, 18, 20–25, 28, 29, 31–34.
- Task 12: started inline 2026-12-05 (base snapshot task-12-base refreshed).
- Task 12: complete (snapshot task-12-base..task-13-base; tests: npm test → 158/158, npm run test:int → 44/44; typecheck+lint+build clean; browser smoke: unauthenticated /account/orders → /login?next=…, dev code shown, wrong code message, right code → back to /account/orders with an httpOnly Lax sh_session; unauthenticated /admin/orders → /admin/login?next=…; wrong staff password → message).
  - Task 12 Ruling: verifyStaffLogin returns {ok:true, staff} | {ok:false, reason: INVALID|TOTP_REQUIRED|RATE_LIMITED}, not StaffUser|null.
    - Why: the form must know when to ask for the 2-step code and when to say "wait".
    - Cost if wrong: none.
  - Task 12 Ruling: the per-phone OTP limit counts OtpCode rows from the last 10 minutes (a sliding window). The IP limit uses hit() with a fixed 1-hour window.
    - Why: exact, with no flaky window edges in the tests.
  - Task 12 Ruling: the try is counted atomically before comparing codes, so parallel guesses can't get extra tries; sending a new code invalidates older ones. createSessionRecord/findSession (database) are split from createSession/getCustomer (cookies) for testing. requireStaff with the wrong role redirects tailors to /admin/production and others to /admin (no loop). OTPs go by SMS (design §9).
  - Task 12 Ruling: in development with the SMS stand-in, the code is shown on the login screen (returned by the action) and at /api/dev/last-otp (for e2e). Both are off in production or with a real SMS provider.
  - Note: the smoke run created one dev-database customer (+919876500001). Dev data only.
- Task 13: complete (snapshot task-13-base..task-15-base; tests: npm run test:int → 54/54, npm test → 158/158; typecheck+lint clean).
  - Task 13 Ruling: canReadFile takes {customerId?, staffRole?}. Any staff role may open private files (tailors need reference photos).
    - Stage photos uploaded by staff must set File.customerId = the order's customer (T21), so the customer can see them on the tracker.
  - Task 13 Ruling: route handlers read sessions from the request's cookies (viewerFromRequest) instead of next/headers.
    - Why: they can be tested directly.
  - Task 13 Ruling: unauthorised private files return 404, not 403, so file ids can't be probed. A content-length over 10 MB is refused with 413 before the body is read. STORAGE_DIR redirects storage in tests.
- Task 15: complete (snapshot task-15-base..task-16-base; tests: npm run test:int → 59/59, npm test → 158/158; typecheck+lint clean; `npm run setup` seeded the dev DB, and the DEMO_*_PASSWORD keys are in .env).
  - Task 15 Ruling: demo customers use NANP fictional numbers +1 202 555 0101–0104 instead of Indian-looking numbers.
    - Why: if real SMS/WhatsApp is ever switched on while demo data still exists, no real person is messaged.
    - Cost if wrong: none.
  - Task 15 Ruling: demo orders are numbered SH-DEMO-0001..0006, so they never clash with the real numbering (T20).
    - Notes start with "seed:" (R12). Demo appointments are re-created on every run (they're always in the coming days); every other row is matched by slug/code/email/number.
  - Task 15 Ruling: monogram is an option group with a single value YES (+₹300). The studio sets it when initials are entered.
  - The embroidery type, colour and placement groups only apply when embroidery_level ≠ NONE. T17's quoteDesign must drop them when the level is NONE (otherwise ZARDOSI would add ₹1,500 to a plain outfit).
  - Bug the seed test caught: the demo stage path looped TRIAL_READY ⇄ ALTERATIONS. Fixed: take the target stage when offered, otherwise the main-line choice (FINISHING).
- Task 16: complete (snapshot task-16-base..task-19-base; tests: npm test → 159/159, npm run test:int → 75/75; typecheck+lint+build clean, 0 PrismaClient/Error lines in the build log; home, collections, style, fabrics and search pages screenshotted at 390 and 1280 px, no sideways scroll).
  - Task 16 Ruling: search ranks in memory with fuzzyScore over active styles, fabrics and published posts, not Postgres full-text search.
    - Why: the catalogue is small (21 styles, 32 fabrics), and the typo rules are already tested in fuzzy.ts.
    - Cost if wrong: slow search past a few thousand items; move to pg_trgm then.
  - Task 16 Ruling: selectedValues (src/lib/data/catalog.ts) drops embroidery type/colour/placement when the level is NONE or missing. T17's quoteDesign must reuse it, not re-implement it.
  - Task 16 Ruling: the style page shows one line per option group in studio order (multi-choices joined) and hides fit.
  - Task 16: added latestReviews(limit) for the home page, and APP_URL in .env.example (absolute links in the search-engine data and WhatsApp share text).
  - Task 16: the Prisma seed command is now `node --import tsx prisma/seed.ts` (the tsx command is only on the PATH inside npm run). The header and home page say "Ready in 2–4 weeks".
  - Task 16: JsonLd escapes `<` so a style name can't close the script tag. Mutation-checked: the test failed with the escaping removed, then passed with it restored.
  - Note: the t16-*.log scratch logs were deleted by mistake during bookkeeping. The results above were read from the final run before that.
- Task 19: started inline 2026-12-05 12:20 (base snapshot task-19-base). Round-1 scope: no abandoned-cart job.
- Task 19: complete (snapshot task-19-base..task-17-base; tests: npm run test:int → 99/99 (24 new: studio 10, cart 14), npm test → 159/159; typecheck+lint+build clean, 0 PrismaClient/Error lines; RED seen first: both new files failed on the missing modules; browser smoke: /cart at 390 and 1280 px with no sideways scroll, sign-in with an anonymous cart → both items in the customer's cart and the sh_cart cookie gone, Remove ×2 → empty state).
  - Task 19 Ruling: T19 builds T17's quoteDesign (check + price only) in src/lib/data/studio.ts, with T17's pricing tests (NOTCH collar, equals priceItem, missing length) in tests/integration/studio.test.ts.
    - Why: priceCart must price designs, and R13 put T19 before T17.
    - T17 still adds the deadline (eventDate/courier → DeadlineResult, with activeLoad), loadStudioCatalog, the actions and the UI.
    - Cost if wrong: none.
  - Task 19 Ruling: quoteDesign takes `unknown` and parses it with DesignConfigSchema (cart rows hold raw JSON). On success it also returns the checked design, title (the style's name), styleId and spec (the drawing). T20 uses these for OrderItem.
  - Task 19 Ruling: every design needs an active style of the same garment type (errors.style).
    - Why: the stitching price lives on the style, and design §5.1 says a style is what the customer starts from.
    - T17's /design without ?style= must ask for a style first.
    - Cost if wrong: add a per-garment base stitching price to settings.
  - Task 19 Ruling: add-ons come only from design.addOns and the monogram only from design.monogram (charged as the monogram group's YES value). `options.addons` and `options.monogram` are refused. Embroidery type/colour/placement are ignored, not refused, when the level is NONE (same as selectedValues).
  - Task 19 Ruling (round-1 scope): gift-card, swatch-kit and wedding-group items are refused with NOT_OFFERED.
    - The plan's "7 swatches rejected" test became "gift cards and swatch kits are not offered"; the max-6 check comes with T27.
    - The abandoned-cart job and its test wait for round 2. reminderSentAt is reset on every add, remove and merge, ready for it.
  - Task 19 Ruling: addItem returns {ok:true, itemId} | {ok:false, code, errors?} instead of throwing, so actions can show messages. Codes: NO_CART, CART_FULL, NOT_OFFERED, INVALID_DESIGN, PROFILE_NOT_FOUND, QUOTE_NOT_AVAILABLE.
  - Task 19 Ruling: a cart holds at most 20 items (CART_FULL).
    - Why: bounds what anonymous visitors can write; a wedding family rarely needs more.
    - Cost if wrong: make it a setting.
  - Task 19 Ruling: priceCart(ref, {rush?}) returns per item {id, kind, title, personName, measurementProfileId, quoteId, design, garmentType, styleId, spec, price|null, problem|null}, plus {subtotal, ok}.
    - An item that can't be priced any more (fabric switched off, choice removed, quote expired) gets a problem message, is left out of the subtotal and blocks checkout (ok=false).
    - rush adds the rush fee to designs only; T20 passes the checkout choice.
  - Task 19 Ruling: quotes: only ACCEPTED, priced, unexpired quotes (validUntil null or in the future) of the cart's own customer. Anonymous carts can't hold one. The same quote is added once (adding again returns the same item). Priced at the quoted price as one APPAREL outfit line, with no rush fee.
    - For T20/T25: OrderItem has no quoteId, so nothing yet stops an accepted quote being ordered twice. T20 must record the quote on the order (or T25 a status) and refuse a second order.
  - Task 19 Ruling: the chest (values.chest, cm) of the item's measurement profile drives the fabric size factor. Another customer's profile is refused (PROFILE_NOT_FOUND); a deleted profile shows as none.
  - Task 19: the sh_cart cookie is 16 random bytes (base64url, 22 characters; anything else is ignored), httpOnly, Lax, 30 days, created only when adding (cartRefForAdding in src/lib/cart-session.ts, for server actions). verifyLoginOtp calls mergeCartAtLogin after creating the session; a merge failure is logged and doesn't block sign-in (the cookie stays, so the next sign-in retries).
  - Task 19: EMBROIDERY_DETAILS is now exported from catalog.ts and shared with studio.ts. New test helper tests/integration/helpers.ts (newCustomer, styleDesign).
  - Note: the smoke run put one anonymous cart (2 items) in the dev database. It merged into demo customer +12025550101's cart, and both items were removed (an empty cart row remains). Dev data only.
- Task 17: started inline 2026-12-05 (base snapshot task-17-base). quoteDesign already exists (T19 ruling); T17 adds the deadline, loadStudioCatalog, activeLoad, saveDesign, addDesignToCart and the studio UI.
- Task 17: complete (snapshot task-17-base..task-18-base; tests: npm run test:int → 108/108 (9 new in studio.test.ts), npm test → 162/162 (3 new in tests/unit/design.test.ts); typecheck+lint (0 warnings)+build clean, 0 PrismaClient/Error lines; RED seen first: studio.test.ts failed on the missing load module, design.test.ts on the missing domain module; browser smoke: /design chooser at 390/1280, studio at 390/1280 with no sideways scroll, ₹41,900 → embroidery None ₹30,900 → high band collar ₹31,400, tomorrow → "We can't promise this date" + rush offered, Save → share link and ?saved= in the URL, shared page in a fresh browser, Add to cart "For Father" → in /cart).
  - Task 17 Ruling: /design without ?style= (or with an unknown one) shows "Choose a style to start from": all styles by garment type, linking to /design?style=. Follows the T19 ruling that every design needs a style. StyleCard/StyleGrid take linkTo="design".
  - Task 17 Ruling: saved designs. Anyone may save; a signed-out save gets a share link but no owner.
    - With ?saved=token, only the owner's save updates in place; everyone else (and signed-out visitors) saves a new copy. This is the plan's "a shared design page can't change the saved design" test.
    - Share tokens are 12 random bytes (16 base64url characters). Saves are limited to 30 an hour per customer or IP.
  - Task 17 Ruling: reference photos must be the customer's own private uploads, checked when saving and when adding to the cart (checkReferenceFiles). A signed-out visitor who wants photos is asked to sign in; the design is saved first so it survives (/login?next=/design?saved=token).
  - Task 17 Ruling: the live-price action (quoteStudioDesign) returns only {price, deadline} and has no rate limit (read-only, debounced 250 ms). Add to cart is limited to 60 an hour per visitor.
  - Task 17 Ruling: the studio's event date, delivery choice and rush only feed its deadline check; the cart doesn't keep them. Checkout asks again (T20).
  - Task 17 Ruling: EMBROIDERY_DETAILS, embroideryLevelOf and designSummary live in src/lib/domain/design.ts (safe in the browser). designSummary lists a design's choices in words (shared page now; order pages can reuse it). clientIp() moved to src/lib/client-ip.ts (auth and studio actions).
  - Task 17: the add-to-cart dialog asks only who the outfit is for; T18 adds the measurement-profile picker (R13). activeLoad() is in src/lib/data/load.ts.
  - Task 17 minor (deferred): the deadline check ignores Style.makingDaysOverride. No seed style uses it; decide when T28 lets staff set it.
  - Task 17 minor (deferred): on phones the price box sits below the step, so after picking a fabric the customer scrolls down to see the new price. A sticky price bar would help.
  - Note: the smoke run put one anonymous saved design and one anonymous cart (1 item) in the dev database. Dev data only.
- Task 18: started inline 2026-12-05 13:25 (base snapshot task-18-base). Round-1 scope: account pages except Rewards.
- Task 18: complete (snapshot task-18-base..task-20-base; tests: npm run test:int → 122/122 (14 new in account.test.ts), npm test → 162/162; typecheck+lint (0 warnings)+build clean with 0 warnings; RED seen first: account.test.ts failed on the missing module, then on the missing export route; browser smoke as demo customer +12025550102: signed-out /account → /login?next=%2Faccount, standard size L saved, chest 300 cm refused, address saved with phone +919876543210, heart → wishlist, studio picker prefilled "Me", consent toggle, export 200, delete refused (SH-DEMO-0002 IN_PRODUCTION), no sideways scroll at 390 on 4 pages; fresh fictional +12025550188 deleted → /?account=deleted notice, signed out).
  - Task 18 Ruling: saveMeasurementProfile returns {ok, profile} | {ok:false, errors}, like addItem.
    - Values arrive in the customer's unit and are stored in cm. Range errors are given in inches when the customer uses inches. Customers can't set SHOP_MEASURED. Max 20 profiles.
    - New numbers (more than 0.05 cm apart, allowing for inch rounding) or new build notes on a shop-measured profile clear the shop's check; a new name or unit keeps it.
  - Task 18 Ruling: deleteMyAccount returns {ok} | {ok:false, reason:'ACTIVE_ORDERS'}. It refuses while an order is CONFIRMED…DISPATCHED; unpaid PENDING_PAYMENT orders don't block.
    - Beyond the plan's list it also deletes the wishlist, cart, quotes and the customer's own uploads (rows and stored files; staff uploads such as stage photos stay), cancels upcoming booked appointments, blanks appointment names/phones/notes, clears staff notes and turns marketing off. Consent records stay as proof.
    - Why: design §5.9 says personal data is anonymised (DPDP).
    - Cost if wrong: a customer who wants to delete mid-order has to call the shop.
  - Task 18 Ruling: pointsBalance waits for round 2 (Rewards, T27). creditBalance is built (T20's store credit).
  - Task 18 Ruling: addresses. India uses the GST state-code list in src/lib/places.ts (36 states/UTs, 6-digit PIN). Abroad uses a 22-country list, free-text state and stateCode '96' (the GST place-of-supply code for a foreign country). Phones are normalised; the first address is the default; max 10.
  - Task 18 Ruling: "Download my data" is GET /api/account/export (JSON attachment, no-store), signed-in customers only (401 otherwise).
  - Task 18 Ruling: StyleGrid is now an async server component that reads the signed-in customer's wishlist (wishlistStyleIds, React-cached per request) and fills the hearts. WishlistButton sends signed-out visitors to /login?next=<page>.
  - Task 18 Ruling: /account itself is the orders list (no separate /account/orders list). Order links go to /account/orders/<number>, which T22 builds. Deleting the account lands on /?account=deleted with a notice. ORDER_STATUS_LABELS added to stages.ts.
  - Task 18: the studio's add-to-cart dialog has the measurement-profile picker (R13); picking one fills "who is it for" when empty.
  - Task 18 fix (test): seed.test.ts assumed it was the first file to seed the empty test database. Vitest orders files by past run time, so the new account tests (which seed) ran first and no staff account was new. The test now moves the tailor's email aside and expects exactly that account to be created. The seed code was right.
  - Task 18 fix (T13 follow-up): since T13 the production build warned "Dynamic filesystem access causes tracing of the whole project" (storagePath in src/lib/files.ts); my build checks only looked for errors. Added the /*turbopackIgnore: true*/ comment the warning suggests; the build now has 0 warnings. From now on the build check also counts warnings.
  - Task 18 minor (deferred): the measurements form shows 22 inputs at once, which is long on phones; collapsible groups would help.
  - Note: the smoke runs changed dev data only. Demo customer +12025550102 now has a measurement profile (Standard size L), an address, a wishlist item, a cart item and email offers on. A made-up customer +12025550188 was created and deleted (its anonymised row remains).
- Task 20: started inline 2026-12-05 15:35 (base snapshot task-20-base). Round-1 scope: coupons and store credit; gift cards, points and referral → round 2; the group hook returns 0.
- Task 20: complete (snapshot task-20-base..task-21-base; tests: npm run test:int → 145/145 (23 new: checkout 12, payments 10, account 1), npm test → 166/166 (4 new: settings prefix, isCalendarDate, proxy utm ×2); typecheck+lint (0 warnings)+build clean with 0 warnings; RED seen first for every new test; browser smoke as demo customer +12025550102: signed-out /checkout → /login?next=/checkout, summary pickup ₹5,775 / advance ₹2,888, courier ₹6,025 / ₹3,013, bad coupon → message + Pay disabled, 60-day event → "Ready in good time", Pay → test page → Fails → "didn't go through" → Try again (new payment) → Succeeds → "Thank you! Your order is confirmed" SH-2026-00001 → receipt SHR/2026-27/0001, cart empty, account shows ₹3,012 to pay, stranger gets 404 on the receipt, receipt at 390 px no sideways scroll).
  - Task 20 Ruling: placeOrder and previewOrder return result unions (EMPTY_CART, ITEM_PROBLEM, CART_CHANGED, ADDRESS_REQUIRED, ADDRESS_NOT_FOUND, ADDRESS_COUNTRY, BAD_EVENT_DATE, DEADLINE_NOT_POSSIBLE, COUPON_NOT_FOUND, COUPON_<refusal>). markPaymentPaid throws PaymentError (NOT_FOUND, AMOUNT_MISMATCH, NOT_PAYABLE), as the plan says.
  - Task 20 Ruling (R14): placeOrderFromItems isn't a separate export yet. prepare() and createOrder() in src/lib/data/checkout.ts already take priced items, so T23 (walk-in) extracts it when it needs it.
    - Cost if wrong: a small refactor in T23.
  - Task 20 Ruling (R15, round 1): no gift-card file, no referral, no group discount (comments mark where T26/T27 plug in). applyPayment handles order payments; other purposes return early for T22/T27.
  - Task 20 Ruling: order numbers are `${invoicePrefix}-${India year}-${5 digits}` (SH-2026-00001), taken under a transaction-scoped advisory lock.
  - Task 20 Ruling: receipts are their own series "SHR/2026-27/0001", apart from tax invoices "SH/2026-27/0001" (Invoice.number is unique, so one series can't serve both). GST numbers may be at most 16 characters, so invoicePrefix is now 1–2 capital letters (was 1–6 of anything).
    - Cost if wrong: renumbering receipts before the first real sale.
  - Task 20 Ruling: store credit pays first: a PAID STORE_CREDIT payment plus a REDEEM ledger row, with its own receipt, covering at most the advance. The provider is asked only for the rest; when credit covers the advance, the order is confirmed at once. One checkout at a time per customer (the customer row is locked).
  - Task 20 Ruling: coupons are matched in capitals; the coupon row is locked FOR UPDATE inside the order transaction. "First order" means no earlier order that isn't cancelled or unpaid. A coupon tied to another customer answers COUPON_NOT_FOUND.
    - The redemption is saved when the order is placed, before payment. T21's cancel must free it for unpaid orders.
  - Task 20 Ruling: measurement status at order time: SHOP_MEASURED → CONFIRMED, STANDARD_SIZE → STANDARD_SIZE, ESTIMATE → ESTIMATE, ENTERED or none → PENDING. (The plan said PENDING unless shop-measured; design §5.3 has the in-between statuses.)
  - Task 20 Ruling: each item's dueDate is its own ready date (today + backlog + making days + trial buffer). The order's deadlineStatus is set only when there is an event date.
  - Task 20 Ruling: the quote id is kept in OrderItem.priceBreakdown.quoteId (no schema change). A quote in an order that isn't cancelled can't be added to a cart or ordered again (the cart shows a problem; placeOrder checks again inside the transaction). An order of only quotes gets source QUOTE.
  - Task 20 Ruling: the Razorpay webhook applies payment.captured and order.paid (found by providerOrderId) and payment_link.paid (found by reference_id = our payment id).
    - payment.failed is ignored on purpose: Razorpay lets the customer retry within the same order, and marking ours failed would refuse that later success.
    - A PaymentError answers 200 and is logged, so Razorpay stops retrying. A second, different payment for a paid row is logged with "refund it".
  - Task 20 Ruling: ORDER_CONFIRMED is stored inside the payment transaction. enqueueMessage gained a `tx` option; such messages are always sent by the worker after the commit, never "immediate".
  - Task 20 Ruling: the documents page lives at /documents/[id], outside the shop layout so it prints cleanly (the plan had (shop)/documents). Owner and sales can open any document; tailors can't (design: tailors never see payments).
  - Task 20 Ruling: the proxy now runs on every page (not _next, api, media or files with an extension) to save utm_source/medium/campaign in the sh_utm cookie (7 days, httpOnly, values cut to 100 characters). The account/admin redirects are unchanged.
  - Task 20: isCalendarDate now lives in src/lib/dates.ts (studio and checkout share it; it never throws). updateMyContact and getMyOrderSummary were added to account.ts; customerPayment and ensureProviderOrder to payments.ts.
  - Task 20 note: the Razorpay path is covered by signature tests and a signed-webhook test, but has never talked to Razorpay itself (no keys). It needs one run with Razorpay test keys before going live.
  - Task 20 minor (deferred): unpaid orders (PENDING_PAYMENT) keep their coupon use and pile up. A cleanup job (cancel after some days, free the coupon) belongs with T21/T29.
  - Note: the smoke run created order SH-2026-00001 for demo customer +12025550102 (Kabir), paid by test payment. Dev data only.
- Task 21: started inline 2026-12-05 16:40 (base snapshot task-21-base).
- Task 21: resumed 2026-12-18 on the Linux server (git now replaces snapshots). The services, actions and 14 database tests were already done; this session built the pages.
- Task 21: complete (commit after the baseline; tests: npm run test:int → 159/159 (14 in production.test.ts), npm test → 166/166; typecheck+lint (0 warnings) clean; RED was seen first on 2026-12-05 (.sdd/t21-red.log: missing module); page check over HTTP with demo staff sessions: owner/sales/tailor get 200 on their pages, a tailor is sent from /admin/orders to /admin/production, a job card for an item of another order is 404, an unknown item is 404, and the tailor's board, item page and job card contain no phone, email or ₹ amount. No browser screenshots: Chromium isn't installed on this server yet).
  - Task 21 Ruling: ActionForm takes plain children plus a SubmitButton (useFormStatus) instead of a render function, because server pages can't pass functions to a client component.
  - Task 21 Ruling: handing over (→ DELIVERED) is done only from the order page's "Mark as delivered" (markDelivered issues the tax invoice); the stage buttons on the order and workshop pages never offer DELIVERED.
  - Task 21 Ruling: /admin redirects to /admin/orders (tailors: /admin/production) until Task 29 builds the dashboard. Staff sign-in lands on /admin, which was a 404 before.
  - Task 21 Ruling: shipping/shiprocket.ts is not written: manual mode (courier + tracking number, links for 4 known couriers) is enough to run, and Shiprocket needs the shop's account. Add it when the shop has one.
  - Task 21 Ruling: measurements show in cm and inches on the workshop page and job card (stored in cm; Indian tailors often work in inches).
  - Task 21 minor (deferred): stage buttons only move forward. Owner/sales "step back with a reason" exists in canTransition/moveStage but has no button yet.
  - Task 21 minor (deferred): the order page has no way to confirm measurements, so items with unconfirmed measurements can't move to Cutting from the UI. Belongs with T22/T23 (measurement visit/trial).
- Task 22: started 2026-12-19 (git base: commit after "Rules: no time limit").
- Task 22: complete (tests: npm run test:int → 173/173 (14 new in changes.test.ts), npm test → 171/171 (5 new in order-change.test.ts); typecheck+lint (0 warnings) clean; RED seen first (.sdd/t22-red.log: missing modules); page check over HTTP: customer order page 200 for its owner and 404 for another customer, edit page 200 before cutting and 307 back to the order once cutting started, delivered order offers "Request alteration", /track 200, staff edit page 200 for owner (measurements, extras, price) and the studio in edit mode, tailor sent to /admin/production, board shows alterations).
  - Task 22 Ruling (R16, round 1): completeOrderIfDone lives in src/lib/data/completion.ts (no imports but db, so payments can call it) and runs after applyPayment and markDelivered. Points and the referral reward wait for T27; they must be idempotent there (LoyaltyLedger is unique per order+reason) because deriveOrderStatus can also set COMPLETED. The plan's "adds points once" test became "completes once, completedAt unchanged".
  - Task 22 Ruling: changes need the advance paid (AWAITING_PAYMENT before that) and are refused on cancelled orders and delivered items. The version check comes before the stage check, so a stale screen gets STALE.
  - Task 22 Ruling: a new design is priced from today's catalogue (like the studio). A measurement-only change keeps the price except for the fabric size factor (the difference between pricing the same design at the old and new chest).
  - Task 22 Ruling: OrderItem.priceBreakdown stays the base ItemPrice, plus optional `extras` and `adjustments`. Extras are their own ADDON lines taxed like the outfit; adjustments change the outfit line (never below 0). Sales may only take off, up to salesMaxDiscountPercent of the outfit's current price; the owner may add or take off. Reasons are required and shown to staff only.
  - Task 22 Ruling: a drop below what was paid becomes store credit (PRICE_DROP) and leaves the order: amountPaid goes down by it and creditIssued up. cancelOrder now gives back only what the order still holds, store credit first, so credited money is never refunded twice. advanceDue never rises after a change (min of old and new), so a change can't send a confirmed order back to "waiting for payment". Open BALANCE links are closed on a change (they'd take the old amount).
  - Task 22 Ruling: a customer using a shop-measured profile for an ordered outfit sets it as ENTERED (customers can't confirm measurements); staff confirm on the item edit page.
  - Task 22 Ruling: alteration payments have the order's id (so the /pay page and receipts work) with purpose ALTERATION; applyPayment issues the receipt and doesn't touch the order's totals. A paid job can't be handed back (DONE) until paid. A customer can have one open job per outfit. Tailors move jobs to "being altered"/"ready" only and don't see paid status.
  - Task 22 Ruling: guest tracking answers the same whether or not the order number and phone match (no probing); a code only goes to the order's own phone. Neither the guest nor the account timeline shows staff notes, money or contact details (only customer-visible stage events and their photos).
  - Task 22 Ruling: ActionState/OrderFormState messages moved to src/lib/order-messages.ts (STAFF_MESSAGES, CUSTOMER_MESSAGES).
  - Task 22 minor (deferred): the owner's "refund instead of store credit" for a price drop isn't built; it is always credit.
  - Task 22 minor (deferred): the studio's edit mode shows the price difference without the customer's size factor; the saved result message gives the exact change.
- Task 23: complete (tests: npm run test:int → 177/177 (4 new in walk-in.test.ts), npm test → 171/171; typecheck+lint (0 warnings) clean; RED seen first (.sdd/t23-red.log: missing module); page check: /admin/orders/new 200 for the owner, a tailor is sent to /admin/production, the orders list has a "Walk-in order" button).
  - Task 23 Ruling (R14 done): checkout.ts now exports placeOrderFromItems(customerId, items, input, {fromCart?, source?, paidNow?}) and previewItems; placeOrder is the cart wrapper (fromCart checks the cart is unchanged and empties it). Items may carry their own measurements (DirectItem), used instead of a profile.
  - Task 23 Ruling: the counter payment is recorded inside the order's transaction (a PAID payment with recordedById, then applyPayment), rather than a separate markPaymentPaid call: the order and its advance commit together, and applyPayment is the same path markPaymentPaid uses (status, receipt, "order confirmed"). It must be at least the advance and at most the total (ADVANCE_TOO_LOW / ADVANCE_TOO_HIGH).
  - Task 23 Ruling: walk-in orders are collected from the shop (no courier) and take no coupon at the counter; staff use the price change on the item page instead. The customer is found or created by phone (loginOrCreateCustomer, no marketing consent); a name is only filled in if the account has none.
  - Task 23 Ruling: measurements entered at the counter count as SHOP_MEASURED (confirmed) and are also saved as a measurement profile on the customer's account for next time.
  - Task 23 Ruling: the walk-in screen (WalkInBuilder) opens the same Studio in edit mode ("Add to this order"), so prices and rules are identical; the total and advance come from the server on every change. Studio's edit mode gained onDone/onCancel/saveLabel/allowUnchanged.
- Task 24: complete (tests: npm run test:int → 184/184 (7 new in appointments.test.ts), npm test → 175/175 (4 new in slots.test.ts); typecheck+lint (0 warnings) clean; RED seen for the integration file (.sdd/t24-red.log: missing module); the slots unit tests were written before slots.ts but first run after it, so their RED was not seen; page check: /book steps for a guest (types, 18 dates, slots, sign-in step) and a customer (details form with order choice, upcoming list, booked page with the Jitsi link); /admin/appointments day and week as owner (phone, reschedule) and tailor (no phone, no buttons)).
  - Task 24 Ruling (R18): the slot is locked with pg_advisory_xact_lock(hashtext('appointment:'+startsAt ISO)) inside the transaction, then the bookings holding a place (BOOKED, DONE, NO_SHOW; not CANCELLED) are counted. Reschedule uses the same lock, not counting the appointment itself.
  - Task 24 Ruling: bookAppointment returns {ok:true, appointment} | {ok:false, code} (SLOT_FULL, SLOT_UNAVAILABLE, OUTSIDE_AREA, ADDRESS_REQUIRED, ORDER_NOT_FOUND, …) instead of a bare Appointment, like the other services. A slot must be on the day's grid, not on a blocked date, and in the future.
  - Task 24 Ruling: every appointment type uses the same slots and places (video calls and home visits also take a staff member's time). A home visit's city must match settings.hours.homeVisitCity (case ignored); its fee is stored on the appointment and paid at the visit (no online payment).
  - Task 24 Ruling: the OTP step is the normal customer sign-in (CustomerLoginForm with next = the chosen slot), so the booking always uses the account's verified phone and the customer can then see and cancel their bookings on /book.
  - Task 24 Ruling: reminders: worker job 'appointment-reminders' (src/lib/data/jobs.ts) sends APPOINTMENT_REMINDER for BOOKED appointments starting within 24 h, claimed by setting reminderSentAt first (so parallel workers send once). Appointments booked less than 24 h ahead get no reminder. A reschedule clears reminderSentAt and sends the booking message again with the new time.
  - Task 24 Ruling: staff appointments are visible to all roles (the sidebar already listed them); tailors see time, type, name and order number only, and can't change anything (orders.write).
- Task 25: complete (tests: npm run test:int → 192/192 (8 new in quotes.test.ts), npm test → 175/175; typecheck+lint (0 warnings) clean; RED seen first (.sdd/t25-red.log: missing module). One full run had 5 checkout.test.ts tests time out at 5 s; checkout.test.ts alone and a second full run passed (192/192), with no checkout code changed, so it was taken as machine load (watch for it). Page check: real photo upload through /api/upload; /quote for a guest (sign-in) and customer (form, list); /quotes/<id> new and answered (price, days, note, valid-until, Accept/No thanks); another customer 404, a guest is sent to sign-in; the photo is 404 for a guest and another customer, 200 for its owner; /admin/quotes for the owner (answer form), a tailor is sent to production).
  - Task 25 Ruling: the services return {ok, code} results (NOT_FOUND, EXPIRED, NOT_QUOTED, FILE_NOT_ALLOWED, …) instead of throwing, like T23/T24.
  - Task 25 Ruling: requests may have 0–5 photos (a description alone is allowed); photos must be the customer's own PRIVATE image files. At most 5 unanswered requests per customer (TOO_MANY).
  - Task 25 Ruling: staff may re-answer a NEW, QUOTED or EXPIRED quote (a new price restarts the validity and messages the customer again); "close" (DECLINED) is for requests the shop can't make. Answering needs orders.price (owner, sales); /admin/quotes is owner/sales only.
  - Task 25 Ruling: acceptQuote checks validity first (an expired one is marked EXPIRED unless it was already ordered), then QUOTED→ACCEPTED, then addItem; accepting again re-adds it to the cart without a duplicate. The expiry job ('quote-expiry') expires QUOTED quotes past validUntil, and ACCEPTED ones that were never ordered.
- Task 28 (round-1 part): complete (tests: npm run test:int → 196/196 (4 new in admin-catalog.test.ts), npm test → 175/175; typecheck+lint (0 warnings) clean; RED seen first (.sdd/t28-red.log: missing module); page check as owner, sales and tailor: styles (list, new by garment, edit with photos), fabrics (list with low-stock badge, new, edit), options, coupons (list, new, edit), enquiries; the owner alone sees "Remove sample content"; tailors are sent to production; "Remove sample content" was not run on the dev data).
  - Task 28 Ruling: services live in src/lib/data/admin-catalog.ts (saveStyle, addStyleImage, removeStyleImage, saveFabric, saveOptionValue, saveCoupon, setEnquiryStatus, lowStockFabrics) and src/lib/data/sample-content.ts; they return {ok, code} (FORBIDDEN, BAD_INPUT, BAD_OPTIONS, SLUG_TAKEN, CODE_TAKEN, …) and write AuditLog in the same transaction.
  - Task 28 Ruling: a style's default choices are checked with the studio's own checkDesign (now exported from studio.ts), so a style can never start with a design the studio would refuse. The garment of a style is fixed once created (it decides the options); a new style starts by choosing the garment.
  - Task 28 Ruling: options: staff edit each existing value's label, price, extra days, order and availability. New values/groups need a matching drawing (renderKey), so adding them waits for round 2.
  - Task 28 Ruling: removeSampleContent deletes demo orders (with their invoices and messages), seed appointments, demo customers without a real order (kept ones are counted and reported), then isSample reviews, gallery, blog, FAQ, coupons, styles, fabrics, in one transaction, and writes audit 'sample.remove'. The owner types REMOVE to confirm. It's on the Styles page for now (T29's dashboard may link it).
  - Task 28 Ruling: fabric swatch photos and catalogue gift cards / swatch kits / reviews / gallery / blog / FAQ admin are round 2. The low-stock warning shows on the Fabrics page; the dashboard alert comes with T29.
  - Task 28 fix (also earlier pages): forms repeated on one page now name their fields per row (options page, appointment reschedule, order cancel reason), so no element id repeats (checked on every demo order, production, appointments, quotes and walk-in pages).
- Task 29 (round-1 part): complete (tests: npm run test:int → 203/203 (7 new in admin-ops.test.ts), npm test → 178/178 (3 new in settings-form.test.ts); typecheck+lint (0 warnings) clean; RED seen first for both files (.sdd/t29-red.log, .sdd/t29-red-unit.log: missing modules); page check as owner, sales and tailor: dashboard, settings, staff, my account (2-step QR), audit log, messages (sign-in codes hidden), customers list/search/detail; sales are sent away from settings/staff/audit, tailors from the dashboard, customers and messages; no element id repeats on these pages).
  - Task 29 Ruling: services: dashboard.ts (dashboard()), admin-settings.ts (saveSettingsSection, integrationStatus), admin-staff.ts (createStaff, setStaffRole, setStaffActive, resetStaffPassword, resetStaffTotp, changeOwnPassword, startTotpSetup, confirmTotp, disableOwnTotp), admin-messages.ts (retryNotification, outbox, outboxCounts), admin-customers.ts (customerList, customerDetail, saveCustomerNotes). All return {ok, code} and audit their writes.
  - Task 29 Ruling: the settings page is generated from each section's current value (src/lib/settings-form.ts): money paths shown in rupees, opening hours as days with a Closed box, booleans with a hidden "0" so unticked boxes are saved, string lists as lines, and tax rules / group tiers as JSON. The settings schema then checks the whole section; errors are listed and nothing is stored. A unit test round-trips every section unchanged.
  - Task 29 Ruling: staff: the owner adds people with a 14-character one-time password shown once; there is always at least one active owner (advisory lock 'staff-owners'); you can't switch yourself off; a role change or switch-off signs the person out. 2-step codes: each person sets them up under My account (QR made on the server, secret confirmed with a code before it's saved); the owner can switch someone's off for a lost phone.
  - Task 29 Ruling: dashboard lateItems = items with a due date before today (India) still in a making stage (NEW…FINISHING) on a CONFIRMED/IN_PRODUCTION order; dueThisWeek = due today to 7 days ahead; pendingBalances = READY/READY_FOR_PICKUP/DISPATCHED/DELIVERED orders with total > amountPaid. It also counts failed messages.
  - Task 29 Ruling: reports, broadcasts and the 09:00 late-item alert are round 2 (scope). Messages show sign-in codes as hidden.
- Task 31 (round-1 part): complete (tests: npm run test:int → 206/206 (3 new in content.test.ts), npm test → 182/182 (4 new in content.test.ts); typecheck+lint (0 warnings) clean; RED seen first for both files (.sdd/t31-red.log, .sdd/t31-red-unit.log: missing modules); page check: /about, /faq (FAQPage JSON-LD), /contact (map embed, hours, form with hidden bot field), all 6 policies 200 and an unknown one 404, /sitemap.xml parses (51 URLs, 21 styles, 6 policies, nothing private), /robots.txt; with a test GA id the script appears only with consent=analytics).
  - Task 31 Ruling: policies are templates in src/lib/policies.ts filled from Settings (shop, payments, shipping, policies); things the owner or a lawyer must decide say "[to be confirmed]" (grievance officer name and designation, court jurisdiction, last-updated date). They promise nothing the app doesn't do (price drops become store credit, refunds by cancel).
  - Task 31 Ruling: submitEnquiry(input, ip): 5 per address per hour; a filled hidden "website" field returns ok without storing (bots see success).
  - Task 31 Ruling: Analytics is a server component in the shop layout: analyticsToLoad(ids from env, consent cookie) returns only ids that pass a strict pattern, so they're safe inside inline scripts. "Allow analytics" refreshes the page so the scripts load at once. Their hosts are added to the CSP in Task 32 (until then a production CSP would block them).
  - Task 31 Ruling: the sitemap is built per request (connection()) from active styles, garment collections, occasions, fixed pages and policies; robots disallows admin, account, api, cart, checkout, pay, quotes, documents, dev. Blog, real-grooms gallery, review submission and the Google feed are round 2, so the sitemap has no blog links.
  - Task 31 note: the cookie banner's privacy link is now a Next Link (the lint rule fires now that the page exists).
- Task 32: complete (tests: npm test → 192/192 (10 new: env.test.ts 7, csp.test.ts 3), npm run test:int → 206/206; typecheck+lint clean; RED seen first (.sdd/t32-red.log: missing @/lib/env, CSP without analytics hosts); `npm run build` passes (.sdd/t32-build.log); production start with the real .env exits 1 with a clear list (test payments, test SMS, http APP_URL); with ALLOW_TEST_PROVIDERS=true: CSP, HSTS, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy present, no X-Powered-By; public pages 200, /nope 404 (branded), /dev/ui 404, /admin 307; with the database down a page returns 500 carrying only a digest, never the error text).
  - Task 32 Ruling: assertEnv also requires each switched-on provider's keys (razorpay, meta WhatsApp, msg91, smtp, LLM), and an https APP_URL in production; KEY= (empty) counts as not set so defaults apply.
  - Task 32 Ruling: ALLOW_TEST_PROVIDERS=true lifts only the production-only checks (test providers, secret length, https) for a local `npm start` trial; documented in .env.example as never for the real server.
  - Task 32 Ruling: a failed check exits the process (src/lib/env-startup.ts, imported only in the Node runtime) instead of Next's default of staying up and answering 500 to everything. Skipped during `next build` (NEXT_PHASE) so building doesn't need live keys.
  - Task 32 Ruling: analytics hosts per service (GA: googletagmanager + *.google-analytics.com + *.analytics.google.com; Meta: connect.facebook.net + www.facebook.com; Clarity: *.clarity.ms + c.bing.com) are added only when that id is set. Headers are fixed at build time, so the ids must be set before `npm run build` (noted in .env.example).
  - Task 32 Ruling: added global-error.tsx (plain inline styles, own html/body) alongside error.tsx (uses `retry`, Next 16.3+) and not-found.tsx.
  - Task 32 note: the branded error page renders in the browser from the streamed response (curl sees the shell plus the digest and the error-page chunk). Seeing it drawn needs a real browser (Chromium install still waits for the user's OK).
- Task 34 (part 1): README.md and docs/architecture.md written and checked against the code (button labels, settings section names, webhook path, function names). `/storage/` added to .gitignore (nothing was tracked). Outside-folder check on Linux: 5 small tool items from 2026-12-18, logged in project-log §1; nothing new. Steps still open: Step 3's `npm run e2e` and Task 33 (test browser waits for the user's OK), Step 4b (lighthouse, ask), Step 5 (whole-project review).
  - Task 34 Ruling: the README's hosting advice is a VPS with a persistent disk (photos live in storage/, the worker is a second process) plus any PostgreSQL 17, not the plan's "Vercel + Neon": serverless hosting would lose uploaded photos until cloud storage exists (round 2). /api/cron is offered as the scheduler alternative to the worker.
- Task 33 (prepared, NOT run): playwright.config.ts, e2e/helpers.ts, e2e/customer-journey.spec.ts, e2e/admin-journey.spec.ts written against the real labels (read from the components) and typechecked + linted. Not run: the test browser isn't installed on this server and waits for the user's OK. Expect a few selector fixes on the first run.
  - Task 33 Ruling: the journeys run against the dev site and dev database (reuse a running `npm run dev`, else start one), sign in the owner with DEMO_OWNER_PASSWORD from .env (R11), and use a fresh phone number per run (98765 + 5 digits from the clock) instead of the plan's fixed 9876500001, so OTP rate limits and old carts never interfere. Each run leaves one test customer ("Browser Test Customer") and order in the dev database.
  - Task 33 Ruling: the admin journey depends on the customer journey through Playwright project dependencies; the order number and phone pass between them in .cache/e2e/state.json. Measurements are confirmed by staff (Chest 100, Height 178) because a new customer has none, and cutting needs confirmed measurements.
- Review fixes (part 1, money; PAUSED by the user mid-way): two fresh reviewers (security/privacy/money and design/round-1) reported ~28 findings, none critical. Done and tested (tests/integration/money-guards.test.ts, 13 tests; full database suite 219/219 before the pause; unit 193/193; lint+tsc clean):
  - Counter payments close the order's open payment links (closeOtherLinks); a new balance or retry link closes older ones; counter payments must be whole rupees.
  - markPaymentPaid keeps a Razorpay capture on a link we had closed (late capture); applyPayment applies only what is owed and lines up the rest as a Refund (staffId null) — also for payments on cancelled orders; no "order confirmed" message for a cancelled order. Migration 20261219140000 makes Refund.staffId optional.
  - processRefund(refundId, owner, {as: REFUND|CREDIT}): sends via the provider (row locked during the call), or marks cash handed back, or gives store credit; FAILED refunds can be retried. cancelOrder now: after work started, gives back what was paid beyond the advance; cash refunds wait for the owner to tick them off; payments are REFUNDED only when fully refunded.
  - setTracking needs the balance paid; owner override with a reason. moveStage refuses DELIVERED (USE_HAND_OVER: delivery only via markDelivered, which issues the tax invoice).
  - Unpaid orders: not in activeLoad; count as earlier orders for first-order coupons; job 'unpaid-order-expiry' cancels online orders unpaid after 48 hours (walk-ins excluded), returning store credit and freeing the coupon.
  - Sales discount cap counts earlier discounts against the price before any adjustment.
- STILL TO DO from the review (resume here): order page UI for refunds (list + owner buttons via processRefund), dispatch override fields, whole-rupee payment input (step 1), dashboard "refunds to make"; Terms text: unpaid orders cancelled after 48 hours. Then the rest: client IP from a trusted proxy hop + SMS caps; next-path control characters; owner 2-step required in production; account deletion scrubs notifications/OTP/address phone; upload needs Content-Length; tailor appointment view (first name, no notes/links); password change ends other sessions; blocked dates admin; tailor assignment + trial date + board filter; unused settings (option extra days, gst.splitSets, shipping.local); SMS fallback must not use the OTP template; WhatsApp appointment params; quotes: makingDays and embroidery; stage videos; search blog links; booking reminder text and reschedule; sample removal vs edited/used items; shop measurements into the customer's profile.

- 2026-12-26: work continues on the laptop copy (`C:\Users\abdul.mohd\Desktop\sherwani-hub-github`, a clone of GitHub main 843de1f) after the user said "lets continue the building". Baseline there: npm test 193/193, npm run test:int 219/219 (197 s on Windows), typecheck + lint (0 warnings) clean. The project's test browser is already in .cache/ms-playwright on the laptop (copied 2026-12-24), so Task 33 can run here with no install.
  - Ruling: the folder rule now names the laptop copy and the server copy is left alone, so the two never need merging — if the user also works on the server, the copies must be merged by hand. Commits stay on the laptop until the user says to push: the laptop has no GitHub write key (the deploy key is on the server) and pushing would ask for a sign-in. Commits use the repo's own identity "Sherwani Hub dev <dev@sherwanihub.local>" (set in this clone's git config), like every earlier commit.
- Review fixes (part 2, money screens): complete (tests: npm test → 195/195 (2 new: wholeRupeesToPaise, Terms 48 hours), npm run test:int → 220/220 (1 new: refunds on the order page and dashboard); typecheck + lint (0 warnings) clean; RED seen first (.sdd/r2-red-unit.log: wholeRupeesToPaise is not a function, Terms text missing; .sdd/r2-red-int.log: payments have no refunds). Page check in Chromium with .sdd/tools/page-check.ts (new: makes demo sessions, opens pages, can fill, tick and press a button, reports missing texts and repeated ids, saves .sdd/shots/r2-*.png): owner sees "Money to give back" with both buttons, sales see "Waiting for the owner", a tailor is sent to production; pressing "Mark ₹4,000 as given back" and "Give as store credit" processed the refunds (PROCESSED, credit ledger row); dispatch without a tick shows "The balance must be paid first", with the tick and a reason it dispatched and audited override + reason + balanceDue; owner dashboard lists the refund, sales don't see the panel; /policies/terms has the 48-hour line).
  - Ruling: processRefundAction(orderId, refundId, as) is owner-only and checks the refund belongs to that order (like the item actions), then calls processRefund. Labels by how the money came: online (RAZORPAY, TEST) → "Refund ₹X online"; counter (CASH, UPI_COUNTER, CARD_COUNTER) → "Mark ₹X as given back". After a success the page refreshes and the row shows "done" (the form with the message disappears with the buttons); a failure keeps the buttons and shows the error.
  - Ruling: the "Refunds to make" panel is for the owner only (sales can't refund, design §5.12); its count links to the oldest refund's order.
  - Ruling: counter amounts are parsed with wholeRupeesToPaise (src/lib/money.ts): digits only, 1–9 of them, above zero; "4000.50", "4,000", "1e5" are refused with "Enter the amount in whole rupees, without paise." rather than rounded. The input is step 1, numeric keypad, defaulting to the balance in whole rupees.
  - Ruling: UNPAID_ORDER_HOURS moved to src/lib/policies.ts (a module with no database import), so the Terms and the expiry job read the same number.
  - Fix found in the page check: a cancelled order showed "Balance ₹6,000" in red on the admin page; it now shows no balance (like the customer's page), since what goes back is listed under "Money to give back".
  - Note: the page check left test orders SH-2026-00001…00004 (customer "Page check (test)") in the dev database; they use real order numbers there, so the dev database's next order is SH-2026-00005.
- Review fixes (part 3, security and privacy): complete (tests: npm test → 210/210 (15 new: clientIpFrom 8, safeNextPath control characters 5, TRUSTED_PROXY_HOPS 1, needsTwoStepSetup 1), npm run test:int → 227/227 (7 new: per-number daily cap, shop-wide hourly cap, owner can't switch 2-step off in production, password change ends other sessions, account deletion scrubs, upload needs a length, tailor appointment view); typecheck + lint (0 warnings) clean; RED seen first (.sdd/r3a-red-*.log, .sdd/r3b-red-int.log; one test of mine used a wrong appointment type, fixed, then RED for the right reason). Page check: /admin/account renders the moved 2-step setup; /admin/two-step sends an owner on to /admin in development; tailor sees "Vikram · order SH-DEMO-0004" only, sales the full name, phone, notes and buttons; /login with a tab in next renders normally; a real Chromium upload (fetch + FormData) returns 200, its file removed afterwards).
  - Ruling: clientIpFrom(forwardedFor, realIp, hops) takes the entry `hops` places from the right of X-Forwarded-For (at least 1). Next.js only fills the header when it is missing (base-server.js `??=`), so a visitor's own value passes through and the proxy's appended entry is the trustworthy one. TRUSTED_PROXY_HOPS (1–9, default 1) is checked at startup and documented in .env.example and the README.
  - Ruling: SMS caps are on sign-in codes only (the one SMS anyone can trigger without an order): 10 per number per 24 hours across purposes (sign-in and tracking), and 300 per hour for the shop (RateLimit key "otp:all"), which logs an error when it trips. The cost if wrong: during an attack real customers can't get codes until the hour ends — chosen over an unbounded SMS bill.
  - Ruling: owner 2-step in production (design §9) is enforced in requireStaff: an owner without it is sent to /admin/two-step, which sits outside the panel layout (the layout calls requireStaff, so a page inside it would loop). requireStaffForTwoStepSetup is used only by that page and confirmTotpAction (which goes on to /admin when sent from there). disableOwnTotp refuses with TWO_STEP_REQUIRED for owners in production; another owner can still reset it for a lost phone. Not yet seen in a real production build (to do in the final checks).
  - Ruling: account deletion scrubs Notification rows found by customerId or by the customer's phone/email (sign-in codes carry only the number): pending ones become SKIPPED ("Account deleted"), all get to "deleted", body "" and vars {}; OtpCode rows for the number are deleted; Order.address keeps everything but the phone (orders stay for the tax records). Invoices keep their own copy untouched.
  - Ruling: /api/upload answers 411 when Content-Length is missing or not a number (it reads the whole form into memory, and a chunked body has no size); real browsers always send it.
  - Ruling: staffAppointments(date, days, role) shapes the data itself: without customers.read (tailors) it returns the first name only and null phone/address/notes/videoUrl, fee 0, so those never reach a tailor's page. The page passes staff.role.
  - Ruling: changeOwnPassword(staff, current, next, { keepToken }) deletes every other session of that person; the action passes the current cookie so the person stays signed in where they made the change.
  - Note: the dev server kept old copies of two edited modules (permissions.ts, session.ts) and answered 500 until restarted; tests and typecheck were already green. Restart `npm run dev` if a page says an export "is not a function" after edits.
  - Note: the security reminder about dangerouslySetInnerHTML is the existing QR code SVG, moved into src/components/admin/TwoStepSetup.tsx unchanged: the qrcode library draws it on the server from our own otpauth URI (shapes, not text).
- Review fixes (part 4a, messages): complete (tests: npm test → 211/211 (1 new: MSG91_TEMPLATES checked at startup), npm run test:int → 231/231 (4 new: MSG91 per-template ids, never the OTP template, parseSmsTemplateIds, unsendable SMS skipped; 3 extended: video link in the WhatsApp variables, reschedule sends APPOINTMENT_MOVED, reminder names the day); typecheck + lint (0 warnings) clean; RED seen first (.sdd/r4a-red-int.log: OTP template used for TRIAL_READY, no rejection, parseSmsTemplateIds missing, link not in params, no APPOINTMENT_MOVED, "tomorrow" in the reminder)).
  - Ruling: createMsg91Sender({ authKey, templateId, templates }) picks MSG91_TEMPLATE_ID for OTP and MSG91_TEMPLATES[name] for anything else; with none it throws UnsendableMessageError, which the outbox turns into SKIPPED with the reason at once (no retries). The fallback SMS is still queued when WhatsApp fails, so the outbox shows why it didn't go. MSG91_TEMPLATES is "NAME=ID,NAME=ID", checked at startup (unknown names stop the server). SMS variables are the WhatsApp params in order (documented in templates.ts, .env.example, README).
  - Ruling: appointment messages (BOOKED, new MOVED, REMINDER) have params type, when, details; details is never empty (video link; home visit; else the shop's address lines; with "Order SH-…" when linked), because WhatsApp refuses empty variables. The reminder says "is on {when}" (formatWhen includes the weekday and date), not "tomorrow". Rows queued before this change with the old `extra` variable would fail to render; none exist outside dev (stand-in sends at once).
- Review fixes (part 4b, workshop): complete (tests: npm test → 211/211, npm run test:int → 234/234 (3 new: shop measurements kept on the customer's profile and updated, stage clip kept as video for customer and tailor, assignItem + board filter); typecheck + lint (0 warnings) clean; RED seen first (.sdd/r4b-red-int.log: no profile, media undefined, assignItem missing). Page check: sales chose "Master Tailor (demo)" and 10 Jan 2027 on SH-DEMO-0002 and pressed Save ("Saved."); the tailor's board opens on "Mine" with that outfit only and "Trial 10 Jan"; ?tailor=none shows the unassigned outfits only; owner's board shows "With Master Tailor (demo)"; the tailor's item page shows "trial 10 Jan 2027 · with Master Tailor (demo)" and no phone or ₹; the job card shows "Tailor: Master Tailor (demo)". A real MP4 was not tried in the browser (no sample clip on the laptop).
  - Ruling: assignItem(itemId, { tailorId, trialDate }, staff) needs orders.write (owner, sales); the tailor must be an active staff member with the tailor role; trialDate is "YYYY-MM-DD" or null (no other limits: a trial can be recorded after it happened); nulls clear. It doesn't bump the item's version (it can't clash with a stage move) and writes audit "item.assign". The order page form sits on each outfit card (fields named per item).
  - Ruling: productionBoard({ tailorId?: id | 'NONE' }); the page reads ?tailor=all|none|<id>; a tailor starts on their own outfits, everyone else on all; an unknown id means all. Cards show "With <tailor>" and a "Trial <date>" badge.
  - Ruling: stage media carry kind ('image' | 'video', from the file's mime) through mediaOf() in src/lib/files.ts; TimelineEvent.photos became media, TailorItem.stagePhotos became stageMedia. Videos use <video controls playsInline preload="metadata"> (same-origin /api/files URLs, allowed by the CSP's default-src 'self').
  - Ruling: keepShopMeasurements(customerId, name, values, staffId) in account.ts updates the customer's profile with that name (values, source SHOP_MEASURED, verifiedAt/By; its display unit is kept) or creates one in cm. The name is the outfit's person, else the customer's name, else "Measured at the shop". Used by confirmMeasurements and walk-in orders (which used to add a new copy each time). Skipped for deleted customers.
- Review fixes (part 4c, ready dates and quotes): complete (tests: npm test → 214/214 (3 new: option extra days, quote making days with rush, no unused settings offered), npm run test:int → 236/236 (2 new: option extra days in quoteDesign, quote making days + embroidery into the order); typecheck + lint (0 warnings) clean; RED seen first (.sdd/r4c-red-int.log and the unit run: makingDays unchanged, placeOrder succeeded 30 days out, extraDays undefined). Page check: the quote form shows the embroidery box and the hint; sales answered the demo quote in the browser (saved price 5200000, makingDays 35, hasEmbroidery true); Settings shows no split-sets or local-delivery fields; /design still prices.
  - Ruling: DeadlineItem is a designed outfit { garmentType, embroideryLevel, extraDays? } or a quoted one { makingDays }. A quote's making days are used as they are (rush never shortens them: the quoted price has no rush fee); designed outfits get base + embroidery + the sum of their chosen values' extraDays, then rush; the slowest outfit sets the pace (same result as before when nothing new is set).
  - Ruling: PricedCartItem carries extraDays, makingDays (quotes) and hasEmbroidery; quoteDesign returns extraDays; the order item's hasEmbroidery comes from the cart item (designs: embroidery level ≠ NONE; quotes: the new Quote.hasEmbroidery, set by staff, default false). Migration 20261226140000_quote_embroidery adds the column.
  - Ruling: gst.splitSets and shipping.local were removed from the settings schema (so from the Settings page): nothing in round 1 used them. Splitting sets for GST is round 2, with the top/bottom share per garment the design mentions (the plan only named the switch). Stored settings that still have the keys are read without them (Zod drops unknown keys). Cost if wrong: a CA who wants split sets waits for round 2; invoices treat each outfit as one piece, the design's default.
  - Ruling: scripts/dev.mjs runs `prisma migrate deploy` (quiet) after the database is up, so a pulled migration is applied before the site starts; deploy only applies missing migrations. Seen working: the dev database got 20261226140000_quote_embroidery on restart.
  - Fix found while adding the box: the quote answer forms named their fields "rupees", "makingDays", "staffNote" on every open quote, so ids repeated with two or more open; they are now named per quote and the action reads them that way.
  - Note: the dev and test runs recreate the small tool files outside the folder that were deleted on 2026-12-25 (an empty AppData\Roaming\Prisma\master and prisma-nodejs, Vitest's 37-byte token, an empty nextjs-nodejs\Config); nothing is downloaded. Logged in project-log §1.
- Review fixes (part 4d, admin and content): complete (tests: npm test → 214/214, npm run test:int → 238/238 (2 new: sample removal keeps edited items and switches off used ones, closed dates; 2 changed: search returns styles and fabrics only); typecheck + lint (0 warnings) clean; RED seen first (.sdd/r4d-red-int.log: edited coupon deleted, addBlockedDate missing, posts in results). Page check: sales closed 2027-01-26 ("Closed. No bookings can be made that day.", listed as "Tuesday, 26 January"), the owner pressed "Open again" ("None coming up."); a tailor sees no closed-dates section; /search?q=sangeet has no Articles, ?q=velvet finds "Bottle green velvet"; the Styles page explains edited and used samples.
  - Ruling: addBlockedDate(staff, date, reason) needs orders.write; date today or later, reason 1–100 characters; closing a closed date updates its reason; it returns alreadyBooked (BOOKED appointments that day, which stay booked for staff to move). removeBlockedDate opens it again. Both audited (BlockedDate). The section sits on the Appointments page for owner and sales; dates there show the year.
  - Ruling: searchCatalog returns styles and fabrics only until the blog has pages (round 2); the page lost its Articles section and the label says "styles and fabrics".
  - Ruling: an admin save of a style, fabric or coupon, or adding/removing a style photo, sets isSample = false (the item is the shop's own). removeSampleContent, after deleting demo orders, keeps sample styles (by OrderItem.styleId or design styleSlug), fabrics (design fabric.fabricId) and coupons (Order.couponId) that remaining (real) orders use: switched off (active false) and isSample false, reported as kept.{styles,fabrics,coupons} in the result, the message and the audit row. The seed now sets active: true on sample styles and fabrics, so seeding again restores its whole catalogue.
- Review fixes: every item of "STILL TO DO from the review" (2026-12-19) is done (parts 2, 3, 4a–4d on 2026-12-26). Next: Task 33's run, then the final checks (production build with the owner 2-step page, full suites), then the whole-project review.
- Task 33: complete (tests: npm run e2e → 2 passed (customer 36.1 s, admin 22.2 s; .sdd/t33-e2e-1.log), against the running dev site and dev database, with the browsers already in .cache/ms-playwright (744 MB, copied from the old laptop folder on 2026-12-24, so no install). No selector fixes were needed.)
  - Ruling: Step 1's install was not run: the browsers were already there (same Playwright 1.65.1). The plan's fixed phone 9876500001 stays replaced by a fresh number per run (the 2026-12-19 ruling), which also keeps clear of the new 10-codes-a-day cap.
- Task 34 (part 2, final checks): Step 3 done — npm run lint (0 warnings), typecheck, npm test 215/215, npm run test:int 238/238, npm run build (53 pages, Windows), npm run e2e 2 passed (.sdd/final-*.log, .sdd/t34-build-2.log). Production trial: owner → /admin/two-step from /admin, /admin/orders and /admin/account; sales and tailor pages normal; headers present, no X-Powered-By. Step 4 done — outside-folder check (project-log §1): only the four small tool items made again; nothing new. Step 4b waits for the user (lighthouse not installed). Step 5 (whole-project review of today's changes) next.
  - Fix found in the production trial: the home page repeated three ids (the hero and its card draw the same outfit, and GarmentSvg's ids came from a hash of the outfit only). GarmentSvg now adds React's useId (exported by React's server build too, so it works in Server Components), keeping only [A-Za-z0-9_-] so url(#…) references work. Test: tests/unit/garment.test.tsx "gives each drawing its own ids…" RED (2 unique of 4) → GREEN; the production home page then had no repeated ids and drew every outfit.
- Final review (2026-12-26): a fresh reviewer (Opus 5.5) read 843de1f..c5b7309 (package of 5,649 lines plus the surrounding source): no Critical, 5 Important, 10 Minor, verdict "with fixes". Re-graded by effect: Minor 7 (a deleted customer's home-visit address stays on appointments; failed messages can still be retried) and Minor 8 (a message that can't be filled in aborts the worker's whole batch) became Important. One fix pass, every fix RED first; final suites npm test 216/216, npm run test:int 247/247, lint (0 warnings), typecheck, build, npm run e2e 2 passed.
  - Final: fixed setup re-seeds a database in use and the seed overwrites the shop's own rows (Important 1) — seed.test.ts "with keepShopEdits, leaves styles, fabrics and coupons the shop made its own", "knows when the owner has removed the sample content…", "setup can tell a new database (no staff yet) from one in use" RED→GREEN, suite 247/247. setup.mjs seeds only when the database has no staff; new `npm run db:migrate` (scripts/migrate.mjs) applies migrations only; `npx prisma db seed` refuses after "Remove sample content" and passes keepShopEdits; README gained "Updating the live site". Run for real: `npm run setup` on the laptop's database in use → "Database already in use: changes applied, no sample data added." (customers 11 → 11); `npm run db:migrate` → nothing pending.
  - Final: fixed the only owner can be locked out by a lost phone (Important 2) — admin-ops.test.ts "whoever runs the server can reset a lost 2-step phone, even for the only owner" RED→GREEN, suite 247/247. New `npm run staff:reset-2step -- <email>` (resetTwoStepFromServer: clears 2-step, deletes the person's sessions, audit staff.totp_reset_server); run for real on a temporary owner (cleared, signed out; an unknown email refused). README, My account and the refusal message now say an owner can reset their own on the Staff page, and how the server command helps.
  - Final: fixed no byte ranges for files, so Safari can't play stage clips (Important 3) — files.test.ts "GET /api/files/[id] answers byte ranges, which Safari needs…" and the /media 206 check RED→GREEN, suite 247/247 (fileResponse in src/lib/files.ts: 206 + Content-Range, Accept-Ranges, 416 past the end, several ranges → whole file).
  - Final: fixed a style's own making days shown but ignored by ready dates (Important 4) — deadline.test.ts "uses a style's own base days…", studio.test.ts "uses the style's own making days, so the studio agrees with the style page" RED→GREEN, suites 216/216 and 247/247.
  - Final: fixed SMS fallback values too long for DLT variables (they'd show SENT though operators drop them) (Important 5) — messaging.test.ts "sends each message on its own registered (DLT) template, short variables in order", "skips (rather than sends) a value too long…", "keeps every SMS variable short…" RED→GREEN, suite 247/247.
  - Final: fixed account deletion left the home-visit address and retryable failed messages (re-graded Minor 7/8) — account.test.ts "also clears messages and sign-in codes…" (extended: FAILED → SKIPPED, appointment address null) RED→GREEN, suite 247/247.
  - Final: fixed a message that can't be filled in aborted the worker's batch (re-graded Minor 8) — messaging.test.ts "a message that can no longer be filled in is skipped at once…, gets no SMS fallback, and the rest of the batch still goes" RED→GREEN, suite 247/247. Render errors become SKIPPED ("Can't be sent: …"); the WhatsApp→SMS fallback enqueue is guarded and only logged.
  - Final: verified for real (reviewer's top recommendation): on a production build a new owner without 2-step went /admin/orders → /admin/two-step, typed a real code, landed on /admin ("Today") and then opened /admin/orders; the secret was saved. The temporary owner temp-2step@sherwanihub.local is left switched off in the dev database.
  - Final: Ruling: a style's making days count as its own base, so its standard design takes exactly the days its page shows; more or less embroidery than its own adds or takes off the usual difference (never below 1 day), plus option extra days — keeps the page and the ready date in agreement — cost if wrong: an owner who meant "always N days" sees ± days when the embroidery changes.
  - Final: Ruling: an SMS carries only the message's short `sms` variables (links and details belong in the registered DLT text); the stage update's SMS carries only the order number (one stage line is 32 characters) instead of shortening the customer's stage wording; any value over 30 characters makes the SMS SKIPPED with the reason — the 30 limit is TRAI DLT practice (reviewer "moderately confident"), confirm with MSG91 when registering — cost if wrong: a few SMS skipped that could have gone.
  - Final: Ruling: issued receipts and tax invoices keep the phone they were issued with (reviewer partly disagreed) — changing issued tax documents is worse than a phone on a record the law requires — cost if wrong: a deleted customer's phone stays on their old invoices.
  - Final: Ruling: removed .sdd/shots/t34-prod-two-step.png and r3-account-owner.png (they show a 2-step setup key that was never confirmed, so it grants nothing); they remain in earlier local commits, not pushed yet; no more screenshots of setup keys.
  - Final: minor (deferred): 6 — the 2-step gate covers pages and actions, not route handlers (an owner without 2-step can open invoices or files by URL; ids aren't discoverable).
  - Final: minor (deferred): 9 — clientIpFrom doesn't strip ports or group IPv6 by /64 (README now says the proxy must add X-Forwarded-For).
  - Final: minor (deferred): 10 — the sign-in "wait 10 minutes" message is wrong when the daily or shop-wide cap trips.
  - Final: minor (deferred): 11 — quote prices are parsed loosely ("45000.5" rounds, "4.5e4" accepted); counter payments use wholeRupeesToPaise.
  - Final: minor (deferred): 12 — an item given to a tailor later switched off shows "Not given to anyone", and Save then unassigns it; such items only appear under "All".
  - Final: minor (deferred): 13 — new actions validate ids by hand, not with Zod; a malformed id ends as a 500, not BAD_INPUT.
  - Final: minor (deferred): 15 — nits: doubled JSDoc lines (checkout, order-changes), needsTwoStepSetup used as "owner in production", "paid by upi at the shop", no refresh after REFUND_FAILED, refunds panel capped at 50, getSettings once per reminder.
  - Final: Ruling: WHATSAPP_PROVIDER=test is accepted in production — predates this range; a soft launch before Meta approves the templates (weeks) needs it, and the outbox shows provider "test" — deferred to the go-live checklist — cost if wrong: customers get no WhatsApp updates on a live shop that forgot it.
  - Final: Ruling: staff sign-in is limited per email only (anyone can lock an account for 15 minutes), confirmTotp overwrites a secret without the current code, codes can be reused within their window — pre-existing, outside the review list — deferred — cost if wrong: an annoyance attack on staff sign-in.
  - Final: Ruling: the Razorpay refund call runs inside a 30-second database transaction (a timeout after Razorpay succeeded could allow a second refund on retry) — part-1 code — to check during the go-live Razorpay test — cost if wrong: a double refund on a rare timeout.
  - Final: Ruling: guests tracking an order get 404 for private stage photos and clips (they have no session) — pre-existing — deferred — cost: broken thumbnails on the guest tracker.
  - Final: Ruling: Payment.raw, audit JSON and enquiries are kept after account deletion — payment records are disclosed as kept; enquiries aren't linked to the account — stands.
  - Final: Ruling: unpaid (PENDING_PAYMENT) orders don't block account deletion — pre-existing; such orders expire after 48 hours — deferred.
  - Final: Ruling: Meta template wording, iPhone .mov/HEVC clips and real clip sizes against the 10 MB cap — registration and device matters; uploads already refuse anything but MP4 with a message — stands.
  - Final: Ruling: nginx's 1 MB default body limit against 10 MB uploads — README hosting step now says client_max_body_size 11m — fixed in the docs.
  - Final: Ruling: round-2 items (gift cards, swatch kits, blog search, split-set GST), the 300/hour shop-wide OTP cap trade-off and the paise-balance case — agreed with the reviewer; nothing to change.
