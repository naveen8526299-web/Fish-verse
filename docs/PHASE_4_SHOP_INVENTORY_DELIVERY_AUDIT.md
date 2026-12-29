# FissoFish — Phase 4: Shop, Inventory & Delivery Operations Audit

- **Date:** 2026-12-29 (IST)
- **Repository:** `https://github.com/naveen8526299-web/Fish-verse` (audited `HEAD = 5ac2389`, live site `https://fissofish.in`)
- **Mode:** Strictly **READ-ONLY** audit + ephemeral in-memory simulation tests. Zero production shop records modified, zero real customer notifications sent, zero live payments activated, zero code or deployment changes.
- **Executive Verdict:** **NOT READY** for unattended first-shop operations until confirmed **P0/P1 pricing, stock, state-transition, approval-sync, and Phase 2/3 security fixes** are applied.

---

## 1. Shop Onboarding Assessment

- **Registration flow (`POST /api/owner` `signup`, `POST /api/auth/otp` `owner_signup`):** Validates owner name, shop name, email uniqueness, 10-digit Indian mobile (`normalizeIndianMobile`), door/street/area/city/6-digit pincode, and **requires `locationConfirmed !== false` + valid pinned `lat`/`lng`** (NO Gandhipuram auto-default!). New shops start with `status: "pending"`, `isVerified: false`, `isDemo: false`.
- **Admin approval (`src/app/api/admin/shops/route.ts`):** Protected by `requireAdmin("shops", "update")` (AAL2 TOTP + audit log).
- **Bugs found:**
  1. **P1 — `suspended` Status Broken in Sync (`admin/shops/route.ts:11, 253`):** `syncRealShopsIntoOps()` maps `"suspended"` → **`"active"`** in `admin_ops_shops`, and `POST` `suspend` maps `"suspended"` → **`"pending"`** in `fv_marketplace_state.shops`.
  2. **P1 — `mark_demo` Does Not Hide Live Shop (`admin/shops/route.ts:247`):** `if (!nextDemo)` skips syncing `isDemo: true` back to `fv_marketplace_state.shops`, leaving a shop marked as demo LIVE on the customer storefront!
  3. **P2 — Approve Forces `isOpen: true` (`admin/shops/route.ts:255`):** Approving a shop sets `isOpen: true` even outside scheduled IST hours.
  4. **P2 — New `pending` Shops Initialize `isOpen: true` (`owner/route.ts:381`, `otp/route.ts:386`):** Safely masked by `computeShopAvailability()`, but misleading in raw DB rows.
  5. **P2 — `syncRealShopsIntoOps()` Sets Fake Default Rating `4.8` (`admin/shops/route.ts:21`, `admin-sync.ts:103`)** when `s.rating` is `0`.
  6. **P2 — Category Compliance Bypass (`marketplace/route.ts:2565-2572`):** `update_shop` lets owners self-add restricted `shopCategories` (bypassing signup filter in `owner/route.ts:331`).
  7. **P3 — No KYC / Document Upload Verification Gate** enforced inside `admin/shops` `approve` before flipping `status = 'active'`.

---

## 2. Partner Permission Assessment

- `requireOwnerForShop(state, targetShopId, allowedRoles)` consistently guards `update_product`, `edit_product`, `delete_product`, `duplicate_product`, `bulk_update_prices`, `create_offer`, `update_shop`, `set_shop_availability`, `update_operating_hours`, `update_slot_settings`, `update_product_slot_pricing`, `update_order_status`, `mark_ready_for_pickup`, `collect_balance`, and `delivery/{book,cancel,manual,status}`.
- Owners **cannot** self-approve `status`, set `isVerified`, or promote themselves to Admin (verified in Phase 2 `ISO-4`, `ISO-5`, `ISO-7`).
- **Residual gaps (from Phase 2):** Several mutating responses (`update_shop`, `verify_payment`, `save_sealed_parcel`, `add_wholesale_batch`, `save_delivery_settings`, `resolve_quality_claim`, `quote_bulk_inquiry`, `delivery/*`) still leak unfiltered arrays belonging to other shops.

---

## 3. Product Management Assessment

