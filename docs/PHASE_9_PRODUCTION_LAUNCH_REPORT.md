# FissoFish — Phase 9 Production Launch Readiness Report

**Website:** https://fissofish.in  
**Stack (Actual Live Runtime):** Next.js 16.5.1 (App Router, Turbopack), React 19.3.1, TypeScript 5, Tailwind CSS v4.3.3, **Neon PostgreSQL** (`@neondatabase/serverless`), Vercel (`hobby`).  
**Date:** 2027-01-02  
**Automated Verification:** `npx tsc --noEmit` (0 errors) • `npx jiti tests/run-all.ts` (see latest run) • `npm run build` (`162/162` routes).

> **Important honesty note:** Google rankings, indexing timelines, and rich-result appearance are **never guaranteed**. No fake Google verification codes, reviews, ratings, licences, or GST numbers are included anywhere in the codebase.

---

## 1. SEO Improvements Completed
- Dynamic unique title, meta description, canonical URL, Open Graph metadata, and breadcrumbs across `/`, `/category/[slug]`, `/coimbatore/[locality]`, `/shop/[id]`, and `/product/[id]`.
- Unlimited database-driven categories (`marketplace_categories`) and relational subcategories (`marketplace_subcategories`).
- **New Bilingual Tanglish Search Aliases** (`src/lib/search-aliases.ts`): matches `meen` ↔ `fish`, `kozhi` ↔ `chicken`, `aatu kari` ↔ `mutton`, `muttai` ↔ `eggs`, `eraal` ↔ `prawns`, `nandu` ↔ `crab`, `kanava` ↔ `squid`, `vanjaram` ↔ `seer`, `vaval` ↔ `pomfret`, etc. without false cross-category matches.
- **Google Business Profile Partner Guide** embedded inside `/partner` → `Shop` → `Ads` (with Copy Shop Link & downloadable Shop QR Code; explicitly notes FissoFish does not auto-verify GBP listings).
- Zero hardcoded Gandhipuram defaults; Swiggy-style manual/one-click GPS location selection.

## 2. Google Search Console & GA4 Connection Guide
No verification code or Measurement ID is invented or hardcoded. To connect live accounts:
1. **Google Search Console:** Add domain property `fissofish.in` via DNS TXT record on Hostinger, verify ownership, and submit `https://fissofish.in/sitemap.xml`.
2. **Google Analytics 4:** Create a GA4 web data stream for `https://fissofish.in`, set `NEXT_PUBLIC_GA_MEASUREMENT_ID` in Vercel Production env vars, and verify `add_to_cart` / `view_item` / `purchase` events in GA4 DebugView (deduped by order ID).
3. **Google Merchant Center:** Feed endpoint is live at `https://fissofish.in/merchant-feed.xml` (verify product policy compliance before submission).

## 3. Sitemap & Robots.txt
- Live verified: `/robots.txt` (`200`), `/sitemap.xml` (`200`), `/merchant-feed.xml` (`200`).
- `src/app/robots.ts` explicitly disallows `/api/`, `/admin`, `/partner`, `/owner`, `/dashboard`, `/shop-admin`, `/track/`, `/bill/`, `/cart`, `/checkout`, `/account`, `/orders`, `/wishlist`, `/subscriptions`, `/login`, and `/register`.
- `src/app/sitemap.ts` includes only enabled categories, `isShopPubliclyIndexable` (active, approved, non-demo) shops, and their published products.

## 4. Structured Data
- Real-DB JSON-LD (`Organization` / `LocalBusiness` / `Product` / `Offer` / `BreadcrumbList`) sanitized with `safeJsonLd()` (escapes `<` to `\u003c`).
- Zero fake ratings (`4.8` default removed; rating omitted when no verified reviews exist) and zero fake prices/delivery guarantees.

## 5. Live Route Verification (HTTP Status)
Verified against `https://fissofish.in`:
- Public & SEO: `/` (`200`), `/robots.txt` (`200`), `/sitemap.xml` (`200`), `/merchant-feed.xml` (`200`), `/category/fish` (`200`), `/category/chicken` (`200`), `/category/mutton` (`200`), `/category/eggs` (`200`), `/shop/ar-fish-house` (`200`).
- Legal & Trust: `/privacy` (`200`), `/terms` (`200`), `/partner-terms` (`200`), `/refund-policy` (`200`), `/shipping-delivery` (`200`), `/cookies` (`200`), `/grievance` (`200`), `/contact` (`200`).
- Customer & Tracking: `/cart` (`200`), `/orders` (`200`), `/account` (`200`), `/track/TEST-001` (`200`).
- Portals: `/partner` (`200`), `/admin` (`200`), `/admin/locations` (`200`).

