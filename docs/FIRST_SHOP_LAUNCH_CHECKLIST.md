# FissoFish — First Shop Launch Checklist (30 December 2026)

Use this checklist before turning on real customer traffic for **`POOVAI STAR FISH STALL`** (`https://fissofish.in/shop/poovai-star-fish-stall`).

---

## 1. Mandatory Technical Blockers (Must Fix Before Launch — Phase 6)

- [ ] **Fix S-01 (P0):** Fail-closed `DELIVERY_WEBHOOK_SECRET` check + timing-safe comparison + remove `orders` from `POST /api/delivery/webhook` response.
- [ ] **Fix S-02 (P0):** Filter/remove unfiltered `saved.orders` across all 9 response sites (`marketplace/route.ts`, `razorpay/payment-link/route.ts`, `delivery/{book,manual,status,webhook}/route.ts`).
- [ ] **Fix S-03 (P0):** Restrict private media reads (`payment-proofs`, `quality-claims`) to exact owning shop/customer/admin.
- [ ] **Fix S-04 (P1):** Remove static fallback key in `src/lib/admin-auth.ts:21` (fail loudly in production).
- [ ] **Fix D-01 (P1):** Convert remaining `writeMarketplace(...)` calls in order/payment/delivery routes to atomic `mutateMarketplace(...)`.
- [ ] **Fix P-02 (P1):** Add caller ownership verification to `POST /api/razorpay/create-order` & `verify-payment`.
- [ ] **Fix P-03 (P1):** Distinguish `advance_token` (`PARTIAL` / `token_paid`) from full `PAID` in `settleRazorpayPaymentOnState()`.

---

## 2. Environment & Backup Verification (Owner Action)

- [ ] Confirm **Neon Console PITR** (≥ 7 days) is active and take snapshot `backup-20261229-pre-launch`.
- [ ] Set dedicated strong random values in Vercel Production Environment Variables (never commit to Git):
  - `ADMIN_SESSION_SECRET`, `ADMIN_TOTP_KEY`, `OWNER_SESSION_SECRET`, `CUSTOMER_SESSION_SECRET`, `BILL_TOKEN_SECRET`, `OTP_SECRET`
  - `DELIVERY_WEBHOOK_SECRET` (even if 3PL delivery is not active yet!)
- [ ] Verify notification provider status inside `/admin/settings` (`RESEND_API_KEY`, SMS, WhatsApp) so you know which channels are **live** vs **preview**.
- [ ] Keep **Razorpay disabled** until `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` are added and sandbox-tested (`rzp_test_...`).
- [ ] Launch mode for Day 1: **Direct Shop UPI QR (manual verification) + Counter Pickup/COD**.

---

## 3. First Shop Content & Configuration (`POOVAI STAR FISH STALL`)

- [ ] Confirm shop owner can log in at `https://fissofish.in/partner/login`.
- [ ] Verify real **Shop Name**, **Address**, **GPS Pin**, **Operating Hours**, **UPI ID & QR**, and **FSSAI (`12426008009901`)**.
- [ ] Remove `chicken` from `shop_categories` in `/admin/shops` so `/` stays **Fish & Seafood ONLY**.
- [ ] Upload genuine **Shop Logo** & **Cover Banner** (currently `null`).
- [ ] Replace generic cut photos on **Red Snapper**, **Indian Mackerel**, and **Murrel** with genuine photos when ready.
- [ ] Confirm actual morning prices, pack weights (`250g`/`500g`/`1kg`), cuts, and real kg stock.
- [ ] Enter optional batch freshness/source notes **only when genuinely verified for that day's catch**.

---

## 4. Mandatory Day-1 Smoke Test (Real Phone + Computer)

- [ ] On an ordinary Android phone (Chrome) & iPhone (Safari), open `https://fissofish.in/shop/poovai-star-fish-stall`.
- [ ] Place **1 small internal test order** (`250g`, Pickup, Pay at Counter / ₹1–test UPI).
- [ ] Confirm Partner Portal receives the order alert chime + WhatsApp link + exact customer name/phone/weight.
- [ ] Verify stock decrements accurately (`stockGrams`).
- [ ] Advance order status (`Order Received` → `Cleaning & Cutting` → `Ready for Pickup` → `Picked Up`) and verify `/track/:invoice` updates cleanly.
- [ ] Restore the test `250g` stock before opening to public customers.
- [ ] Keep `/partner` open on the shop phone with sound ON and monitor the Big Issue Helpline (`+91 93632 28912`).

---

## 5. Legal & Regulatory Review Items (Requires Counsel Confirmation)

- [ ] Confirm FSSAI license display format & validity for each onboarded seller.
- [ ] Confirm DPDP Act 2023 notice/consent wording, retention periods, and grievance officer SLA with legal counsel.
- [ ] Confirm Consumer Protection (E-Commerce) Rules disclosures (seller name, address, support contact, return/refund policy).
- [ ] Confirm GST invoicing obligations once revenue crosses applicable thresholds.