- Full lifecycle exists (`add_product`, `edit_product`, `delete_product`, `duplicate_product`, `bulk_update_prices`, `update_product_slot_pricing`) scoped to `auth.owner.shopId`.
- **Bugs found:**
  1. **P0 — `update_product` & `bulk_update_prices` Do NOT Sync Pack Prices (`marketplace/route.ts:2025, 2388-2400`):** Updating `pricePerKg` (e.g., `₹500 → ₹650`) leaves `price1kg`, `price500g`, and `price250g` at the old values. Because `computePackLineTotal()` prefers `price1kg`/`price500g`/`price250g` over `pricePerKg`, **customers keep getting charged the old stale price!** (Confirmed in `S-05`!)
  2. **P1 — `add_product` `stockGrams: 0` Falsy Bug (`marketplace/route.ts:2096`):** `Number(body.stockGrams || 10000)` silently converts `0` into **`10,000 g` (10 kg IN STOCK)**! (Confirmed in `S-06`!)
  3. **P2 — Category Separation Leak (`marketplace/route.ts:2161, 2195, 2240`):** `add_product` and `edit_product` default `waterType` to `"SEA FISH"` and always prepend `"Dam Fish"` / `"Sea Fish"` into `categoryTags`, even for `chicken`, `mutton`, or `eggs_marinades` items.
  4. **P2 — `imageUrl` Scheme Unvalidated (`marketplace/route.ts:2169`):** Should allow only relative `/` paths or `https://` URLs.
  5. **P3 — No Soft-Delete / Archive:** `delete_product` permanently removes the product row from `state.products` (existing orders keep line-item snapshots, which is good, though analytics references may lose catalog metadata).

---

## 4. Weight-Based Pricing Assessment

- `src/lib/cart-utils.ts:45-78` (`computePackLineTotal`) is shared between storefront cards, cart drawer, and server-side checkout verification:
  - Verified exact math in **`S-04`**: at `₹400/kg`, `250g = ₹100`, `500g = ₹200`, `750g = ₹300`, `1kg = ₹400`.
  - Server clamps `weightGrams` to `[100, 50000]` integer grams (`marketplace/route.ts:413-416`).
- **Exception / Bug:** Same **`S-05` stale pack price bug** when `pricePerKg` changes without updating `price1kg`/`price500g`/`price250g`, and `edit_product` (`L2263-2276`) has the same issue if caller sends only `pricePerKg`. Also `customPacks` are ignored when a `morning`/`evening`/`tomorrow` slot override is active (`appliedBucket !== "base"` uses proportional `(unitPrice * weightGrams) / 1000` at `L456-459` — verify this matches UI display on slot-priced cards!).

---

## 5. Inventory Consistency Assessment

- **Working:** `create_order` (`marketplace/route.ts:1032-1060`) checks `inStock` & `stockGrams >= requestedGrams` and decrements atomically inside `mutateMarketplace()` CAS — concurrent last-item purchases cannot oversell or go negative (verified Phase 3 `T-INV-1`).
- **Missing / Broken:**
  1. **P0 — Non-atomic `writeMarketplace()`** in 10+ handlers (`verify_payment`, `submit_payment_proof`, `save_sealed_parcel`, `delivery/*`, `razorpay/payment-link`) overwrites `products[]` & `orders[]` with stale snapshots, **resurrecting sold-out stock (`0g → 500g`) and dropping orders!** (Phase 3 `T-INV-2`).
  2. **P1 — No Inventory Release on Unpaid/Expired Token Holds:** `computeSlotAvailabilityForDate` releases *slot capacity* after `tokenHoldExpiresAt`, never `product.stockGrams`.
  3. **P1 — No Stock Restoration on Cancel/Reject:** Neither seller nor admin cancellation restores `stockGrams`.
  4. **P2 — No `stock_movements` Audit Ledger:** Stock changes overwrite a single `stockGrams` integer with no audit trail of restocks, sales, wastage, or adjustments.

---

## 6. Open / Closed Shop Assessment

- **Verified working (`S-01`, `S-02`, `S-03`):**
  - `computeShopAvailability()` (`src/lib/shop-availability.ts:224-322`) evaluates strictly in `Asia/Kolkata` (IST), locks non-active shops (`pending`/`suspended`/`rejected`), handles split shifts (Morning `06:30–13:30`, Evening `16:30–20:30`), honors `force_open` / `force_closed`, and auto-resumes after `autoReopenAt` without requiring a cron job.
  - `validateOperatingHours()` blocks inverted/overlapping shifts.
  - `create_order` re-checks `computeShopAvailability()` server-side (`L496-507`) and returns `409 SHOP_CLOSED` if the shop closed during checkout (while allowing tomorrow pre-orders when `allowTomorrowPreorder && allowPreorderWhenClosed`).
