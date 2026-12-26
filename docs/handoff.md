# Sherwani Hub — handoff (updated 2026-12-26)

Start here next time. Say to Claude: **"Continue Sherwani Hub from docs/handoff.md"**.

## Where things stand

- **Round 1 (core) is built: all 31 tasks done** (Tasks 33 and 34 finished on 2026-12-26). Scope: `docs/plan.md`,
  section "Round 1 (core) scope". Still open: Lighthouse scores (the `lighthouse` package needs the user's OK),
  pushing the laptop's commits to GitHub, and the go-live items below.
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
- **Final review of the 2026-12-26 changes:** done by a fresh reviewer; its fixes are in (setup never re-adds samples to
  a database in use, `npm run db:migrate`, `npm run staff:reset-2step`, video byte ranges for Safari, style making days
  in ready dates, short SMS variables, deletion and worker fixes). Seven small points wait in `.sdd/progress.md`
  ("Final: minor (deferred)").
- **Next:** the user's decisions under "Open questions" (push, Lighthouse), then round 2 or going live.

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
| 33 | Browser journeys: a customer designs, orders and pays; the owner takes it to cutting | `npm run e2e` 2 passed |
| 34 | README, architecture guide, final checks, whole-project review and its fixes | all checks below |

Last full run (2026-12-26, on the laptop): **216 unit tests and 247 database tests passing**, browser journeys 2/2,
typecheck and lint clean with no warnings, production build passes on Windows; a production trial showed the owner
2-step setup working end to end. Screenshots are in `.sdd/shots/`. Every decision is a "Ruling" line in
`.sdd/progress.md`.

## Next steps, in order

1. The user's decisions under "Open questions" below (push to GitHub; Lighthouse).
2. Round 2 (wedding parties, gift cards, swatch kits, points, the AI extras, blog) — or the go-live items below.

After each task, add a row to `docs/project-log.md` and a line to `.sdd/progress.md`, then commit.
Hooks in `.claude/settings.json` check every turn (typecheck, lint, unit tests).

## How to resume (commands)

Run these from the project folder (on the laptop: `C:\Users\abdul.mohd\Desktop\sherwani-hub-github`):

```
npm run dev             (database + website + worker; applies new migrations; open http://localhost:3000)
npm run db:start        (database only, keep this window open)
npm test                (unit tests)
npm run test:int        (database tests; starts the database if needed)
npm run e2e             (browser journeys; uses or starts npm run dev)
npm run db:migrate      (apply new database changes only — the step for the live server)
npm run staff:reset-2step -- <email>   (server only: a lost 2-step phone)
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

1. **Push the laptop's commits to GitHub?** The 2026-12-26 commits (12, from 247a77a on) are only on the laptop. Pushing needs your
   GitHub sign-in on this laptop (Git Credential Manager will ask). Until then the server copy and GitHub are behind.
2. **Install `lighthouse`** (not in the approved list) to measure the speed and accessibility scores the design sets
   (performance 85+, accessibility 95+, SEO 95+)? It would go into this folder's `node_modules`.
3. The small tool items outside this folder (an empty Prisma folder, Vitest's 37-byte token, an empty Next.js
   folder) come back on every run; they're harmless (project-log section 1).
4. The dev database has test data from checks: orders SH-2026-00001…00004 ("Page check (test)"), "Browser Test
   Customer" orders, a switched-off "Temp owner (2-step check)" account, the demo tailor given SH-DEMO-0002, the
   demo quote answered. Keep, or reset the dev database (delete `.data/` and run `npm run setup`)?
