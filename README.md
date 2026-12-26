# Sherwani Hub

A website and shop system for a made-to-measure sherwani and wedding-wear tailor in India.

- **Customers** browse styles, design their own outfit in a live studio (the drawing and price
  update as they choose), give measurements, pay an advance online, book shop or video visits, ask
  for a quote from a photo, and follow their order through every stage until delivery.
- **Staff** run the shop from `/admin`: orders and walk-in orders, the production board, tailor job
  cards, appointments, quotes, the catalogue, customers, messages, settings and the audit log.
  Owners, sales staff and tailors each see only what their role needs (tailors never see phone
  numbers, addresses or money).

Prices are in rupees and include GST. Times are shown in India time. Everything (the database,
uploaded photos, caches) stays inside this folder.

The full design is in `docs/design.md`, the build plan in `docs/plan.md`, and every install and
decision in `docs/project-log.md`. For a guided tour of the code, read `docs/architecture.md`.

## First run

You need Node.js (built and tested with Node 24 on Linux and Node 26 on Windows). The packages are already installed in `node_modules/` (if not, run
`npm install`).

```
npm run setup            makes .env with new secrets, creates the local database, applies the tables,
                         and (into a new database only) loads the sample catalogue, demo staff,
                         customers and orders
npm run dev              starts the database, the website and the background worker together
```

