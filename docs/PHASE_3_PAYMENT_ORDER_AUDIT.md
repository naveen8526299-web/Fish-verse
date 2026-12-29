# FissoFish — Phase 3: Payment Security & Order Reliability Audit

- **Date:** 2026-12-29 (IST)
- **Repository:** `https://github.com/naveen8526299-web/Fish-verse` (audited `HEAD = 5ac2389`, live site `https://fissofish.in`)
- **Mode:** Strictly **READ-ONLY** audit + ephemeral in-memory sandbox tests. Zero live Razorpay keys activated, zero real money/transactions/refunds executed, zero production financial records modified, zero code or deployments changed.
- **Executive Verdict:** **NOT READY FOR REAL-MONEY ONLINE PAYMENTS.** FissoFish currently lacks safe Razorpay refund integration, contains a **cross-order payment replay vulnerability (`verify-payment`)**, promotes **30% advance-token payments to full `PAID`**, drops retried webhooks on transient DB failures, and risks **lost orders / resurrected stock** from 10+ non-atomic `writeMarketplace()` calls. **Direct Shop UPI (manual owner verification) or Cash on Delivery / Self-Pickup** is safer for an initial supervised pilot *only after* Phase 2 P0 fixes + `writeMarketplace()` → `mutateMarketplace()` fixes land.

---

## 1. Existing Payment Architecture

```text
Customer Browser (CartAndCheckoutDrawer.tsx)
  1. POST /api/marketplace { action: "create_order" }
     - Recomputes product prices, pack/slot prices, coupons, deliveryFee, advanceTokenAmount server-side
     - Validates stockGrams & decrements atomically inside mutateMarketplace() (CAS on fv_marketplace_state.version)
     - Sets paymentStatus = COD | PENDING_VERIFICATION (if UTR/proof supplied) | UNPAID
     - Generates FF-INV-YYMMDD-XXXXXX invoice & UPI deep-link
  2a. Direct Shop UPI_QR:
     - Customer scans QR -> POST /api/marketplace { action: "submit_payment_proof" } (writes UTR / proofUrl)
     - Shop Owner verifies -> POST /api/marketplace { action: "verify_payment" } (marks PAID / PARTIAL / FAILED)
  2b. Razorpay Checkout:
     - POST /api/razorpay/create-order -> POST api.razorpay.com/v1/orders (server-side paise)
     - Browser opens checkout.razorpay.com -> handler calls POST /api/razorpay/verify-payment
     - Server verifies HMAC-SHA256 & calls GET /v1/payments/{id} (captures if authorized)
     - Background webhook: POST /api/razorpay/webhook (verifies X-Razorpay-Signature on raw body)
  2c. Razorpay Payment Link (Owner-initiated):
     - POST /api/razorpay/payment-link -> POST api.razorpay.com/v1/payment_links
  3. Order Completion & Mirroring:
     - PATCH /api/marketplace { action: "update_order_status" } -> mirrors to fv_orders_index & admin_ops_orders
     - Awards FissoFish Rewards idempotently on Delivered / Picked Up
     - Admin reads/generates payouts & manual refund requests via /api/admin/{orders,finance,payments}
```

*(Note: `supabase/functions/{create-razorpay-order,verify-razorpay-payment,razorpay-webhook}/index.ts` exist as optional Edge Function mirrors gated behind `RAZORPAY_USE_EDGE_FUNCTIONS=true`, currently drifting behind Next.js routes.)*

---

## 2. Payment Gateway Configuration