- **Bug found:**
  - **P1 — Closed Shop Shows Today Slots Available (`S-07`, `src/lib/time-slots.ts:368`):** `computeSlotAvailabilityForDate()` uses static `params.shop.isOpen` (instead of `computeShopAvailability()`) AND lets `allowPreorderWhenClosed = true` keep **Today** slots marked `isAvailable = true` even when the shop is closed! (Checkout rejects Today orders, causing confusing UX.)

---

## 7. Delivery & Self-Pickup Assessment

- **Working (`S-08`):** `calculateEtaAndFee()` calculates distance, ETA, base + per-km fee, free delivery threshold, and blocks `outOfZone`. Pickup orders enforce `deliveryFee = 0`. Incomplete delivery addresses (missing house/street/landmark/area/6-digit pincode) are rejected server-side (`L813-829`). Storefront defaults to `"Choose your location"` (no Gandhipuram auto-default).
- **Bugs found:**
  1. **P1 — `delivery/cancel/route.ts:40-44` Double-Refund Bug:** No guard against cancelling an already-`CANCELLED` booking — clicking cancel twice credits `quotedFare` back to `prepaidWalletBalance` **twice**!
  2. **P1 — `delivery/book/route.ts:57` Unconditional Status Overwrite:** Overwrites `orderStatus = "Out for Delivery"` even if the order was already `"Delivered"`, uses non-atomic `writeMarketplace()`, and leaks all shops' orders/settings.
  3. **P2 — Hardcoded Residual Location Fallbacks:** `src/app/api/marketplace/route.ts:846` (`"Chennai"` fallback), `L1317-1318` (`13.0012, 80.2681` Chennai coords in `save_address`), and `src/lib/admin-types.ts:140` (`"Gandhipuram"` / `"641012"` in `maskStreetAddress`).
  4. **P2 — Delivery Fee Coordinate Spoofing (`marketplace/route.ts:518-524`):** Sending `userLat = shop.lat` yields `0 km` base fee and bypasses `outOfZone`.
  5. **P2 — Pickup vs Delivery Status Enforcement:** `mark_ready_for_pickup` (`L2926-2944`) does not verify `order.orderType === "Pickup"` or block modifying completed orders.

---

## 8. Order Fulfilment Assessment (`PATCH update_order_status`)

- **P1 — NO State-Transition Graph (`S-10`, `src/app/api/marketplace/route.ts:1627-1669`):**
  - Allows jumping directly `"Order Received" → "Delivered"`, rolling backwards `"Delivered" → "Order Received"`, setting `"Out for Delivery"` on a `"Pickup"` order, and setting **`"Picked Up"` on a `"Delivery"` order — completely bypassing the handover OTP / sealed parcel photo proof gate (`L1640`) while still awarding loyalty points (`L1728`)!**
- **P1 — Missing `"Cancelled"` & `"Rejected"` States:** Shop owners cannot reject or cancel orders from the API.
- **Customer authorization:** Customers cannot call `update_order_status` (`requireOwnerForShop` returns `401/403` — good).

---

## 9. Notification & Communication Assessment

- **Partner new-order alerts (`OwnerPortalClient.tsx`):** `AudioContext` long chime (`playLongAlertChime`) + unread notification bell backed by `app_notifications` (`GET`/`POST /api/notifications`, properly scoped by `owner.shopId` / `super_admin`!).
  - **Mobile limitation:** Web Audio is blocked on mobile Safari until first user tap, and backgrounded/locked phones suspend JS timers — **Web Push (VAPID/FCM)** is needed for reliable background order alerts when screen is off.
