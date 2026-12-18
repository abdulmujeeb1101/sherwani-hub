# Sherwani Hub website — design

- **Date:** 2026-11-28
- **Status:** draft v2 (reviewer's questions answered), waiting for approval
- **Folder:** `C:\Users\abdul.mohd\Desktop\sherwani-hub` (no git: nothing is committed or pushed)

---

## 1. What this is and why

Sherwani Hub is a menswear shop that **stitches every outfit to order**: sherwanis, Indo-western,
bandhgala/Jodhpuri suits, kurta sets, Nehru jackets and suits. It keeps **no ready-made stock** and
does **not rent**. The owner wants a website that does what big ethnic-wear brands and online
made-to-measure tailors do, plus extras none of them have. The look must be **emerald green and
royal**.

Most custom orders today close on WhatsApp or in the shop. So the site must:

1. Look premium and show the shop's work.
2. Turn visitors into designs, measurement visits, quotes and paid advances.
3. Keep each customer updated from order to delivery.
4. Give the shop **one system** for website orders and walk-in orders.

**Success:** on a laptop, `npm run setup` then `npm run dev` gives a working site where a customer can
design a sherwani, log in with an OTP, pay an advance (test mode) and follow the order. Staff move the
order through every stage in the admin. The customer sees each stage and gets a message for it
(test outbox).

## 2. Goals, non-goals, anti-goals

**Goals**
- The full storefront, admin and extras in section 5, working locally end to end.
- Every outside service has real integration code **and** a free local stand-in. Switching between
  them needs only environment variables.
- Core rules (prices, GST, deadlines, stages, measurements, discounts) are pure functions with tests.
- Code a beginner can read: one app, plain folders, short comments where the code isn't obvious, a
  README and an architecture note.

**Non-goals (not now)**
- Ready-made stock, rentals, womenswear, 3D designer, Hindi.
- Deploying to the internet, or opening real provider accounts.
- Mobile apps, POS hardware, accounting/ERP, more than one branch.

**Anti-goals (count as failure even if the site "works")**
- Any price or total trusted from the browser. The server recomputes everything.
- Card details touching our server.
- Sample reviews or content that could pass as real. All seed content is labelled "Sample" and
  removable in one click.
- Tailors seeing customer phone numbers, addresses or payments.
- Customer photos (try-on, bride match) uploaded to our server while the in-browser stand-ins are used.
- Any git commit or push.

## 3. Constraints

- **Machine:** Windows 11, Node 26, npm. No Docker, no git. **Everything for this project stays
  inside the project folder** (7.1). Nothing is installed or removed without the user's OK
  (section 13).
- **Stack:** Next.js 16 (App Router), React 19, TypeScript 5.9 (strict), Tailwind CSS 4, ESLint 9,
  Prisma 7.10 with PostgreSQL 17, Zod 4. TypeScript 7, ESLint 10 and the Prisma 8 release candidate
  are too new for the other tools. Next 16 and Prisma 7 changed a lot (`proxy.ts` replaces `middleware.ts`;
  `params` and `cookies()` are async; Prisma 7 needs a driver adapter and `prisma.config.ts`). Check
  current docs (Context7) before writing code; don't rely on memory.
- **India:** prices in ₹, shown including GST. Customers are phone-first and WhatsApp-first. Pages
  required by the DPDP Act and the Consumer Protection (E-Commerce) Rules.
- **Money** is stored as whole paise (integers). **Times** are stored in UTC and shown in Asia/Kolkata.
- Scaffold by hand. `create-next-app` writes settings outside the folder, so it isn't used. Never
  run `git init`.

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **Chosen** | **One Next.js app** (storefront + admin + API), Prisma + PostgreSQL | One thing to run, and every custom flow is plain code. We write the admin screens ourselves. |
| B | Next.js + Payload CMS admin | Ready-made admin (forms, uploads, roles), so less code. But one more framework, and its dev schema sync asks questions interactively. |
| C | Next.js + Medusa | Ready-made cart, checkout and discounts. But a second server, Redis and Medusa's own concepts, and the tailoring flows (most of this site) are still custom. |

The user picked the first one on 2026-11-28. Most of the features are custom tailoring flows, and
one app is easiest to run and maintain.

## 5. Features

### 5.1 Styles and collections

A **style** is a ready design that the customer starts from. It has: a name, garment type, occasions,
description, **stitching price** (labour + trims, including GST), default fabric, default options,
making days, photos, featured flag and SEO fields.

- **Garment types:** Sherwani, Indo-western, Bandhgala (Jodhpuri), Kurta set, Nehru jacket, Suit.
- **Occasions:** wedding, reception, sangeet, mehendi, haldi, Eid, festive, party.
- **Collections:** by garment type and by occasion.
- **Filters:** garment type, occasion, colour family, fabric type, embroidery level, price.
- **Sort:** featured, price, newest.
- **Style page:**
  - Photo gallery with zoom. If there are no photos, the drawn preview (5.2) is shown instead.
  - "From ₹X" price (stitching + default fabric + default options).
  - Making time, fabric and embroidery details.
  - "Complete the look" add-ons, reviews, and a short FAQ.
  - Buttons: **Customise this style**, **Book a visit**, **Ask on WhatsApp**, **Share on WhatsApp**,
    **Wishlist**.
- **Search** across styles, fabrics and blog posts. It uses Postgres full-text search, plus typo
  matching done in the app (the catalogue is small), so no database extension is needed.

### 5.2 Design studio (the heart of the site)

Step by step. The steps and choices are data in the database, so staff can edit names and prices.

1. **Fabric:** pick from the shop's fabric library, or choose "I'll bring my own fabric", which
   charges stitching only.
2. **Collar / neck:** band, high band, shawl lapel, notch lapel, peak lapel (only the ones valid for
   that garment type).
3. **Length:** e.g. knee, below knee, calf, ankle.
4. **Closure and buttons:** concealed placket or visible buttons; buttons in gold metal, antique
   brass, pearl, kundan stone or self-fabric.
5. **Embroidery:**
   - Level: none, minimal, medium, heavy, all-over.
   - Type: zardosi, resham, mirror, sequins, dabka, aari, chikankari.
   - Colour: gold, silver, tone-on-tone, multi.
   - Placement: collar, cuffs, placket, chest panel, borders.
6. **Bottom wear:** churidar, straight pajama, dhoti, patiala, trouser, breeches (as valid per type).
7. **Lining and fit:** cotton/satin/silk lining; slim, regular or relaxed fit.
8. **Add-ons:** safa, stole/dupatta, mojari, mala, brooch/kalgi, pocket square.
9. **Monogram:** initials stitched inside.
10. **Notes and reference photos.**

The studio also has:
- **A live drawn preview.** An SVG front view on a faceless dress form. It changes with fabric colour
  and texture, collar, length, buttons, embroidery placement, bottom wear and add-ons.
- **A live price**, checked by the server.
- **A deadline badge** once an event date is entered (5.13).
- **Save, share and WhatsApp:** save the design to the account, share a read-only link, or send it
  on WhatsApp.

```
┌──────────────────────────────────────────────────────────────────┐
│  DESIGN YOUR SHERWANI            Step 5 of 10 · Embroidery       │
├───────────────────────────┬──────────────────────────────────────┤
│        ╭───────╮          │  Level:  ○None ○Minimal ●Medium ○Heavy│
│        │  arch │          │  Type:   [Zardosi ▾]  Colour: [Gold ▾]│
│     drawn preview         │  Where:  ☑Collar ☑Cuffs ☑Placket ☐Chest│
│   (updates live)          │                                      │
│        ╰───────╯          │  ── Price ───────────────────────────│
│  [Front]  [Try on me]     │  Stitching  ₹14,000   Fabric ₹7,950  │
│                           │  Embroidery ₹4,500    Total ₹26,450  │
│                           │  Ready by: ● Safe for 14 Feb         │
├───────────────────────────┴──────────────────────────────────────┤
│  ◀ Back        Save design   Share on WhatsApp        Next ▶     │
└──────────────────────────────────────────────────────────────────┘
```

### 5.3 Measurements

**Fields (stored in cm, shown in inches or cm):**
- **Upper body:** neck, chest, stomach, seat/hip, shoulder width, sleeve length, armhole, bicep,
  wrist, garment length.
- **Lower body:** waist, seat, thigh, knee, calf, bottom opening, outseam, inseam, rise.
- **Other:** height, weight, head circumference (for the safa), foot size (for mojari).
- **Body notes:** shoulder slope, posture, belly; fit preference.

**Five ways to give measurements:**
1. Enter them yourself, with a guide: a diagram and steps per field, plus a video slot per field.
2. Pick a standard size (S to 3XL, from a chart). The tailor adjusts at the trial.
3. Estimate from height, weight and build. This stands in for "measurements from photos" and is
   always labelled *Estimate — confirmed at trial*.
4. Book a measurement visit, at the shop or at home.
5. Courier a garment that fits well (instructions only).

**Profiles:** an account can keep many measurement profiles ("Me", "Father", "Brother"). Each order
item keeps **its own copy** of the measurements and the design, so editing a profile later doesn't
change past orders. The item itself can still change until cutting (5.7). Staff can mark a profile "measured at shop".

**Measurement status on each order item:** `PENDING` (visit booked, or garment on its way),
`STANDARD_SIZE`, `ESTIMATE` or `CONFIRMED`. **Cutting can't start until it is `CONFIRMED`.** Staff
confirm it after measuring at the shop or at the trial. Confirming can change the price (through the
size factor); see 5.7.

**Fit promise:** free alterations within N days of delivery (a setting).

### 5.4 Quote from a reference photo

1. The customer uploads up to 5 photos, with notes, a budget range and the event date.
2. Staff reply with a price, making days and a note.
3. The customer accepts the quote (valid for N days). It becomes a cart item at the quoted price and
   goes through checkout.

### 5.5 Appointments

- **At the shop:** consultation, measurement, trial, pickup.
- **Video consultation:** a free Jitsi Meet link is generated, so no account is needed.
- **Home visit:** shop's city only, with a fee.
- **Slots** come from the weekly hours, slot length, people per slot and blocked dates.
- **Booking** needs an OTP-checked phone number. The customer gets a confirmation, plus a reminder
  24 hours before (WhatsApp, or SMS as fallback).
- **Staff side:**
  - A day or week view.
  - Statuses: booked, done, no-show, cancelled.
  - Reschedule an appointment.
  - Trial and pickup appointments link to an order.

### 5.6 Cart, checkout and payments

**Cart** holds design items, accepted quotes, gift cards and swatch kits. The server recomputes all
prices on every change.

**Checkout:**
1. Phone + OTP. This creates the account or logs in, so no password is needed.
2. Contact details and delivery: pickup at the shop, courier in India, or courier abroad.
3. Event date. The deadline check runs here; if the date is tight, a rush option is offered.
4. Review: full price breakdown with GST and discounts.
5. Pay the **advance** (default 50%, a setting). Swatch kits and gift cards are paid in full.

**Discounts:**
- **Coupons:** percent or flat, minimum order, start/end dates, usage limits, first-order-only.
- **Automatic group discount** (5.8).
- **Loyalty points and referral credit** (5.9).
- A **gift card** counts as a payment method, not a discount, and can cover part of a payment.

**Payments:**
- **Razorpay:** UPI, cards, net banking, wallets, EMI, and international cards.
- **Stand-in:** a "Test payment" page with Success and Fail buttons. It runs the exact same
  confirmation code as Razorpay.
- **Balance:** paid from the order page, or through a payment link sent on WhatsApp when the order is
  ready.
- **Offline payments** (cash, or UPI/card at the counter) are recorded by staff.

**Currency:** prices are in ₹. Visitors can view rough USD, GBP, AED, CAD or EUR prices using rates
staff set. They are **always charged in ₹**, and the site says so.

**Cancellation and refunds:** rules come from settings. Default: free cancellation before cutting
starts; after that, the advance is kept. Staff record refunds; in real mode this calls the Razorpay
refund API.

**Documents:** a **receipt** for each payment, and a **GST tax invoice** when the order is delivered.
Invoices are numbered per financial year, e.g. `SH/2026-27/0001`. Both are printable HTML pages
("Save as PDF").

**GST (all values are settings; the shop's CA must confirm them):**
- GST registered yes/no, plus the GSTIN. Shown prices always include GST.
- Each order item becomes **tax lines**, one per piece. Each line has a **tax class** and an HSN/SAC
  code:

  | Tax class | Used for | Default rate |
  |---|---|---|
  | Apparel | the outfit (garment + its bottom wear, with embroidery, options and rush fee); fabric add-ons (safa, stole, pocket square) | 5% up to ₹2,500 per piece, 18% above |
  | Footwear | mojari | 5% up to ₹2,500 per pair, 18% above |
  | Jewellery | mala, brooch, kalgi | 3% |
  | Tailoring service | stitching only (customer's own fabric) | 5% |
  | Service fee | home visit, swatch kit | 18% |
  | Shipping | delivery charge | 18% |

- By default an outfit (e.g. kurta + pajama) is **one piece**. A setting lets the CA split sets into
  separate pieces (a top/bottom share per garment type).
- The invoice lists each piece: HSN/SAC, taxable value, rate, tax.
- CGST + SGST when the delivery state is the shop's state; IGST otherwise. Orders shipped abroad get
  IGST by default; a setting marks them as zero-rated exports (LUT).
- Discounts reduce each piece's taxable value in proportion.
- Gift cards carry no GST when sold; tax applies when they are spent.

### 5.7 Orders and production tracking

**Item stages** (one order can have several items, e.g. groom + father):

```
NEW → FABRIC_READY → CUTTING → EMBROIDERY* → STITCHING → TRIAL_READY ⇄ ALTERATIONS → FINISHING → READY → DELIVERED
                                (* skipped when there is no embroidery)
```

- Staff move an item forward one step. EMBROIDERY is skipped when there is none. TRIAL_READY and
  ALTERATIONS can repeat.
- Owner and sales can move an item back one step, with a reason.
- An item can't be dispatched or delivered while the order has a balance due. The owner can override
  this with a note.
- **Order status** follows from its items and payments: `PENDING_PAYMENT → CONFIRMED (advance paid)
  → IN_PRODUCTION → READY → DISPATCHED / READY_FOR_PICKUP → DELIVERED → COMPLETED`, plus
  `CANCELLED`.
- **Every stage change** records who, when, a note and optional photos/videos, and whether the
  customer can see it.
- **Customer tracker:**
  - A timeline with friendly labels ("Your sherwani is being embroidered").
  - Stage photos ("watch it being made").
  - Trial date, event date, and the courier tracking link.
- **Messages:** a WhatsApp message goes out at each customer-visible stage. "Trial ready" includes a
  link to book the trial. "Ready" includes a link to pay the balance.
- **Guests** can track an order with the order number plus an OTP to the order's phone.

**Changing an order after the advance: allowed until cutting** (the user decided this on 2026-11-28):
- **Until an item reaches CUTTING:** the customer (from their account) or staff can change its
  design, add-ons and measurements. The server recomputes the price (lines, GST, discounts).
- **From CUTTING on:** only staff can change it, and only by adding paid extras (e.g. more
  embroidery agreed at the trial).
- **Discounts on a changed order:** percentage coupons and group discounts re-apply to the new
  total. Flat coupons and redeemed points stay as they were.
- **Price goes up:** the difference is added to the balance, and the customer is told.
- **Price drops below what's already paid:** the extra becomes **store credit** by default. The
  owner can refund it instead.
- **Manual price changes:** the owner can change any price; sales staff can give up to 10% off (a
  setting). Both need a reason.
- **History:** every change is kept (who, when, before/after, price difference, reason) and shown
  on the order page.

**Alterations after delivery (tracked):**
- An **alteration job** links to a delivered item. The customer requests it from their account
  within the alteration window, or staff create one at the counter.
- **Steps:** REQUESTED → IN_PROGRESS → READY → DONE.
- **Workload:** alteration jobs show on the production board, and each counts as 0.25 of an item
  (a setting) in the deadline check.
- **Price:** free within the window. After that, staff set a price, and the customer pays and gets
  a receipt.
- An order is **COMPLETED** when every item is delivered and it is fully paid. Alterations don't
  reopen it. Loyalty and referral points are added at COMPLETED.

### 5.8 Wedding party (group orders)

1. **The organizer creates a group:** name, wedding date, events, a colour theme (from fabric
   colours), allowed styles, and payment mode (**organizer pays all** or **each pays own**).
2. **Members are invited** with a link shared on WhatsApp. The member page shows the theme. Each
   member picks a style or variant from the allowed list, adds measurements and leaves a note.
3. **The organizer board** shows each member's status: invited, details done, ordered.
4. **Payment:**
   - Organizer mode: one order with every member's item.
   - Split mode: each member checks out their own item. All the orders link to the group.
5. **Group discount tiers** are a setting (default: 4+ ready members 5%, 8+ ready members 10%). A
   member is "ready" once they have a design and measurements. The tier is applied automatically at
   each checkout.
6. **Event planner:** outfits per event (haldi, mehendi, sangeet, wedding, reception) for the groom.

### 5.9 Customer account

- **Overview:** orders, receipts/invoices, measurement profiles, saved designs, addresses, wishlist,
  wedding groups.
- **Rewards:**
  - 1 point per ₹100 paid (a setting). 1 point = ₹1 off, up to 10% of an order.
  - Points are added when an order is completed.
- **Referral:**
  - Each customer has a referral code and link.
  - The new customer gets ₹X off their first order.
  - The referrer gets Y points when that order completes.
- **Privacy:**
  - Marketing consent switches (WhatsApp, email).
  - "Download my data" (JSON).
  - "Delete my account": personal data is anonymised. Invoices are kept because the law requires it.

### 5.10 Content, trust and support

**Home page:**

```
┌────────────────────────────────────────────────────────────────────┐
│ ▓ emerald bar: Free alterations within 15 days · Book a visit  ₹ ▾ │
│ SHERWANI HUB (gold)   Collections Studio Fabrics Real Grooms Visit │
│                                                    🔍  ♡  👤  🛍   │
├────────────────────────────────────────────────────────────────────┤
│ ▓▓ deep emerald + faint gold jaali ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │
│   Crafted for your                          ╭──────╮              │
│   royal day                                 │ arch │ sherwani     │
│   [Design your sherwani]  [Book a visit]    │ frame│              │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓╰──────╯▓▓▓▓▓▓▓▓▓▓▓▓▓ │
│ Made to measure · Ready in 3–4 weeks · Trial before delivery       │
├────────────────────────────────────────────────────────────────────┤
│ Shop by occasion:  (Wedding) (Reception) (Sangeet) (Haldi) (Eid)   │
│ How it works: Choose → Customise → Measure → Trial → Delivered     │
│ Featured styles  ▢ ▢ ▢ ▢                                           │
│ AI stylist · Design from words · Match with the bride              │
│ Wedding party: dress the whole family                              │
│ Real grooms gallery · Reviews                                      │
│ Visit the shop: map · hours · WhatsApp                             │
├────────────────────────────────────────────────────────────────────┤
│ ▓ emerald footer: links · policies · grievance officer · contact   │
└────────────────────────────────────────────────────────────────────┘
```

- **About:** the shop's story and its karigars (craftsmen).
- **Real grooms gallery:** photos only with a "customer consent recorded" tick.
- **Reviews:**
  - Only customers with a delivered order can post one. Photos are allowed.
  - Staff approve or hide them.
  - Sample reviews show a "Sample" badge.
- **Blog:** Markdown posts, e.g. "What to wear for sangeet".
- **FAQ:** editable by staff.
- **Contact:** Google Maps embed (no key needed), hours, phone, WhatsApp, and a contact form that
  creates an enquiry.
- **Policy pages:** privacy, terms, shipping, returns & alterations, cancellation & refund,
  grievance officer.
- **Always visible:** a floating WhatsApp button, and an analytics consent banner.

### 5.11 Marketing and SEO

- **Page data:** metadata and Open Graph on every page.
- **JSON-LD** (structured data for Google): `ClothingStore`/`LocalBusiness`, `Product` (with the
  "from" price), `BreadcrumbList`, `FAQPage`, `Article`.
- **Feeds:** `sitemap.xml`, `robots.txt`, and `/feeds/google.xml` for Google Merchant Center and the
  Meta catalogue.
- **Analytics:** GA4, Meta Pixel and Microsoft Clarity load **only after consent** and only if their
  IDs are set.
- **Messages to customers:** an abandoned-cart reminder after 24 hours, and staff broadcasts (festive
  offers). Both go only to customers who opted in.
- **UTM source** is saved on each order.

### 5.12 Admin (staff)

**Roles:**

| Role | Can do |
|---|---|
| Owner | Everything, including staff, settings, reports, refunds, overrides, "remove sample content". |
| Sales | Orders, walk-in orders, quotes, appointments, customers, groups, messages, reviews, content. Records payments; cannot refund or change settings. |
| Tailor | Production board and item pages only: design, measurements, fabric, due/trial dates, notes, photos. Sees only the customer's first name and the order number. |

**Screens:**
- **Dashboard:** today's appointments, items due this week, late items, pending balances, new
  quotes and enquiries.
- **Orders:** list with filters. Order page: items, design and measurements (with change history), payments, stage
  timeline. From there staff assign a tailor, record a payment, send a balance link, add tracking,
  cancel/refund, and print documents.
- **Job card:** A5 print with the drawn preview, design spec, measurements, fabric, due and trial
  dates, notes, reference photos, and a **QR code** that opens the item page on a phone.
- **Production board:** columns by stage, filter by tailor, colours by due date.
  - **Tailor phone page** (the QR target): change stage, add a photo.
- **Walk-in order:** the same studio and price rules, with an offline advance payment.
- **Catalogue and content:**
  - Quotes, appointments (day/week).
  - Customers (profiles, orders, notes), wedding groups.
  - Styles, fabrics (stock in metres, low-stock alert), studio options and prices.
  - Coupons, gift cards, swatch requests.
  - Reviews, gallery, blog, FAQ.
- **Messages:** the outbox (every WhatsApp/SMS/email, its status, resend) and the broadcast composer.
- **Reports:** sales by month, payments received, pending balances, items by stage and late items,
  top styles, average days per stage, how many quotes became orders.
- **Settings (each with defaults):**
  - Shop details, hours, advance %, GST.
  - Shipping rates by zone, currency rates.
  - Alteration window, cancellation rules.
  - Making days and capacity, rush %, loyalty, group tiers.
  - Status of each integration (read-only).
- **Staff:** users and roles; 2-step login (TOTP).
- **Audit log** of staff actions.

### 5.13 Extras

1. **AI stylist** (chat widget + page). Uses an LLM adapter: `rules` (default, works offline),
   `anthropic`, or `openai_compatible` (works with free providers and local models).
   - It knows the catalogue and shop policies, and suggests styles with links.
   - It reads order status only for the logged-in customer's own orders.
   - Rate limited. Personal data is never sent to the LLM. Chats are deleted after 30 days.
2. **Design from words:** "maroon velvet sherwani with gold zardosi for a winter wedding" → studio
   choices (via LLM, or a built-in keyword parser) → the studio opens with those choices.
3. **Virtual try-on preview:** runs in the browser. The customer's photo gets the drawn outfit laid
   over it, which they can drag and scale. Nothing is uploaded. There's a slot to plug in a real
   try-on API later.
4. **Measurement estimate:** from height, weight and build (5.3). There's a slot to plug in a real
   body-scan API later.
5. **Match with the bride:** runs in the browser.
   - Takes the main colours from a photo of the bride's outfit.
   - Applies colour-harmony rules (complementary, analogous, tone-on-tone, safe ivory/gold).
   - Picks the nearest shop fabrics and shows previews.
   - Nothing is uploaded.
6. **Watch it being made:** stage photos and videos on the tracker (5.7).
7. **Deadline check**, shown in the studio, at checkout and in the admin:
   ```
   makingDays  = garmentType.baseDays + embroideryLevel.extraDays   (rush: × (1 − rushReduction))
   backlogDays = max(0, ceil((activeItems − capacityItems) / itemsPerDay))
   readyDate   = today + backlogDays + makingDays + trialBufferDays
   neededBy    = eventDate − safetyDays − (courier ? shippingDays : 0)
   SAFE          if readyDate ≤ neededBy − 3 days
   TIGHT         if readyDate ≤ neededBy        → offer rush (+rush %)
   NOT_POSSIBLE  otherwise                      → suggest lighter embroidery or calling the shop
   ```
   All numbers are settings with sensible defaults (e.g. sherwani 18 days, heavy embroidery +7).
8. **Swatch kit:** up to 6 fabric swatches by courier for a flat fee. The fee comes back as a coupon
   for the next order. Then the customer can book a video consultation.
9. **Gift cards:** buy one for any ₹ amount. The code goes out by WhatsApp/email. It can be redeemed
   at checkout across several orders until the balance runs out.

**Pricing formula** (server side, integer paise, each line rounded to the rupee):
```
fabricCost = shopFabric ? pricePerMetre × metres(garmentType, length) × sizeFactor : 0
line       = stitchingPrice + fabricCost + Σ option prices + Σ add-ons + rushFee
total      = Σ lines − discounts + shipping          (all including GST)
advanceDue = ceil(total × advance% ), to the rupee
```
Metres per garment type and the size factor (×1.15 above 44" chest) are settings.

## 6. Look and feel ("emerald and royal")

- **Colours:** deep emerald `#0B3D2E`, emerald `#0F6B4F`, antique gold `#B8913A`, light gold
  `#E6C877`, ivory `#FBF7EE`, cream `#F3EAD7`, ink `#1E1B16`. Maroon `#7A1F2B` only as a rare accent.
- **Contrast:** gold is for accents and large text on emerald. Body text is ink on ivory, or ivory
  on emerald, and passes WCAG AA.
- **Fonts:** Cinzel for the logo and small-caps labels, Cormorant Garamond for headings, Manrope for
  body text (via `next/font`).
- **Motifs:** Mughal arch frames on hero images and cards; a faint gold jaali lattice on emerald
  sections; thin gold dividers with a small diamond in the middle; paisley/buta icons.
- **Motion:** gentle fades only, and none when the user prefers reduced motion.
- **Theme:** light only.
- **Admin:** same palette, plainer (ivory pages, emerald sidebar), dense tables, big tap targets on
  the tailor phone page.
- **Mobile-first.**
- **Lighthouse targets** (local, mobile): performance ≥ 85, accessibility ≥ 95, SEO ≥ 95.

## 7. Architecture

```
sherwani-hub/
  docs/                 design.md, plan.md, architecture.md
  .npmrc                keeps npm's download cache inside .cache/npm
  .cache/               npm cache, Playwright's test browser
  .data/postgres/       the local database files
  storage/              uploaded photos (public/ and private/)
  .env.example          every setting below, with comments
  prisma/               schema.prisma, migrations/, seed.ts
  prisma.config.ts
  proxy.ts              redirects only (e.g. /admin → /admin/login); real checks happen on the server
  src/app/(shop)/…      storefront pages
  src/app/admin/…       staff pages
  src/app/api/…         webhooks, uploads, files, feeds, stylist chat, cron
  src/components/       ui/, shop/, admin/, garment/ (the SVG outfit renderer)
  src/lib/domain/       pure rules: pricing, gst, deadline, stages, measurements, discounts, colour, design-parser
  src/lib/data/         database queries (Prisma), one file per area
  src/lib/integrations/ payments, whatsapp, sms, email, shipping, llm, storage — each: interface + real + stand-in
  src/lib/auth/         sessions, OTP, staff login, permissions
  scripts/dev.ts        starts the database, the site and the worker together; stops them on Ctrl+C
  scripts/worker.ts     sends queued messages, reminders, abandoned carts, late-item alerts, cleanup
  tests/unit, tests/integration, e2e/
```

**Request flow:** page or form → server action / route handler (Zod check + permission check) →
domain functions (pure) + data functions (Prisma) → integrations. Messages are written to an
**outbox** table, and the worker sends them (stand-in: marked sent and shown in the admin outbox).

**Settings by environment variable** (stand-in is the default):

| Variable | Values |
|---|---|
| `PAYMENTS_PROVIDER` | `test` \| `razorpay` (+ key id, key secret, webhook secret) |
| `WHATSAPP_PROVIDER` | `test` \| `meta` (Cloud API token, phone number id) |
| `SMS_PROVIDER` | `test` \| `msg91` (auth key, template id) |
| `EMAIL_PROVIDER` | `test` \| `smtp` (+ `SMTP_URL`) |
| `SHIPPING_PROVIDER` | `manual` \| `shiprocket` |
| `LLM_PROVIDER` | `rules` \| `anthropic` \| `openai_compatible` (+ key, model, base URL) |
| `STORAGE_PROVIDER` | `local` (a cloud adapter can be added later) |
| `NEXT_PUBLIC_GA_ID`, `…META_PIXEL_ID`, `…CLARITY_ID` | empty = off |
| `SESSION_SECRET`, `OTP_PEPPER`, `CRON_SECRET` | generated by `npm run setup` |

In production the app **refuses to start** with `test` payments or `test` SMS. In development, OTPs
are shown in the admin outbox and in a dev-only toast.

### 7.1 Everything in one folder

All files for this project stay inside `Desktop\sherwani-hub`:

| What | Where |
|---|---|
| Code, docs, settings | the folder itself |
| npm packages, including the Postgres program | `node_modules\` |
| npm's download cache | `.cache\npm\` (set in `.npmrc`) |
| Playwright's test browser | `.cache\ms-playwright\` (`PLAYWRIGHT_BROWSERS_PATH`) |
| Database files | `.data\postgres\` (Postgres runs from `node_modules`, localhost only, port 5434) |
| Uploaded photos | `storage\` |
| Build output | `.next\` |

- **No Docker:** the database comes from the `embedded-postgres` npm package (real PostgreSQL 17).
  Tests use a second database on the same local server.
- **No Mailpit:** in test mode, emails go to the admin outbox like WhatsApp and SMS.
- **Telemetry off:** Next.js telemetry is switched off (`NEXT_TELEMETRY_DISABLED=1`).
- **One command:** `npm run dev` starts the database, the site and the worker together.
- **To remove everything:** stop the app and delete the folder. Copy the code somewhere first if you
  want to keep it.

**Security:**
- **Prices:** the server recomputes them; client prices are ignored.
- **Input:** every input is checked with Zod.
- **Sessions:**
  - Random 32-byte tokens, stored hashed. httpOnly cookies (Secure in production).
  - SameSite Lax for customers, Strict for admin. Expiry, and logout deletes the session.
- **Staff passwords:** bcrypt; TOTP required for the owner in production.
- **Rate limits** on OTP send/verify, staff login, chat, and the quote/contact forms (stored in a
  database table).
- **Access:**
  - Every action checks permission (`requireCustomer()`, `requireStaff(role)`). `proxy.ts` only
    redirects.
  - Customers can read only their own orders, profiles and files. Tailor views hide contact and
    payment data.
- **Uploads:**
  - The file type is checked from its contents, max 10 MB.
  - Images are re-encoded with `sharp`, which strips EXIF/GPS data.
  - Private files are served only to their owner or staff.
- **Razorpay:**
  - Checkout signatures and webhook HMACs are verified.
  - Webhooks are handled idempotently (the payment id is unique).
  - Amounts are checked against our own record.
- **Security headers:** CSP (allowing Razorpay and the enabled analytics), HSTS in production,
  `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy.
- **Privacy:** audit log of staff actions, consent records, data export/delete.

**Tests:**
- **Unit (Vitest):** pricing, GST split, deadline, stage transitions, measurement estimate and sizes,
  coupons/points/group tiers, colour harmony, the design-from-words parser, phone formatting.
- **Integration:** against a separate test database: OTP login, checkout → test payment → order
  confirmed, webhook idempotency, quote → order, group split payments, permissions (a tailor can't
  read a phone number).
- **E2E (Playwright):** design → OTP → checkout → test payment → admin moves stages → the customer
  tracker shows them and the outbox has the messages.
- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` all pass.

## 8. Main tables

Money fields are integer paise. Design and measurement snapshots are JSON checked by Zod.

- **People and access:**
  - `StaffUser` (role, password hash, TOTP).
  - `Customer` (phone E.164 unique, name, email, referral code, opt-ins).
  - `Session`, `OtpCode`, `RateLimit`, `ConsentRecord`, `AuditLog`.
- **Catalogue:**
  - `Style` (+ `StyleImage`), `Fabric` (type, colour hex, texture, ₹/m, stock m, garment types).
  - `OptionGroup` / `OptionValue` (price, extra days, render key, garment types).
  - `File` (public/private, owner).
- **Customer data:** `Address`, `MeasurementProfile` (values JSON, source, verified), `SavedDesign`
  (config JSON, share token), `WishlistItem`.
- **Buying:**
  - `Cart` / `CartItem` (design, quote, gift card, swatch kit).
  - `Order` (number, status, payment status, fulfilment, address snapshot, event date, deadline
    status, totals, group, source, UTM).
  - `OrderItem` (design + measurements as recorded, measurement status, person name, price
    breakdown, stage, tailor, due and trial dates).
  - `OrderLine` (one per piece: tax class, HSN/SAC, taxable value, rate, tax).
  - `StageEvent` (+ photos), `ItemChange` (change history), `AlterationJob`.
  - `CreditLedger` (store credit).
  - `Payment` (purpose, method, amount, status, provider ids, idempotency key), `Refund`.
  - `Invoice` + `InvoiceCounter` (per financial year).
- **Services:** `Appointment`, `BlockedDate`, `Quote` (+ files), `WeddingGroup`, `GroupMember`,
  `SwatchRequest`.
- **Discounts and rewards:** `Coupon` + `CouponRedemption`, `GiftCard` + `GiftCardTxn`,
  `LoyaltyLedger`.
- **Content:** `Review` (status, `isSample`), `GalleryItem` (consent, `isSample`), `BlogPost`,
  `FaqItem`, `Enquiry`.
- **Messaging:** `Notification` (the outbox), `Broadcast`, `ChatSession` / `ChatMessage`.
- **Settings:** `Setting` (key → JSON, each key with its own Zod schema and default).

## 9. Messages (WhatsApp first; SMS for OTP; email if an address is given)

- **Login and tracking:** OTP.
- **Orders:** order confirmed (advance received); each customer-visible stage; trial ready (+ book
  link); ready (+ balance link); dispatched (+ tracking); delivered (+ review request + alteration
  window).
- **Appointments:** booked, reminder.
- **Other:** quote ready, group invite, gift card received, swatch kit dispatched, abandoned cart
  (opted-in only), broadcast (opted-in only).
- **Staff:** late-item alert to the owner.

Templates live in code with named variables. The outbox stores the exact rendered text.

## 10. Demo (seed) data — all labelled "Sample"

- **Shop:** placeholder details (address, phone, GSTIN) to replace in Settings.
- **Catalogue:** about 20 styles across the 6 garment types; about 30 fabrics; every studio option
  with a price.
- **Staff:** 3 accounts (owner, sales, tailor); the seed prints their passwords.
- **Customers and orders:** a few customers with orders at different stages (so the dashboards have
  data), one wedding group, one quote, upcoming appointments.
- **Content:** sample reviews (with a "Sample" badge), 3 blog posts, about 10 FAQs, gallery images
  drawn by the renderer.
- The owner's **"Remove sample content"** button deletes all of it.

## 11. Left to the builder

- Small libraries (QR codes, TOTP, SMTP client, colour maths). Exact page copy. Exact seed names and
  prices.
- The SVG artwork details and component structure.
- The search SQL.
- How the worker schedules itself (a polling loop is fine).
- How far to split work across helpers, as long as the tests and checks in section 7 pass.

## 12. Calls I made (the user didn't decide these — check them)

1. **Fabric:** shop fabric **or** the customer's own fabric (stitching-only price).
2. **Advance:** 50% by default; balance before delivery. Free cancellation until cutting starts.
3. **GST structure:** a tax line per piece with tax classes (5.6). An outfit is one piece by
   default. Exports get IGST by default. The shop's CA must confirm all rates and codes.
4. **Alterations:** tracked as their own job. Free within the window; paid after it.
5. **Order changes:** when a price drops, the difference becomes store credit by default (the owner
   can refund instead). Sales staff can give up to 10% off.
6. **Currency:** always charged in ₹; other currencies are display estimates.
7. **Login:** phone OTP for customers (no passwords); email + password + 2-step for staff.
8. **Roles:** owner, sales, tailor. Tailors can't see contact or payment details.
9. **Language and theme:** English only, light theme only.
10. **Free services:** Jitsi for video consultations; plain Google Maps embed (no API key).
11. **Privacy:** try-on and bride match run in the browser, so photos never leave the device.
12. **Sample content** is clearly labelled and removable with one button.
13. **One folder:** no Docker. Postgres comes from an npm package and runs on localhost:5434. In
    test mode, emails go to the admin outbox.
14. **Scaffold by hand:** no `create-next-app`, because it writes settings outside the folder.

## 13. What gets installed (needs the user's OK)

Everything goes into `node_modules\` inside the project folder, except Playwright's browser, which
goes into `.cache\`. Versions are pinned:

| Package | Version | Why |
|---|---|---|
| next, react, react-dom | 16.4.6, 19.3.1, 19.3.1 | the website framework |
| @prisma/client, @prisma/adapter-pg, pg | 7.10.1, 7.10.1, 8.23.1 | talking to the database |
| zod | 4.6.7 | checking every input |
| bcryptjs, otpauth | 3.0.3, 9.6.0 | staff passwords, 2-step codes |
| qrcode | 1.5.4 | QR codes on job cards |
| nodemailer | 10.6.1 | sending email (when switched on) |
| sharp | 0.35.5 | resizing photos and removing their location data (Next.js uses it too) |
| react-markdown | 10.1.0 | blog posts |
| lucide-react | 1.83.0 | icons |
| @anthropic-ai/sdk *(optional)* | 1.14.0 | AI stylist, only if Claude is switched on |
| typescript, @types/node, @types/react, @types/react-dom, @types/pg, @types/qrcode | 5.9.3, 26.6.11, 19.3.3, 19.3.0, 8.23.1, 1.5.6 | type checking (dev only) |
| tailwindcss, @tailwindcss/postcss | 4.3.5, 4.3.5 | styling |
| prisma | 7.10.1 | database migration tool |
| embedded-postgres (+ Windows binaries, ~105 MB) | 17.12.0-beta.19 | runs PostgreSQL 17.12 from the project folder (the "beta" is the wrapper package's own naming) |
| tsx, dotenv | 4.23.15, 18.0.10 | running scripts, reading `.env` |
| eslint, eslint-config-next | 9.39.5, 16.4.6 | code checks |
| vitest, vite | 5.1.2, 8.4.0 | unit and integration tests |
| @playwright/test (+ Chromium, ~150–300 MB) | 1.65.1 | browser tests |

These pull in their own sub-packages, which is normal for npm, and all of them stay inside
`node_modules\`. Expected total: about 1–1.5 GB.

**Already outside the folder** (before the one-folder rule):
- My first version checks, and one look at `create-next-app`'s options, put package information
  in npm's usual cache (`C:\Users\abdul.mohd\AppData\Local\npm-cache`). Nothing was installed. It
  stays as it is unless the user asks.
- Docker Desktop is running because I started it. This project doesn't need it now.
