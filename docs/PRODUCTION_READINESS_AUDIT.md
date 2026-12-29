# FissoFish — Production Readiness Audit

**Audit Date:** 2026-12-29  
**Live URL:** https://fissofish.in  
**Repository:** https://github.com/naveen8526299-web/Fish-verse (`HEAD`: `5ac2389`)  
**Decision:** **`NOT READY`** — **P0 cross-tenant data leaks and a fail-open delivery webhook remain unfixed in live production.** (All can be fixed cleanly in Phase 6 upon approval, after which status advances to **`CONDITIONALLY READY`** pending Razorpay config or UPI-only approval + 1 live test order.)

---

## 1. Executive Summary

| Pillar | Status | Key Finding |
| --- | --- | --- |
| Core storefront & mobile UX (`320–1440px`) | **PASS** | Zero overflow, `44×44px+` touch targets, `Choose your location` default, zero fabricated freshness strings, genuine separate shop/product ratings |
| Security & Tenant Isolation | **FAIL (P0)** | **9 API response sites** return unfiltered `saved.orders` across tenants; `POST /api/delivery/webhook` fails **OPEN** (`HTTP 200` unauth live!); private media check is over-broad |
| Payments (Razorpay / UPI QR / COD) | **FAIL (P1)** | Razorpay webhook returns `503` (unconfigured); `payment-link` leaks all shops' orders; `settleRazorpayPaymentOnState` lacks `token_paid` stage distinction; refund webhooks absent |
| Order & Stock Reliability | **PARTIAL (P1)** | `create_order` has atomic stock check, decrement, dedup, and collision-free invoice IDs — **but** 10+ other mutating routes still use non-atomic `writeMarketplace`, and seller cancel/reject is missing |
| Database & Backup | **PARTIAL (P1)** | Neon PostgreSQL is authoritative; 22 Supabase SQL mirrors exist (drift risk); non-blocking mirror syncs use `.catch(() => {})`; PITR must be confirmed in Neon Console |
| Legal / Privacy / FSSAI | **PARTIAL (P2)** | DPDP/Privacy/Terms/Refund/Grievance pages live; FSSAI shown on both shops; legal counsel review required before asserting statutory compliance |

---

## 2. System Architecture & Data Flow

- **Runtime:** Next.js `16.5.1` App Router + React `19.3.1` + TypeScript `5` + Tailwind CSS `4.3.3` on Vercel.
- **Authoritative DB:** **Neon PostgreSQL** (`DATABASE_URL` via `@neondatabase/serverless`) storing `fv_marketplace_state` (JSONB singleton with optimistic `version BIGINT`), `fv_customers`, `fv_otp_verifications`, `fv_customer_addresses`, `fv_orders_index`, `fv_media_assets`, `fv_messages`, `admin_*`, `payment_webhook_events`, `api_rate_limits`, `legal_*`, and `loyalty_*`.
- **Secondary / Optional Layer:** **Supabase** (`22` SQL migrations, `18` Edge Functions, optional Storage & Realtime).
- **Inventory:** `74` API routes, `46` `src/lib/` modules, `47` referenced env var names.

---

## 3. Prioritized Findings Summary

| Severity | Count | Headline |
| --- | --- | --- |
| **P0** | 3 groups | (1) Live fail-open `POST /api/delivery/webhook` (`HTTP 200` unauth); (2) **9 API endpoints** returning unfiltered `saved.orders` (cross-shop / cross-customer PII leaks); (3) Over-broad `canReadPrivateMedia()` on `payment-proofs` / `quality-claims` |
| **P1** | 6 | (1) Static fallback key in `src/lib/admin-auth.ts:21`; (2) Razorpay unconfigured (`503`) + missing `create-order` / `verify-payment` caller ownership check + missing `token_paid` & refund states; (3) Non-atomic `writeMarketplace` in 10+ handlers; (4) Missing seller-side cancel/reject + stock restore; (5) Dual-layer schema drift / `.catch(() => {})` mirror syncs; (6) Non-atomic loyalty deduction post-order |
| **P2** | 3 | ESLint reports `64` errors (`react-hooks/set-state-in-effect`, `prefer-const`); `OWNER_SESSION_SECRET` fallback chain; `chicken` category chip still set on 1 active shop record |
| **P3** | 2 | Legacy `VITE_*` env var fallbacks; shop logo/banner & 3 fish photos still missing/generic on `POOVAI STAR FISH STALL` |

---

## 4. What Is Working Right Now

- Classic Swiggy-style fish-first storefront & individual storefronts (`/shop/poovai-star-fish-stall`, `/shop/ar-fish-house`) live at `HTTP 200`.
- Mobile-first `320px–1440px` responsiveness with `0` horizontal overflow and `44×44px+` touch targets.
- Atomic stock validation, oversell lock, decrement, 20s double-tap dedup, collision-free `FF-INV-YYMMDD-XXXXXX` invoices, and shop-scoped coupons inside `POST /api/marketplace` (`create_order`).
- Closed-shop `Pre-Order` → pack picker → Cart flow works end-to-end in UI (`5ac2389`).
- Fish-only Coimbatore SSR SEO (`/` title/description, `/robots.txt`, `47`-URL `/sitemap.xml`, `Product` & `LocalBusiness` JSON-LD).
- Strict `401` on `/api/admin/overview`, `/api/admin/loyalty`, `/api/partner/growth`, `/api/integrations/status`, `/api/commerce?mode=loyalty_summary`, and `POST /api/loyalty`.
- Strong HTTP headers (`HSTS`, `CSP`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`) in `vercel.json`.

---

## 5. What Requires Approval Before Phase 6

1. Approve fixing all **P0 & P1** code defects listed in [SECURITY_AUDIT.md](file:///Users/naveensv/fish shop /docs/SECURITY_AUDIT.md) and [PAYMENT_SECURITY_AUDIT.md](file:///Users/naveensv/fish shop /docs/PAYMENT_SECURITY_AUDIT.md) (no destructive DB changes).
2. Confirm whether first-shop launch uses **Direct Shop UPI QR + Counter Pickup/COD only** or if you will supply **Razorpay Sandbox (`rzp_test_...`)** credentials.
3. Confirm **Neon Console PITR backups** are enabled and add dedicated `DELIVERY_WEBHOOK_SECRET`, `ADMIN_SESSION_SECRET`, `OWNER_SESSION_SECRET`, `CUSTOMER_SESSION_SECRET` env vars in Vercel.
