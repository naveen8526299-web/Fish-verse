# FissoFish — Automated & Manual Test Results

**Audit Date:** 2026-12-29 · **Target:** `https://fissofish.in` (`5ac2389`)

---

## 1. Static Checks & Build

| Check | Status | Result |
| --- | --- | --- |
| TypeScript (`tsc --noEmit` + `--noUnusedLocals`) | **PASS** | `0` errors |
| Production build (`npm run build`) | **PASS** | `137/137` pages compiled (1 pre-existing warning: `src/app/api/media/route.ts:154` dynamic filesystem trace) |
| ESLint (`npm run lint`) | **FAIL (P2)** | `68` problems (`64` errors, `4` warnings — predominantly React 19 `react-hooks/set-state-in-effect` + `1` `prefer-const` in `google-maps-server.ts:340`) |
| Dead stub scan (`href="#"`, empty `onClick`, `TODO`, `FIXME`) | **PASS** | `0` matches across storefront/owner/rewards/SEO |
| XSS / SQLi static scan (`sql.raw`, `eval`, `exec`, unsafe HTML) | **PASS** | `0` vulnerable calls found |

---

## 2. 12 Required Failure-Scenario Tests

Executed via isolated `jiti` harness (`test_launch_scenarios.ts`, zero production mutations) + live read-only HTTP probes:

| # | Scenario | Status | Verification Evidence |
| --- | --- | --- | --- |
| 1 | Customer closes browser during checkout | **PASS** | Server creates UPI/Razorpay orders as `UNPAID`; browser close cannot confirm payment |
| 2 | Payment succeeds, webhook delayed | **PASS (Logic) / FAIL (Live Config)** | `hmacSha256Hex` + `timingSafeEqualHex` unit-verified; live Razorpay webhook returns `503` (secret unset) |
| 3 | Duplicate webhook sent twice | **PASS** | Deduplication via `payment_webhook_events(webhook_event_id)` verified |
| 4 | Customer double-clicks checkout | **PASS** | 20s identical-order fingerprint dedup inside `mutateMarketplace` |
| 5 | Two customers buy last available item | **PASS** | Serialized `mutateNeonMarketplaceState` stock check + decrement prevents overselling |
| 6 | Customer A accesses Customer B's order/data | **PARTIAL / FAIL (P0)** | Tampered `fv_customer` cookie rejected & `/api/commerce?mode=loyalty_summary` returns `401`, **but** `submit_payment_proof` / `rate_order` leak `saved.orders` and `canReadPrivateMedia()` is over-broad (S-02, S-03) |
| 7 | Partner A accesses Shop B | **PARTIAL / FAIL (P0)** | Forged `fv_owner_id` rejected & `requireOwnerForShop` enforces `403`, **but** `payment-link` / `delivery/{book,manual,status}` / `verify_payment` / `save_sealed_parcel` return unfiltered `saved.orders` (S-02) |
| 8 | Unauthorized user accesses Admin | **PASS** | Live `/api/admin/overview`, `/api/admin/loyalty`, `/api/partner/growth` → `401`; `/admin/loyalty` redirects to `/admin/login` |
| 9 | Payment fails after order creation | **PASS** | Non-captured Razorpay responses map to `FAILED`/`UNPAID`; loyalty over-redemption rejected |
| 10 | Customer requests cancellation & refund | **NOT TESTED / PARTIAL (P1)** | No seller cancel/reject transition + stock-restore or Razorpay refund webhook implemented yet |
| 11 | Network disconnects during order placement | **PASS (Backend)** | Deduplication prevents duplicate creation on retry; client shows error toast |
| 12 | Shop becomes unavailable during checkout | **PASS** | `computeShopAvailability` returns `isOpen=false` for `force_closed` / `pending`; `create_order` returns `409 SHOP_CLOSED` unless tomorrow pre-order allowed |

**Harness summary:** `12 PASS, 0 FAIL` on isolated pure-logic/contract tests (while live code/endpoint audit flagged **P0 leaks** S-01, S-02, S-03!).

---

## 3. Live Read-Only Endpoint & Browser Verification

- **Live HTTP probes:**
  - `POST /api/delivery/webhook` (no auth) → **`200 {"received":true,"matched":false}`** (**CONFIRMED P0 FAIL-OPEN!**)
  - `POST /api/razorpay/webhook` (no auth) → **`503`** (unconfigured, fails closed)
  - `GET /api/admin/overview` (no auth) → **`401`**
  - `GET /api/integrations/status` (no auth) → **`401`**
  - `GET /api/commerce?mode=loyalty_summary&phone=9876543210` (no auth) → **`401`**
  - `POST /api/loyalty` (no auth) → **`401`**
  - `GET /` & `/shop/poovai-star-fish-stall` → **`200`**, `fakeFreshness: 0`, `CAUGHT_TODAY_BADGE: 0`, `ChooseLoc: true`, `NoReviewsYet: true`, `GrossNetNote: true`
  - `/robots.txt` → **`200`**, `/sitemap.xml` → **`200` (`47` URLs)**
- **Mobile emulation (`320–1440px`):** **PASS** — `0` horizontal overflow, `44×44px+` tap targets on cart `+/-`/trash/chips/links/footer/Pre-Order popover, `0` console errors, `0` 4xx/5xx.
- **Not Tested:** Real physical iPhone/Android hardware, authenticated Partner order workflow, authenticated Admin `aal2` MFA workflow, live Razorpay sandbox transactions, live order placement/cancellation.
