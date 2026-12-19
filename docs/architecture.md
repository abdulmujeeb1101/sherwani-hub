# How Sherwani Hub is built (a beginner's tour)

This explains how the code fits together and where to start reading. You don't need to know
everything about Next.js first; the pattern below repeats everywhere.

## The big picture

One Next.js app does both jobs: the customer website and the staff admin. Next to it run a
PostgreSQL database and a small "worker" program that sends messages and runs timed jobs.

```
 Browser (customer or staff)
    │  asks for a page, or submits a form
    ▼
 src/proxy.ts ............ quick check before every page: no sign-in cookie on /admin or
    │                      /account? send them to the login page. Remembers campaign tags.
    ▼
 Page  (src/app/…/page.tsx) ........... builds the HTML on the server
    │   or
 Server action (src/actions/…) ........ runs when a form is submitted
    │
    │  both first check who is asking: requireCustomer() / requireStaff() and can(role, …)
    ▼
 Data services (src/lib/data/…) ....... the shop's rules that touch the database:
    │                                     place an order, move a stage, book a slot…
    │                                     They return { ok: true, … } or { ok: false, code }
    │                                     and write an audit-log row for staff changes.
    ├──► Domain rules (src/lib/domain/…) . pure calculations, no database: prices and GST,
    │                                       discounts, ready-by dates, stages, slots.
    ├──► Database (src/lib/db.ts) ......... Prisma, talking to PostgreSQL.
    └──► Outbox (lib/integrations/messaging/outbox.ts)
              messages are saved first ("enqueued"), never sent in the middle of a request
                    │
                    ▼
 Worker (scripts/worker.ts, every 30 s) ── sends due WhatsApp / SMS / email through the
                                           chosen provider, and runs jobs (reminders, quote expiry)
```

Settings (shop details, prices, hours, policies) live in one database row, read with
`getSettings()` (`src/lib/settings.ts`) and edited in Admin → Settings. Prices and rules are never
hard-coded in pages.

## One request, step by step: "Add to cart" in the design studio

1. `src/app/(shop)/design/…` shows the studio. The interactive part is
   `src/components/studio/Studio.tsx` (a client component: it runs in the browser).
2. Each time the customer changes an option, the studio calls the server action
   `quoteStudioDesign` (`src/actions/studio.ts`) to get the live price. The price is always worked
   out on the server, by `priceItem` in `src/lib/domain/pricing.ts`, so nobody can change it in the
   browser.
3. "Add to cart" calls `addDesignToCart` (same file). It finds the customer (or an anonymous cart
   cookie) and calls `addItem` in `src/lib/data/cart.ts`.
4. `addItem` checks the design is allowed, saves the cart item, and returns `{ ok: true }` or an
   error code such as `CART_FULL`. The action turns that code into a friendly message.
5. The cart page later calls `priceCart`, which prices every item again from today's settings, so
   the cart is never out of date.

Every other feature follows the same path: page or action → data service → domain rules and
database → maybe the outbox.

## What each folder does

| Folder | What's in it |
|---|---|
| `src/app/(shop)/` | The customer website: home, collections, styles, design studio, cart, checkout, account, booking, quotes, tracking, about, FAQ, contact, policies. The brackets mean the folder name isn't part of the address. |
| `src/app/admin/` | The staff admin. `(panel)/` holds the pages behind the sidebar; `login/` the sign-in. |
| `src/app/media/` | Serves the public photos (styles, fabrics). Private photos go through `api/files/` with a permission check. |
| `src/app/api/` | Addresses that aren't pages: photo uploads and downloads, the Razorpay webhook, the cron trigger, data export, and development-only helpers. |
| `src/app/documents/` | Printable receipts and GST tax invoices ("Save as PDF" from the print dialog). Tailor job cards are under `admin/(panel)/orders/[id]/job-card/`. |
| `src/actions/` | Server actions: what runs when a form is submitted. `admin/` holds the staff ones. They read the form, check who's asking, call a data service and return a message. |
| `src/lib/data/` | Data services, one file per area (cart, checkout, production, appointments, quotes…). This is where the shop's rules meet the database. |
| `src/lib/domain/` | Pure rules with no database: money and GST, pricing, discounts, totals, stages, ready-by dates, measurements, appointment slots, search. The easiest code to read and test. |
| `src/lib/auth/` | Sign-in: phone codes (OTP), staff passwords and 2-step codes, sessions, rate limits, and `permissions.ts` (what each staff role may do). |
| `src/lib/integrations/` | Outside services, each with a stand-in: payments (Razorpay or test), messaging (WhatsApp, SMS, email), shipping, video links. |
| `src/lib/security/` | The browser security policy (CSP). |
| `src/lib/env.ts` | Checks `.env` when the server starts (see `src/instrumentation.ts`). |
| `src/components/ui/` | The design system: buttons, fields, cards, tables, badges, dialogs, and the Mughal motifs. `/dev/ui` shows them all in development. |
| `src/components/garment/` | Draws each outfit as an SVG from its design choices (collar, length, colours, embroidery). |
| `src/components/{shop,studio,checkout,account,admin}/` | Building blocks for each part of the site. |
| `src/generated/prisma/` | Made by `prisma generate` from the schema. Don't edit. |
| `prisma/` | `schema.prisma` (every table), `migrations/` (how the database got there), and the sample data (`seed.ts`, `seed-data/`). |
| `scripts/` | Helpers run by `npm run …`: setup, the local database, dev, the worker, Next.js and Playwright wrappers, screenshots. |
| `tests/unit/` | Tests for the pure rules (no database). |
| `tests/integration/` | Tests for the data services against a separate test database. |
| `storage/` | Uploaded photos and generated files. Not in git. |
| `.data/` | The local database's files. Not in git. |

## Where to start reading

1. `prisma/schema.prisma`: the tables tell you what the shop keeps track of (customers, orders,
   order items and their stages, payments, appointments, quotes, messages…).
2. `src/lib/domain/stages.ts` and `src/lib/domain/pricing.ts`: how an outfit moves through the
   workshop, and how its price is made.
3. `src/lib/data/checkout.ts`: how a cart becomes an order and a payment.
4. `src/lib/data/production.ts`: how staff move an item between stages (and how the customer is
   told, through the outbox).
5. `src/app/(shop)/page.tsx` and `src/app/admin/(panel)/page.tsx`: the two front doors.
6. The tests next to each of these (`tests/unit/…`, `tests/integration/…`) show what each part
   promises, with real examples.

## A few rules the code always follows

- **Money** is whole paise (₹1 = 100), rounded to the rupee, and prices include GST.
- **Times** are stored in UTC and shown in India time (`src/lib/dates.ts`).
- **Every page and action checks the sign-in itself.** The proxy only redirects; it is not the lock.
- **Tailors never see** phone numbers, emails, addresses or money.
- **Staff changes are audited**: each one writes an `AuditLog` row in the same database transaction.
- **Messages go through the outbox**, so a slow or failing WhatsApp service never breaks an order.
- **Sample content** (demo catalogue, customers, orders) is marked, and Admin → Styles → "Remove
  sample content" deletes it before going live.
