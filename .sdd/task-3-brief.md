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

