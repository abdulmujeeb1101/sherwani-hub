# Sherwani Hub — handoff (updated 2026-12-26)

Start here next time. Say to Claude: **"Continue Sherwani Hub from docs/handoff.md"**.

## Where things stand

- **Round 1 (core) is in progress: 29 of 31 tasks done.** Scope: `docs/plan.md`, section "Round 1 (core) scope".
- **Mode:** Claude builds the tasks itself (no helper per task), tests first, one full review at the end.
- **Where (since 2026-12-26):** the laptop copy `C:\Users\abdul.mohd\Desktop\sherwani-hub-github`, a clone of the
  user's GitHub repo (branch `main`). Commits made here are **not pushed yet** (the laptop has no GitHub write key;
  pushing needs the user's sign-in). The server copy (`/home/toudev/abdul_workspace/sherwani-hub`) is behind and
  must not be changed meanwhile.
- **How the user works:** from the laptop (VS Code). Keep going task after task (commit each) until the user says stop.
- **Review fixes done:** part 1 (money services, 2026-12-19), part 2 (money screens: refunds on the order page and
  dashboard, dispatch override, whole-rupee counter payments, 48-hour Terms line), part 3 (security and privacy:
  visitor address from the trusted proxy hop, SMS caps, safe sign-in redirects, owner 2-step required in
  production, account deletion scrubs messages/codes/order phone, uploads need a size, tailors' appointment view,
  password change signs out other sessions).
- **Review fixes: all done** (part 4 on 2026-12-26: messages and SMS templates, tailor assignment and trial dates, stage clips,
  shop measurements kept, option extra days and quote making days in the ready date, quote embroidery, unused settings
  removed, closed dates, search without blog links, safer sample removal; `npm run dev` now applies new migrations).
- **Next:** Task 33's browser journeys (the test browser is already on the laptop), then the final checks (full suites,
  a production build including the owner 2-step page), then the whole-project review.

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
| 21 | Admin orders desk, production board, tailor phone page, A5 job card with QR | database tests, page check per role |
| 22 | Order changes and repricing, store credit, alterations, customer order page, guest tracking | database tests, page check per role |
| 23 | Walk-in orders at the counter (studio, measurements, counter payment) | database tests, page check per role |
| 24 | Appointments: booking page, slots, video links, home visits, reminders, staff day/week list | unit + database tests, page check per role |
| 25 | Quotes from reference photos: request with photos, staff answer, accept into the cart, expiry | database tests, page check per role |
| 28 | Catalogue admin: styles (+photos), fabrics, option prices, coupons, enquiries, "Remove sample content" | database tests, page check per role |
| 29 | Dashboard, settings, staff + 2-step sign-in, audit log, messages outbox, customers | unit + database tests, page check per role |
| 31 | About, FAQ, contact + enquiry form, 6 policy pages, sitemap, robots, analytics with consent | unit + database tests, page check |
| 32 | Startup `.env` check, security headers with analytics hosts, error and not-found pages | unit tests, production build + header check |

Last full run (2026-12-19): **192 unit tests and 206 database tests passing**; typecheck and lint clean
with no warnings; the production build passes on Linux (2026-12-19). Screenshots are in `.sdd/shots/`. Every decision is a "Ruling" line in
`.sdd/progress.md`.

## Next steps, in order

1. **Task 33:** end-to-end journeys (Playwright; needs the test browser, about 750 MB in `.cache/`, which waits for your OK).
2. Then: **34** (round-1 parts only), then the final
   whole-project review on the most capable model.

After each task, add a row to `docs/project-log.md` and a line to `.sdd/progress.md`, then commit.
Hooks in `.claude/settings.json` check every turn (typecheck, lint, unit tests).

## How to resume (commands)

Run these from `~/abdul_workspace/sherwani-hub`:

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

- Git: one local commit per task. Push only to the user's own GitHub once connected; never force-push.
- Install or uninstall nothing without asking first. Everything stays in this folder.
- Keep `docs/project-log.md` updated.
- No time limit (the 10 PM / 9:30 PM rule was removed by the user on 2026-12-19). Keep this handoff
  current after every task.

## Before going live (things only the shop can do; some take weeks)

- Razorpay account with KYC, then its keys in `.env` (`PAYMENTS_PROVIDER=razorpay`). Run one payment with
  Razorpay test keys first: that path has only been tested with signatures, never against Razorpay itself.
- WhatsApp Business API access with the message templates approved; SMS sender registration in India (DLT).
- Real shop details in settings (address, phone, GSTIN; the order/invoice prefix is 1–2 capital letters),
  real photos, a domain and hosting.

## GitHub

- Pushed to the user's repository `abdulmujeeb1101/sherwani-hub` (remote `origin`, branch `main`) on 2026-12-19,
  from the server. The user made it public on 2026-12-24 (Claude suggested making it private again).
- On the server, pushing uses a deploy key with write access for this one repository: private part
  `.cache/github/deploy_key` (git-ignored there), set in git's `core.sshCommand`.
- On the laptop (since 2026-12-26) the remote is `https://github.com/abdulmujeeb1101/sherwani-hub`; commits are
  made locally (author "Sherwani Hub dev <dev@sherwanihub.local>", like every earlier commit) and pushed only when
  the user says so (it needs their GitHub sign-in on this laptop). Never force-push.

## Open questions for the user

0. Install the project's test browser on the server (`npm run e2e:install`: Chromium plus its headless shell into `.cache/ms-playwright`; it was 744 MB on the laptop)? Task 33's browser journeys and page screenshots need it. Delete `.cache/ms-playwright` to remove it.

1. Delete the small items tools created outside this folder? They're listed in `docs/project-log.md`, section 1: about 20 MB of Prisma cache, a tiny Vitest file, an empty Next.js folder, and a 52-byte Prisma file. They're harmless if left.
2. Later, at Task 34: install `lighthouse` to measure site speed scores? It's not in the approved list.