- **Customer/Broadcast messaging (`src/app/api/messaging/route.ts`):**
  - **P1 — Missing Consent & `STOP` Opt-Out Check:** `send_offer_blast` (`L95-115`) messages up to 50 past buyers without checking `marketing_consent = true` or prior `opt_out` (`STOP`) rows in `fv_messages`!
  - **P1 — Unauthenticated Inbound Webhook (`POST /api/messaging/webhook`):** Missing `X-Hub-Signature-256` verification (Phase 2 `P1-1`).
  - **Payment success notifications:** Only triggered in `admin/payments/route.ts` (after admin approves subscription UTR) and UI toast after `verify-payment` returns `verified: true` — does NOT fire prematurely on `UNPAID` orders (good). However, live WhatsApp/SMS order confirmation/dispatch/cancel/refund notifications are manual `wa.me` links unless provider keys (`WHATSAPP_TOKEN`, `FAST2SMS_API_KEY`, etc.) are configured.

---

## 10. Mobile Testing Results

- **Automated / Headless Chrome Webview (verified prior to Phase 4 at `HEAD = 5ac2389`, live `https://fissofish.in`):**
  - Tested widths `320px`, `360px`, `375px`, `390px`, `414px`, `430px`, `768px`, `1024px`, `1440px`: **`0` horizontal overflow, `0` console errors, `0` 4xx/5xx**, `44×44px+` tap targets on cart `+/-`/`Remove`, chips, links, footer, and `Pre-Order` picker.
  - `OwnerPortalClient.tsx` verified statically to use `min-h-[44px]` mobile controls, `text-base sm:text-sm` inputs (prevents iOS zoom), and responsive drawer menu (`lg:hidden`).
- **NOT EXECUTED (Physical Devices Needed):** Live **iPhone Safari** (iOS WebKit audio unlock, bottom safe-area home bar, keyboard overlap, PWA alert sound), live **Android Chrome** (background tab alert reliability, GPS permission prompt), and real **tablet** touch testing.

---

## 11. Failure Scenario Results

| Failure Scenario | Behavior / Result | Status |
| :--- | :--- | :--- |
| Shop closes during checkout | `create_order` checks `computeShopAvailability()` → `409 SHOP_CLOSED` (good; UI Today slot picker still shows stale open slots per `S-07`) | **PARTIAL** |
| Product becomes unavailable / stock insufficient | `mutateMarketplace()` CAS rejects with `409 OUT_OF_STOCK` / `INSUFFICIENT_STOCK` | **PASS** *(except `writeMarketplace()` race)* |
| Price changes during checkout | Server recomputes price on submit (good); **broken if owner changed only `pricePerKg` via Quick/Bulk Update (`S-05`)** | **FAIL** |
| Customer changes delivery address | Re-validates required fields + distance/out-of-zone | **PASS** *(caveat: `userLat=shop.lat` spoof P2)* |
| Delivery slot becomes unavailable | `computeSlotAvailabilityForDate` returns `409 SLOT_UNAVAILABLE` | **PASS** |
| Shop rejects an order | **Not implemented** (no `Rejected`/`Cancelled` state) | **FAIL** |
| Network disconnects during order acceptance | No idempotent status-update feedback / offline retry queue; owner must refresh & re-tap | **PARTIAL** |
| Shop owner logs out during active order | Order stays safely in DB (`fv_marketplace_state`); re-login shows it | **PASS** |
| Customer cancels after payment | **Not implemented** (Phase 3 P0/P1) | **FAIL** |
| Two shops update unrelated products | Both use `mutateMarketplace()` CAS retries (`attempt <= 14`) — no data loss | **PASS** |

---

## 12. Automated Simulation Results (`scratch/test_ops_phase4.ts`)

Executed `npx jiti scratch/test_ops_phase4.ts` (in-memory non-production fixtures, zero DB writes):
- **Summary:** `TOTAL=11`, **`PASS=5`**, **`FAIL=6`**
- **PASS:** `S-01` (pending locked closed), `S-02` (IST split shifts + auto-resume), `S-03` (overlap validation), `S-04` (`₹400/kg` → `250g=₹100, 500g=₹200, 750g=₹300, 1kg=₹400`), `S-08` (delivery radius & fee math).
- **FAIL (Confirmed Bugs):** `S-05` (stale pack prices after Quick/Bulk rate update), `S-06` (`stockGrams: 0` → `10000g`), `S-07` (closed shop keeps Today slots open), `S-09` (`suspended` → `active`/`pending` drift), `S-10` (no order transition graph + `Picked Up` proof bypass), `S-11` (10-step real-shop lifecycle blocked by above + Phase 2/3 P0s).