Open http://localhost:3000. Press Ctrl+C to stop everything. `npm run setup` is safe to run again:
it never changes a value already in `.env`, and on a database already in use it only applies new
database changes (it never adds the samples back or overwrites the shop's own changes).
`npm run dev` also applies new database changes when it starts.

### Demo sign-ins (development only)

- **Customers:** sign in with a phone number such as `+12025550101` (to `…0104`). No SMS is sent
  in development: the code is shown on the sign-in screen, and in Admin → Messages.
- **Staff:** at http://localhost:3000/admin/login, `owner@sherwanihub.local`,
  `sales@sherwanihub.local` or `tailor@sherwanihub.local`. The passwords were made by the seed and
  saved in `.env` (`DEMO_OWNER_PASSWORD`, `DEMO_SALES_PASSWORD`, `DEMO_TAILOR_PASSWORD`).
- **Payments:** the stand-in payment page has "Payment succeeds" and "Payment fails" buttons; no money moves.

Every message (WhatsApp, SMS, email) is written to Admin → Messages first, and sent by the worker
when a real service is switched on.

## Checks

```
npm run lint             code style
npm run typecheck        TypeScript
npm test                 unit tests (no database needed)
npm run test:int         database tests (on a separate test database; starts the database if needed)
npm run build            production build
npm run e2e              browser journeys (needs the test browser: npm run e2e:install)
```

## Switching each service from the stand-in to the real one

Each service is chosen in `.env`. The stand-ins let you try everything without accounts or money.
In production the app refuses to start with the stand-in payments or SMS, and tells you what is
missing for any service you switch on.

| Service | Stand-in | Real | Settings to fill |
|---|---|---|---|
| Payments | `PAYMENTS_PROVIDER=test` | `razorpay` | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`; point Razorpay's webhook at `https://<your site>/api/webhooks/razorpay` |
| Sign-in codes by SMS | `SMS_PROVIDER=test` | `msg91` | `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` (needs DLT registration in India); optionally `MSG91_TEMPLATES` (NAME=ID list) for the order and appointment messages that should fall back to SMS when WhatsApp fails — each needs its own DLT template with the variables in that message's `sms` list in `src/lib/integrations/messaging/templates.ts`, in that order (each at most 30 characters); write links into the template text with your whitelisted domain. A value that is too long is skipped, not sent |
| WhatsApp messages | `WHATSAPP_PROVIDER=test` | `meta` | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (every message in `src/lib/integrations/messaging/templates.ts` must be approved by Meta as `sh_<name>`, e.g. `sh_appointment_moved`, with its variables in `params` order) |
| Email | `EMAIL_PROVIDER=test` | `smtp` | `SMTP_URL`, `EMAIL_FROM` |
| Shipping | `SHIPPING_PROVIDER=manual` | (round 2) | staff type the courier and tracking number |
| Analytics | off | Google Analytics, Meta Pixel, Clarity | `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_META_PIXEL_ID`, `NEXT_PUBLIC_CLARITY_ID`; set them before `npm run build`. They load only for visitors who allow analytics. |

Video calls use Jitsi Meet links, which need no account. Admin → Settings → Connected services
shows which services are live.

## Go-live checklist

1. **Shop details:** Admin → Settings: real name, address, phone, WhatsApp, email, GSTIN, map
   search text, opening hours, prices and policies.
2. **Sample content:** Admin → Styles → "Remove sample content" deletes the demo catalogue, reviews,
   FAQ, coupons, demo customers, orders and appointments. Then add your real styles, fabrics and
   photos.
3. **Policies:** have a lawyer read the six policy pages (`/policies/...`) and fill in everything
   marked "[to be confirmed]" (grievance officer, court jurisdiction). The texts are in
   `src/lib/policies.ts`.
4. **GST:** have your CA check the GST rules (Admin → Settings → GST) and one sample invoice.
5. **Real services:** fill in the keys (table above). Make one payment with Razorpay's test keys
   before using live keys.
6. **Staff:** change the demo staff passwords (or remove those accounts and add your own) and
   switch on 2-step sign-in for every owner (Admin → My account). In production an owner without
   it is sent to set it up before anything else, and can't switch it off. To move it to a new
   phone, an owner presses "Switch off 2-step (lost phone)" on their row on the Staff page and sets
   it up again. If the only owner has lost their phone and can't sign in, whoever runs the server
   runs `npm run staff:reset-2step -- owner@example.com` (it switches 2-step off for that account
   and signs it out; it is set up again at the next sign-in).
7. **Secrets:** on the server run `npm run setup` to make a new `.env`, or copy yours and replace
   `SESSION_SECRET`, `OTP_PEPPER` and `CRON_SECRET` with new 64-character values. Set `APP_URL` to
   your `https://` address. Never set `ALLOW_TEST_PROVIDERS` there.
8. **Hosting:** photos are stored on the server's disk (`storage/`) and the worker runs as a
   second program, so use a server with a disk that keeps its files (a small Linux VPS is enough):
   `npm run build`, then keep `npm start` and `npm run worker` running (for example with systemd or
   pm2) behind HTTPS. The database can be any PostgreSQL 17 (a managed one such as Neon is fine;
   put its address in `DATABASE_URL`). Instead of `npm run worker` you can have a scheduler call
   `POST /api/cron` every minute with the header `Authorization: Bearer <CRON_SECRET>`.
   Serverless hosting such as Vercel needs cloud photo storage first (not built yet).
   Set `TRUSTED_PROXY_HOPS` to the number of proxies in front of the site that add the visitor's
   address to `X-Forwarded-For` (1 for nginx or Caddy alone, the default; 2 with a CDN in front),
   so the limits on sign-in codes and forms count real visitors. Your proxy must add that header
   (nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`) and accept uploads up to
   10 MB (nginx's default is 1 MB: `client_max_body_size 11m;`).
9. **Backups:** back up the database every day and the `storage/` folder (customer photos,
   invoices). Test a restore once.

## Updating the live site

After the first setup, never run `npx prisma db seed` on the live shop (it refuses anyway once the
sample content has been removed). To put new code live:

```
git pull                 the new code
npm ci                   the exact package versions in package-lock.json
npm run db:migrate       applies new database changes only: no sample data, nothing reset
npm run build
                         then restart `npm start` and `npm run worker` (systemd, pm2, …)
```

Back up the database first. `npm run db:migrate` is the same step `npm run setup` and `npm run dev`
take; it never empties or resets anything.

## Removing everything

Stop the app (Ctrl+C), then delete this folder. The database, photos, packages and the test
browser are all inside it. A few small items that tools created outside the folder are listed in
`docs/project-log.md`, section 1, with how to remove each.