| Config / Check | Current State | Risk / Notes |
| :--- | :--- | :--- |
| Server-only secrets | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` read strictly in `src/lib/razorpay-server.ts:9-15` (never in `NEXT_PUBLIC_*` except optional key ID) | Good secret isolation |
| Live webhook secret probe | Live `POST /api/razorpay/webhook` returned **`503 RAZORPAY_WEBHOOK_SECRET not configured`** | Webhook **not live** (fails closed — good!) |
| Public status route | `GET /api/razorpay/status` returns booleans + `publicKeyPreview` (first 12 chars of `keyId`) | Low risk (keyId is public) |
| Razorpay Route / Split Settlements | **Not implemented** — single merchant `RAZORPAY_KEY_ID`/`KEY_SECRET` | **Regulatory:** Multi-vendor funds collected in one account require **Razorpay Route (Linked Accounts)** or **RBI PA compliance** before live multi-shop payouts! |
| Razorpay Refund API | **Not implemented** (`POST /v1/payments/{id}/refund` absent across entire codebase) | Critical gap before live money |
| Frontend UI theme | `CartAndCheckoutDrawer.tsx:654` sets Razorpay modal `theme.color = "#FC8019"` (legacy orange) | Minor brand polish (P3) |
| Edge Function parity | `supabase/functions/razorpay-webhook/index.ts` lacks idempotency table check & `advance_token` logic; `create-razorpay-order` ignores `advance_token` | Drift risk if `RAZORPAY_USE_EDGE_FUNCTIONS` ever enabled |

---

## 3. Payment Security Findings (Summary)

- **Positive controls:** Product prices, pack totals, coupons, `advanceTokenAmount`, and `redeemPoints` are recomputed server-side (`src/app/api/marketplace/route.ts:392-685`); `COD` limit & 3PL prepaid rules enforced server-side; `RAZORPAY_KEY_SECRET` & `RAZORPAY_WEBHOOK_SECRET` never exposed to browser; HMAC checks use `timingSafeEqualHex`; webhooks fail closed (`503`) when secret missing; browser redirect (`callback_url`) is never trusted as proof of payment.
- **Confirmed flaws:** Cross-order payment replay (`verify-payment`), missing ownership checks on `create-order`/`verify-payment`/`submit_payment_proof`, unverified `collect_balance` mark-`PAID`, `userLat`/`userLng` delivery-fee spoofing, `writeMarketplace()` overwriting concurrent orders, and `payment_events` truncated at `200`/`500` items.

---

## 4. Signature Verification Findings

| Endpoint | Raw Body / Message Verified | Constant-Time | Critical Issue |
| :--- | :--- | :--- | :--- |
| `POST /api/razorpay/verify-payment` (`L57-88`) | `${body.razorpay_order_id}\|${body.razorpay_payment_id}` | Yes (`timingSafeEqualHex`) | **P0:** Uses **client-supplied `razorpay_order_id`**, NOT DB `order.razorpayOrderId`, and `settleRazorpayPaymentOnState()` (`razorpay-server.ts:103-262`) never verifies `payment.order_id === order.razorpayOrderId`, `payment.notes.order_id === order.id`, or uniqueness of `razorpayPaymentId` across orders! |
| `POST /api/razorpay/webhook` (`L14-38`) | Raw `await request.text()` against `x-razorpay-signature` | Yes (`timingSafeEqualHex`) | Sound cryptography. **Note:** fails closed with `401` and logs `invalid_signature` row. |
| `supabase/functions/verify-razorpay-payment` (`L48-75`) | `${razorpay_order_id}\|${razorpay_payment_id}` | Yes | Same **P0** cross-order replay flaw as Next.js route. |
| `supabase/functions/razorpay-webhook` (`L26-38`) | Raw `await req.text()` | Yes | Returns `400` on invalid signature; lacks idempotency table and `advance_token` handling. |

---

## 5. Webhook Findings (`src/app/api/razorpay/webhook/route.ts`)

1. **P0 — `advance_token` Promoted to Full `PAID` (`L105-120`, `razorpay-server.ts:229-243`):** Whenever `keyId && keySecret && paymentEntity?.id` exist (all live environments!), the webhook takes the `settleRazorpayPaymentOnState()` branch, which marks a 30% token payment as **`paymentStatus: "PAID"`** with `balanceDueAmount` untouched/ignored. The token-aware branch (`L122-160`) is unreachable dead code in live mode.
2. **P1 — Idempotency Poisoning on Transient DB Failure (`L75-118`):** Inserts `status = 'processed'` into `payment_webhook_events` **before** calling Razorpay lookup API and `mutateMarketplace()`. If the DB write or API call throws, Razorpay retries and receives `200 { duplicate: true }` — **permanently losing a paid customer's settlement!**
3. **P1 — Check-Then-Insert Race & Timestamp Fallback (`L70-89`):** `SELECT` then `INSERT` is non-atomic (two simultaneous deliveries can race); fallback `Date.now()` breaks idempotency if `x-razorpay-event-id` and `event.id` are both absent. Use `INSERT ... VALUES (..., 'processing') ON CONFLICT (webhook_event_id) DO NOTHING RETURNING` and update to `'processed'` **after** order mutation commits.
4. **P1 — `payment.failed` Can Downgrade `PAID` Orders (`L169-192`):** Unconditionally sets `paymentStatus: "FAILED"` without checking if `order.paymentStatus` is already `PAID` or `PARTIAL`.
5. **P1 — Missing Refund Events:** Zero handlers for `refund.created`, `refund.processed`, or `refund.failed`.
6. **P2 — `payment_events` Array Truncated:** Capped at `.slice(0, 500)` (`slice(0, 200)` in legacy `writeMarketplace()` routes) — destroys immutable financial history over time.

---

## 6. Duplicate Payment Prevention

- **Double-click / double-tap `create_order`:** Server has a **20-second fingerprint dedup** (`marketplace/route.ts:1009-1020`) matching `(shopId, customerPhone, grandTotal, items)`. **Gaps:** no explicit `Idempotency-Key` header support; fails if user retries after 20s or if price shifts >₹0.01; `CartAndCheckoutDrawer.tsx:580-700` has React `submitting` state but no synchronous `useRef` lock against ultra-fast double taps; cart is cleared (`onClearCart()`, `L607`) **before** Razorpay modal opens or finishes!
- **Pay twice / multiple tabs on `POST /api/razorpay/create-order` (`L37-115`):** Creates a **brand-new `razorpay_order_id`** on every call and overwrites `order.razorpayOrderId` (orphaning Tab 1's Razorpay order ID if paid later!).
- **Repeated `verify-payment`:** Does NOT short-circuit when `order.paymentStatus === "PAID"`, and reads `state` *before* the async Razorpay HTTP round-trip (stale state race).
- **Duplicate `payment_link`:** Always charges `order.grandTotal` (`payment-link/route.ts:47`) even if `advance_token` or `PARTIAL` amount was already paid!
- **Duplicate `subscription_payments` approval (`admin/payments/route.ts:40-75`):** Clicking Approve twice adds `+period_days` and `+deposit_amount_paid` **twice** (no guard `AND status = 'pending'`).

---

## 7. Order & Payment Consistency + Payment State Mapping

### Expected vs Actual Lifecycle State Mapping

| Expected Business State | `MarketplaceOrder.paymentStatus` | `PaymentStage` (`time-slots.ts`) | `admin_ops_orders.payment_status` (`admin-sync.ts`) | Gap |
| :--- | :--- | :--- | :--- | :--- |
| `CREATED` | *(missing)* — maps to `UNPAID` | `unpaid` / `awaiting_token` | `pending` | Ambiguous with failed/abandoned checkouts |
| `PENDING` | `PENDING_VERIFICATION` *(also legacy `"PENDING VERIFICATION"`, `"PENDING"`)* | `token_pending_verification` | `pending` | Duplicate string variants |
| `AUTHORIZED` | *(missing)* — auto-captured inside `settleRazorpayPaymentOnState()` | *(missing)* | `pending` | No intermediate state if capture call fails |
| `PAID` | `PAID` *(and `COD` until cash collected)* | `fully_paid` *(broken for `token_paid`!)* | `paid` | `advance_token` wrongly set to `PAID` |
| `FAILED` | `FAILED` *(also legacy `"PAYMENT FAILED / RECHECK"`)* | *(missing)* | `failed` | `payment.failed` can overwrite `PAID` |
| `REFUND_PENDING` | *(missing)* | *(missing)* | *(only in `admin_refund_requests`)* | Not reflected on `orders` |
| `PARTIALLY_REFUNDED` | *(missing)* | *(missing)* | *(missing)* | Not supported |
| `REFUNDED` | `REFUNDED` | `token_refunded` / `fully_refunded` | `refunded` | Never written automatically by admin or webhook |

### End-to-End Integrity Gaps
- **Delivery fee spoofing:** `create_order` (`L518-524`) defaults/accepts client `userLat`/`userLng`; submitting `shop.lat/lng` calculates `0 km` (`baseFee` only) and bypasses `outOfZone`.
- **Loyalty points non-atomicity:** `redeemOrderPointsIdempotent()` (`L1091-1099`) runs *after* `mutateMarketplace()` commits and swallows errors with `.catch(() => {})` — customer can keep the discount even if point deduction fails.
- **`collect_balance` unguarded (`L2946-2978`):** Allows shop staff to force ANY order (`UNPAID`, `FAILED`, `REFUNDED`) to `paymentStatus: "PAID"` with no amount check and no `PaymentEventLog` entry.
- **No `Cancelled` / `Rejected` state in `PATCH update_order_status` (`L1627-1635`)**, and `POST /api/admin/orders` `cancel` (`L142-162`) only updates `admin_ops_orders` — **`syncMarketplaceIntoAdminOps()` (`admin-sync.ts:174-180`) immediately overwrites it back to `"placed"`!**

---

## 8. Inventory & Concurrent Orders Findings

- **Atomic CAS protection works on `create_order` (`marketplace/route.ts:1032-1060`):** Verified in `T-INV-1` — two customers racing for the last `500g` cannot produce negative stock or oversell.
- **P0 — `writeMarketplace()` Clobbers Concurrent Orders & Stock:** `10+` handlers (`submit_payment_proof`, `verify_payment`, `save_sealed_parcel`, `razorpay/payment-link`, `delivery/{book,cancel,manual,status,webhook}`, etc.) write the entire stale JSONB `fv_marketplace_state` blob back to Neon. Verified in `T-INV-2`: an owner verifying Payment A at the exact moment Customer B buys the last `500g` **deletes Customer B's order and resets stock `0g → 500g`!**
- **P1 — Abandoned `UNPAID` Orders & Expired Token Holds Drain Stock Forever:** `computeSlotAvailabilityForDate()` (`time-slots.ts:352`) releases *slot capacity* after `tokenHoldExpiresAt`, but **NO background job or lazy sweep restores `product.stockGrams`**! An attacker can deplete a shop's entire catalog by placing `UNPAID` orders and abandoning checkout.
- **P1 — Zero Stock Restoration on Cancellation / Rejection:** Neither seller nor admin cancellation restores `stockGrams`.

---

## 9. Cancellation & Refund Audit

| Flow | Implemented? | Evidence / Risk |
| :--- | :--- | :--- |
| Customer cancellation before acceptance | **No** | No customer cancel endpoint exists |
| Seller rejection / cancellation | **No** | `allowed[]` in `update_order_status` (`L1627-1635`) omits `Cancelled`/`Rejected` |
| Admin cancellation (`admin/orders:142`) | **Broken** | Updates `admin_ops_orders` only; overwritten by `admin-sync.ts`; no stock restore or reward reversal |
| Full / partial refund via Razorpay | **No** | Zero `/v1/payments/{id}/refund` calls anywhere |
| Admin refund approval (`admin/finance:375`) | **Unsafe** | Writes `status = body.decision` (`approved`/`rejected`/`processed`) with zero gateway call, zero reference ID, zero state-machine validation, zero order update, zero loyalty reversal |
| Duplicate refund prevention (`admin/orders:163`) | **No** | Repeated `refund_request` calls insert unlimited `pending` rows exceeding `grand_total` |
| Delayed refund confirmation (`refund.processed`) | **No** | Webhook ignores all `refund.*` events |

---

## 10. Financial Reconciliation Findings

Verified in `T-RECON-1` and source inspection (`src/lib/admin-sync.ts:154`, `src/app/api/admin/finance/route.ts:318-365`):

1. **Hardcoded 8% commission on `grandTotal` (`admin-sync.ts:154`):** Includes `deliveryFee` and `deliveryTip` instead of item subtotal, ignoring per-shop plan rates (`12%` Starter / `8%` Growth / `5%` Pro) and `admin_settings.platform_fees` (`damFishCommissionPct: 7%`, `seaFishCommissionPct: 9%`).
   - *Example (`T-RECON-1`):* Pro shop `₹1,000` order (`₹900` fish + `₹60` delivery + `₹40` tip): `admin-sync` computes **`₹80`** fee vs **`₹45`** (5% of `₹900`).
2. **`generate_payouts` (`admin/finance/route.ts:323-336`) Overpays / Duplicates:**
   - Does **NOT** filter `payment_status = 'paid'` or `order_status = 'delivered'` (includes `UNPAID`, `FAILED`, `COD` cash already held by shop, and `PENDING` orders!).
   - Does **NOT** subtract `admin_refund_requests`.
   - Has **NO unique constraint** on `(shop_id, period_label)` — clicking twice creates duplicate payout rows.
3. **Single-merchant settlement risk:** Without **Razorpay Route (Linked Accounts)** or an authorised Payment Aggregator arrangement, FissoFish must NOT pool multi-vendor online payments into one bank account assuming legal split authority. Direct Shop UPI (shop collects directly) avoids pooling until Route/PA onboarding is complete.

---

## 11. Scenarios A–L Matrix (Sandbox / Code Trace)

| Scenario | Expected Result | Actual Current State (DB / Code Trace) | Status |
| :--- | :--- | :--- | :--- |
| **A.** Payment succeeds normally | `PAID` (exact amount), stock deducted, invoice kept | `verify-payment` + webhook mark `PAID` *(broken if `advance_token`!)* | **PARTIAL** |
| **B.** Payment fails | `FAILED`, stock released after timeout | Marked `FAILED`; **stock NOT released** | **FAIL** |
| **C.** Payment is pending | `PENDING` / `UNPAID`, never fulfilled as paid | `UNPAID` / `PENDING_VERIFICATION` preserved (good) | **PASS** |
| **D.** Payment succeeds, webhook delayed | Browser `verify-payment` settles safely; late webhook dedups | Works if browser completes; fails if webhook secret unset (`503`) | **PARTIAL** |
| **E.** Webhook arrives twice | 2nd call ignored idempotently (`duplicate: true`) | Works sequentially (`T-WH-E`); race window on simultaneous `SELECT`-then-`INSERT` | **PARTIAL** |
| **F.** Customer closes browser after paying | Webhook settles order as `PAID`; order never lost | Order exists in DB, **but** webhook currently `503` (secret unset) & `onClearCart()` fired early | **FAIL** |
| **G.** Network fails during checkout | Cart preserved or clean retry without duplicate order | `onClearCart()` runs before payment opens; retry after 20s creates duplicate order | **PARTIAL** |
| **H.** Payment succeeds, DB update fails | Retryable (`500`), next webhook settles order | **Webhook inserts `processed` BEFORE DB write (`T-WH-H`) → stuck `UNPAID` forever!** | **FAIL** |
| **I.** Customer tampers amount | Server ignores client amount, charges DB `grandTotal` | Server recomputes fish price (`T-PRICE-1`), **but** trusts `userLat/Lng` for delivery fee | **PARTIAL** |
| **J.** Reuse another payment's reference | Rejected (`400`) — `payment.order_id` mismatch | **Accepted if equal/higher amount (`T-REPLAY-J`)!** | **FAIL** |
| **K.** Pay for another shop's order | Rejected (`403` ownership check) | **No ownership check on `create-order` / `verify-payment`!** | **FAIL** |
| **L.** Refund request repeated | 2nd request blocked (`409` idempotent) | **Creates duplicate `pending` rows in `admin_refund_requests`!** | **FAIL** |

---

## 12. Automated Sandbox Test Results

Executed `npx jiti scratch/test_payment_phase3.ts` (ephemeral test secrets, zero production DB calls):

- **Summary:** `TOTAL=12`, **`PASS=7`**, **`FAIL=5`**
- **PASS:** `T-PRICE-1` (pack recompute; noted lat/lng spoof), `T-PRICE-2` (advance token math), `T-SIG-1` (HMAC + timingSafeEqual), `T-WH-1` (raw-body HMAC), `T-WH-E` (sequential duplicate suppression), `T-INV-1` (CAS prevents oversell of last 500g), `T-HOLD-1` (slot capacity released after expiry).
- **FAIL (Confirmed Bugs):**
  - `T-REPLAY-J` — Cross-order payment replay accepted (`verify-payment/route.ts:57`, `razorpay-server.ts:103`)
  - `T-WH-H` — Webhook poisons idempotency table before order mutation (`webhook/route.ts:75-118`)
  - `T-INV-2` — Non-atomic `writeMarketplace()` overwrites concurrent order & resets stock `0g → 500g`
  - `T-TOK-1` — ₹300 advance token on ₹1,000 order marked `PAID` (`razorpay-server.ts:229-243`)
  - `T-RECON-1` — `admin-sync.ts:154` charges ₹80 vs ₹45 Pro commission on item subtotal

---

## 13. Confirmed Issues & Required Fixes (Priority Order)

### P0 — Critical Financial / Security Vulnerabilities
1. **Cross-order payment replay** (`src/app/api/razorpay/verify-payment/route.ts:57`, `src/lib/razorpay-server.ts:103-262`, `supabase/functions/verify-razorpay-payment/index.ts:48-75`) → Sign against **`order.razorpayOrderId`** (DB value), assert `payment.order_id === order.razorpayOrderId` & `payment.notes.order_id === order.id`, and enforce unique `razorpayPaymentId` across orders.
2. **Missing ownership checks on `create-order`, `verify-payment`, `submit_payment_proof`** → Require `doesOrderBelongToCustomer` (using truly verified phones from Phase 2 Batch A) or `requireOwnerForShop`.
3. **No real Razorpay refund execution + unsafe `refund_decision`** (`src/app/api/admin/finance/route.ts:375-393`, `src/app/api/admin/orders/route.ts:163-173`) → Integrate Razorpay Refunds API with `Idempotency-Key`, store gateway `refund_id`, prevent duplicate refunds exceeding captured amount, update order status only on gateway confirmation (`refund.processed`), and reverse loyalty points.
4. **`advance_token` marked `PAID` in `settleRazorpayPaymentOnState()`** (`src/lib/razorpay-server.ts:229-243`) → Detect token payment purpose and set `paymentStatus = "PARTIAL"`, `paymentStage = "token_paid"`, `advancePaidAmount`, `balanceDueAmount`.
5. **Non-atomic `writeMarketplace()` losing orders & resurrecting stock** (`marketplace/route.ts` `submit_payment_proof`/`verify_payment`/`save_sealed_parcel`, `razorpay/payment-link`, `delivery/*`) → Convert **all** to `mutateMarketplace()` CAS.
6. **Razorpay `create-order` overwrites `razorpayOrderId` on double-click / multi-tab** → Reuse existing valid unpaid `razorpayOrderId` (matching `expectedAmountPaise`) instead of creating duplicates; short-circuit `verify-payment` when `PAID`; use `collect_balance` guard + `PaymentEventLog`.

### P1 — Must Fix Before Real Online Payments
1. Configure `RAZORPAY_WEBHOOK_SECRET` (test mode first) and switch webhook idempotency to atomic `INSERT ... 'processing' ON CONFLICT DO NOTHING RETURNING`, updating to `'processed'` **after** order mutation succeeds.
2. Guard `payment.failed` webhook so it never downgrades `PAID` / `PARTIAL` orders.
3. Add `refund.created`, `refund.processed`, `refund.failed` webhook handlers.
4. Add `Cancelled` / `Rejected` order transitions with **atomic stock restore**, loyalty reversal, and two-way sync between `fv_marketplace_state` and `admin_ops_orders`.
5. Add unpaid checkout / expired `tokenHoldExpiresAt` stock-release sweep (cron or lazy release inside `mutateMarketplace`).
6. Fix `generate_payouts` (`admin/finance/route.ts:323-336`) to exclude unpaid/COD/failed/refunded orders, charge commission on item subtotal using shop's active plan rate (excluding delivery fee & rider tip), and enforce unique `(shop_id, period_label)`.
7. Guard `admin/payments/route.ts` `POST` with `AND status = 'pending'` so double-clicking Approve cannot double-extend a subscription.
8. Confirm **Razorpay Route (Linked Accounts)** vs Direct Shop UPI model for legal compliance before live multi-shop payouts.
9. Fix `payment-link/route.ts:47` to charge `balanceDueAmount` / `amountDueNow` rather than full `grandTotal` for token orders.
10. Update `supabase/functions/*` to mirror fixed idempotency/token/replay logic (or remove `RAZORPAY_USE_EDGE_FUNCTIONS` drift).

### P2 — Important Reliability Issues
- Add `Idempotency-Key` support to `create_order` & synchronous `useRef` submit lock in `CartAndCheckoutDrawer.tsx`; keep cart intact until payment modal succeeds/dismisses cleanly.
- Make `redeemOrderPointsIdempotent()` validate/deduct atomically (or roll back order discount on failure).
- Re-verify delivery coordinates/address server-side against pinned address record so `userLat = shop.lat` cannot spoof delivery fee or bypass `outOfZone`.
- Move `payment_events` out of the capped JSONB array (`.slice(0, 500)`) into an append-only PostgreSQL table.
- Align `PaymentStatus` enum (`CREATED`, `PENDING`, `AUTHORIZED`, `PAID`, `FAILED`, `REFUND_PENDING`, `PARTIALLY_REFUNDED`, `REFUNDED`, removing legacy duplicate strings).

### P3 — Post-Pilot Polish
- Change Razorpay checkout `theme.color` (`CartAndCheckoutDrawer.tsx:654`) from `#FC8019` to `#205651`.
- Omit `publicKeyPreview` from `GET /api/razorpay/status`.
- Reconcile daily settlement CSV export against Razorpay Settlement Recon API once live.

---

## 14. Remaining Unknowns (Require Sandbox Keys / External Verification)

- Actual Razorpay **Test Mode** end-to-end API behavior (requires user-provided `rzp_test_*` keys in a non-production environment; **not requested or used in Phase 3**).
- Business & legal choice for live funds flow: **Direct Shop UPI per stall** vs **Razorpay Route Linked Accounts** (required to avoid unauthorized PA fund pooling).
- Exact bank clearing timeline and GST invoicing requirements for real partner shops (CA/legal verification).
- Actual behavior of `POST /api/admin/cron-expiry` and whether a Vercel Cron job is configured in the Vercel dashboard.

---

## Approval Required Before Any Changes

Per Phase 3 rules, **no live keys were enabled, no production payment settings or financial records were changed, no code was modified, and nothing was deployed.** Please confirm if you approve implementing the Phase 2 **Batch A** + Phase 3 **P0/P1** fixes in code (tested strictly with ephemeral test secrets / dry-run build, **without** enabling live Razorpay keys or running real transactions).