---

## 13. Confirmed Bugs & Required Fixes

### P0 — Critical
1. **Stale Pack Prices on Quick Rate / Bulk Update (`S-05`):** `src/app/api/marketplace/route.ts:2025, 2263, 2388-2400` → Update/recalculate (or clear proportional) `price1kg`, `price500g`, `price250g` whenever `pricePerKg` changes.
2. **Non-Atomic `writeMarketplace()` Race:** (`verify_payment`, `submit_payment_proof`, `save_sealed_parcel`, `delivery/*`, `razorpay/payment-link`) → Convert all to `mutateMarketplace()`.

### P1 — Must Fix Before First Real Shop
1. **`add_product` `stockGrams: 0` → `10,000g` (`S-06`, `marketplace/route.ts:2096`):** Use `body.stockGrams !== undefined && body.stockGrams !== "" ? Number(body.stockGrams) : 10000`.
2. **No Order State-Transition Graph + `Picked Up` Proof Bypass (`S-10`, `marketplace/route.ts:1627-1669`):** Enforce valid transitions per `orderType` (`Delivery` vs `Pickup`), block backward jumps, require handover proof on `Delivery` completion regardless of label, and add `"Cancelled"` / `"Rejected"` transitions with **atomic stock restore**.
3. **Admin Shop Status Sync Bugs (`S-09`, `src/app/api/admin/shops/route.ts:11, 247-259`):** Preserve `"suspended"` in both DBs; sync `isDemo: true` back to `fv_marketplace_state.shops`.
4. **Closed-Shop Today Slots Shown Open (`S-07`, `src/lib/time-slots.ts:368`):** Evaluate `computeShopAvailability(shop, now).isOpen` and only allow closed-shop pre-orders when `isTomorrow === true`.
5. **Delivery Booking Cancel Double-Refund & Overwrite (`src/app/api/delivery/{book:57,cancel:40}/route.ts`):** Guard `cancel` against already-`CANCELLED` rows; guard `book` against already-`Delivered` orders.
6. **Marketing Broadcast Missing Consent / `STOP` Filter (`src/app/api/messaging/route.ts:95-115`):** Exclude unconsented and `opt_out` customers before sending.

### P2 — Important
- Strip `"Dam Fish"`/`"Sea Fish"` tags from `chicken`/`mutton`/`eggs_marinades` items (`marketplace/route.ts:2161, 2195, 2240`); validate `imageUrl` schemes (`/` or `https://`).
- Stop `admin/shops` approve from setting `isOpen: true` outside IST schedule; remove `4.8` default rating fallback in `admin/shops:21` and `admin-sync.ts:103`; set `isOpen: false` on new `pending` shops.
- Remove residual `"Chennai"` / `13.0012, 80.2681` / `"Gandhipuram"` fallbacks (`marketplace/route.ts:846, 1317-1318`, `admin-types.ts:140`).
- Block compliance-restricted `shopCategories` inside `update_shop` (`marketplace/route.ts:2565-2572`); validate `orderType === "Pickup"` in `mark_ready_for_pickup`.
- Wire Web Push (VAPID/FCM) so shop owners get alerts even when mobile screens lock.

### P3 — Post-Pilot
- Add append-only `stock_movements` audit ledger and soft-delete (`isArchived`) for products.
- Enforce KYC doc verification checklist inside `/admin/shops` approval modal.

---

## 14. Remaining Unknowns & Approval Gate

- **Physical devices:** Live **iPhone Safari** & **Android Chrome** audio alerts, background tab wake-up, camera photo uploads, and GPS prompts were **not** verified in this session (requires real handset testing).
- **Live multi-account E2E test:** Running the full 10-step simulation against a **staging/branch Neon DB** (separate from production) remains unexecuted so production records stay untouched.
- **Live SMS/WhatsApp provider delivery:** Actual Meta WhatsApp Cloud / Fast2SMS / MSG91 / Resend credentials were not configured or invoked during this read-only audit.

**No production code, shop records, notifications, payments, or deployments were changed.** Let me know if you approve applying the prioritized **Phase 2 + Phase 3 + Phase 4 P0/P1 fixes** in code (verified with automated unit/sandbox tests and `npm run build`, keeping live Razorpay keys disabled until you approve activation).
