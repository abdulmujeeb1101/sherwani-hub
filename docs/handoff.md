# Sherwani Hub — handoff (updated 2026-12-05, 16:40)

Start here next time. Say to Claude: **"Continue Sherwani Hub from docs/handoff.md"**.

## Where things stand

- **Round 1 (core) is in progress: 20 of 31 tasks done.** Scope: `docs/plan.md`, section "Round 1 (core) scope".
- **Mode:** Claude builds the tasks itself (no helper per task), tests first, one full review at the end.
- **Running:** nothing. No dev server and no database; nothing is listening on ports 3000 or 5434.
- **Next:** Task 21 (admin orders and production). Base snapshot: `.sdd/snapshots/task-21-base`.

### Done and verified

| Task | What | Proof |
|---|---|---|
| 1–3 | Project setup, database inside the folder, all 54 tables | typecheck, lint, build, database tests |
| 4–9 | Money, dates, settings, GST and pricing, discounts and totals, stages, deadline, measurements, search scoring | unit tests |
| 10–11 | Emerald and gold design system; drawn outfits for all 6 garment types | unit tests, screenshots |
| 12–14 | Sign-in (phone code, staff password + 2-step), photo uploads, message outbox and worker | database tests, browser checks |
| 15 | Sample data (catalogue, demo staff/customers/orders) | database tests |
| 16 | Home page, collections, style pages, fabrics, search | database tests, screenshots |
| 19 | Cart (prices always fresh, anonymous cart joins the account at sign-in) | database tests, browser check |
| 17 | Design studio (live drawing and price, deadline badge, save/share, add to cart) | database tests, browser check |
| 18 | Customer account (orders, measurements, saved designs, addresses, wishlist, privacy: download/delete) | database tests, browser check |
| 20 | Checkout, payments (Razorpay + test stand-in), receipts, GST tax invoices | database tests, browser check |

Last full run (2026-12-05 16:36): **166 unit tests and 145 database tests passing**; typecheck, lint and
build clean with no warnings. Screenshots are in `.sdd/shots/`. Every decision is a "Ruling" line in
`.sdd/progress.md`.

## Next steps, in order

1. **Task 21:** admin orders and production (order list and detail, stage moves, tailor job cards,
   stage photos with `File.customerId` = the order's customer, mark delivered → `issueTaxInvoice`,
   cancel → free an unpaid order's coupon use).
2. Then: **22 → 23 → 24 → 25 → 28 → 29 → 31 → 32 → 33 → 34** (round-1 parts only), then the final
   whole-project review on the most capable model.

After each task, add a row to `docs/project-log.md` and a line to `.sdd/progress.md`, and take the next
snapshot with `bash .sdd/tools/snapshot.sh task-<next>-base`.

## How to resume (commands)

Run these from `C:\Users\abdul.mohd\Desktop\sherwani-hub`, in cmd:

```
npm run dev             (database + website + worker; open http://localhost:3000)
npm run db:start        (database only, keep this window open)
npm test                (unit tests)
npm run test:int        (database tests; starts the database if needed)
```

Demo sign-ins (development only; the code is shown on screen): customers +12025550101 to +12025550104;
staff owner@/sales@/tailor@sherwanihub.local with the passwords in `.env` (DEMO_*_PASSWORD).

## Where everything is

- **Design (approved):** `docs/design.md`.
- **Plan:** `docs/plan.md`.
- **Installs, decisions and work log:** `docs/project-log.md`.
- **Build ledger** (every task line and every ruling): `.sdd/progress.md`.
- **Rules every step must follow:** `.sdd/global-constraints.md`.

## Key rules (from the user)

- Never use git: no init, commit or push.
- Install or uninstall nothing without asking first. Everything stays in this folder.
- Keep `docs/project-log.md` updated.
- Stop before 10 PM with a handoff like this one. Check the clock (`date`) after every step, and start
  wrapping up at 9:30 PM.

## Before going live (things only the shop can do; some take weeks)

- Razorpay account with KYC, then its keys in `.env` (`PAYMENTS_PROVIDER=razorpay`). Run one payment with
  Razorpay test keys first: that path has only been tested with signatures, never against Razorpay itself.
- WhatsApp Business API access with the message templates approved; SMS sender registration in India (DLT).
- Real shop details in settings (address, phone, GSTIN; the order/invoice prefix is 1–2 capital letters),
  real photos, a domain and hosting.

## Open questions for the user

1. Delete the small items tools created outside this folder? They're listed in `docs/project-log.md`, section 1: about 20 MB of Prisma cache, a tiny Vitest file, an empty Next.js folder, and a 52-byte Prisma file. They're harmless if left.
2. Later, at Task 34: install `lighthouse` to measure site speed scores? It's not in the approved list.