## 6. Security Audit Findings
- **Secret Scan (`src/`):** **PASS** — Zero hardcoded JWTs, private keys, or `service_role` / `RAZORPAY_KEY_SECRET` values exposed in client code (`NEXT_PUBLIC_*` / `VITE_*`).
- **Auth & RBAC:** All `/api/admin/*` routes enforce `requireAdmin(request, resource, action)` + AAL2 MFA; partner routes enforce `owner.shopId` isolation; client `order_attributed` ad tracking returns `400` (server-only).
- **Payments & Inventory:** Razorpay HMAC-SHA256 verification + raw-body webhook idempotency + atomic CAS stock decrements (`tests/payments-inventory-recovery.test.ts` passed).
- **Multi-Shop Cart:** Shop-grouped cart keeps independent shops isolated during checkout (`writeShopItemsIntoPersistedCart()`).
- **Error Boundaries:** `src/app/error.tsx`, `src/app/global-error.tsx`, and `src/app/not-found.tsx` are all present.
- **CSV Safety:** Formula-injection neutralization (`escapeCsvCell()`) applied to Partner & Admin CSV exports.

## 7. Database Backup & Migration Status
- **Runtime DB:** Neon PostgreSQL (serverless). Idempotent additive DDL lives in `src/lib/*-db.ts` and never truncates or deletes existing records.
- **Supabase Mirror SQL Migrations:** Phases 1, 3, 4, 5, 6, and 7 RLS mirror SQL files are versioned in `supabase/migrations/`.
- **Action Required (External):** Verify Neon point-in-time restore / scheduled backup retention tier inside the Neon console before scaling traffic beyond pilot shops.

## 8. Issue Register & Severity Classification

### Critical (Launch Blockers for Online Card/UPI Gateway Mode)
- None in repository source code. **Online Razorpay checkout remains intentionally gated OFF** (`payment_gateway_razorpay: false`) until live `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` are configured in Vercel.

### High (External Account / Legal Verification Required)
1. **Resend DNS Verification (`fissofish.in` on Hostinger):** Add `DKIM`, `SPF`, and `DMARC` records so transactional OTP & order emails land in primary inboxes.
2. **SMS / WhatsApp OTP Credentials:** Configure `FAST2SMS_API_KEY` / `MSG91_AUTH_KEY` / `TWILIO_ACCOUNT_SID` or `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID` if enabling SMS/WhatsApp OTP delivery.
3. **Legal / FSSAI Review:** Qualified Indian legal/CA counsel should verify Terms, Privacy (DPDP), FSSAI licensing requirements per seller, and GST applicability before scaling.
4. **Live `pigeon` Category Check:** `pigeon` is defaulted `false` in seed code, but verify in `/admin/categories` whether live DB should remain enabled or restricted OFF pending legal/compliance approval.

### Medium (Functional Enhancements / Polish)
1. **Server-side Customisation Surcharges:** `product_customisation_options` (`extra_charge_inr > 0`) display accurately in PDP UI, but should be re-read from SQL inside `POST /api/marketplace` `create_order` before charging paid add-on options.
2. **Duplicate Storefront Header on `/shop/[slug]`:** `ShopBrandBannerAndShare` renders `StorefrontHeader`, and `MarketplaceApp` renders a second inner `Fisso` header beneath the hero.
3. **Public Collection Shelves:** `shop_collections` CRUD is live in `/partner`, ready to be rendered as curated shelves on `/shop/[slug]`.
4. **Homepage Duplicate Preview Cards:** `Popular & Available Now` can overlap `Featured Fish & Seafood` when a small catalog is live.
5. **Authenticated Sandbox E2E:** Run controlled partner/admin/customer account smoke tests (plus Lighthouse mobile/desktop Core Web Vitals audit) once external email/payment test keys are active.

### Low
1. Pre-existing Turbopack dynamic-filesystem warning in `src/app/api/media/route.ts:183`.
2. Subcategory auto-seeds reuse parent category thumbnails until customized in `/admin/categories`.
3. `platform_locations` table is live and ready to replace static locality lists across SEO pages & customer location pickers when expanding beyond Coimbatore.
4. Vercel Hobby plan is at `2/2` daily crons (`cron-expiry`, `daily-offers`).
