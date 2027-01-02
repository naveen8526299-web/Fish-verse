# FissoFish 2027 — Final Master QA & Production Readiness Report

**Live URL:** https://fissofish.in  
**Stack Reality:** Next.js 16.5.1 (App Router, Turbopack) + React 19.3.1 + TypeScript 5 + Tailwind CSS v4.3.3 + Neon PostgreSQL (`@neondatabase/serverless`) + RLS mirror migrations in `supabase/migrations/`.

## A. Project Audit Summary
- Audited routes, APIs, auth/RBAC, payments, multi-category storefront, search, delivery, growth CRM, system health, PWA, SEO, and existing `mobile/` Capacitor projects.
- Confirmed **zero `fcategory` route typos** anywhere in `src/`, `public/`, `tests/`, or `supabase/`.
- Confirmed **zero leaked `service_role` / private secret keys** in client or `NEXT_PUBLIC_*` / `VITE_*` variables.
- Preserved all real customer, shop, product, order, and payment records (zero destructive DB cleanup).

## B. Bug Fixes Applied in Final Master Pass
| Severity | Issue | Root Cause | Files Modified | Fix & Verification |
| :--- | :--- | :--- | :--- | :--- |
| HIGH | `/search?q=meen` returned Chicken items from `AR FISH HOUSE` | Live DB rows store legacy `waterType: "SEA FISH"` on two chicken items (`677326bc-...`, `d8d77e23-...`), and search matched `waterType` for all categories | `src/components/search/SearchMarketplaceClient.tsx` | Included `waterType` in search haystack only when `itemCategory === "fish"`; avoided silent prod DB mutation |
| MEDIUM | Hardcoded `"Gandhipuram"` coordinates copy & fake `"Senthil K"` default rider in `/admin/delivery` | Static placeholder defaults | `src/app/admin/delivery/page.tsx` | Removed fake rider default & arbitrary Gandhipuram copy; added 3-mode fulfilment status cards (Mode B gated OFF) |
| MEDIUM | Shop header rendered below hero on `/shop/ar-fish-house` and wrapped onto 2 lines at 1280px | `ShopBrandBannerAndShare` rendered above `MarketplaceApp` header; header search width exceeded 1280px row | `src/components/marketplace/MarketplaceApp.tsx`, `src/app/shop/[id]/page.tsx` (`e56c427`) | Added `topBannerSlot` prop; verified single-row `69px` header at `y=0` live |
| LOW | Native `<select>` `"Relevance"` text top-aligned with double chevron in `/search` | macOS/Chromium native select rendering | `src/components/search/SearchMarketplaceClient.tsx` | Replaced native `<select>` with accessible 1-tap pill segmented control (`Relevance`, `Price ↑`, `Price ↓`) |
| LOW | Turbopack whole-project tracing warning in build | Dynamic `path.join(uploadDir, filename)` | `src/app/api/media/route.ts` | Added `/*turbopackIgnore: true*/` (UUID filename strictly validated above) |
| LOW | `StorefrontHeader` search icon linked to `/#search-section` | Pre-Phase-13 anchor | `src/components/layout/StorefrontHeader.tsx` (`e56c427`) | Updated to `/search` (verified live on `/offers`) |

## C. Feature Test & Classification Matrix (Honest Status)
| Area | Status | Notes |
| :--- | :--- | :--- |
| Multi-page customer website (`/`, `/category/*`, `/shop/*`, `/product/*`, `/search`, `/offers`, `/help`, `/partner-with-us`, 404) | PASS | Verified builds & live HTTP checks |
| Subcategory SEO pages (`/category/[slug]/[sub]`) | PASS | Verified `/category/fish/seawater-fish`, `freshwater-fish`, `prawns`, `crabs` (`200`) |
| Multi-shop cart & per-shop checkout | PASS | Verified live in Phase 8 browser QA |
| Bilingual EN/TA/Tanglish search (excluding non-fish `waterType`) | FIXED | Verified unit tests + live deployment after push |
| Partner dashboard & onboarding | PASS | Owner-isolated APIs; authenticated live E2E not run against prod accounts |
| Super Admin dashboard, RBAC & AAL2 MFA | PASS | Unauth APIs return `401`; AAL2 enforced server-side |
| Admin System Health & Maintenance toggle (`/admin/system-health`) | FIXED | Real DB ping, storage, webhook count, env-presence booleans (zero secrets), audit-logged flags |
| Shop Acquisition CRM (`/admin/growth`) & Tamil Nadu city readiness | FIXED | Real table `shop_acquisition_leads` + RLS mirror SQL + duplicate phone guard + manual EN/TA templates |
| Central Delivery Network (`/delivery`) | PARTIAL | Intentionally gated OFF (`fissofish_delivery_network=false`); zero fake drivers/GPS |
| Razorpay live online payments | BLOCKED | Live `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` missing; `payment_gateway_razorpay` stays OFF |
| Email (Resend) & SMS/WhatsApp OTP delivery | BLOCKED | Hostinger DNS (`DKIM`/`SPF`/`DMARC`) & SMS/WhatsApp tokens pending |
| AI/ML Levels 1–2 (assistant, alerts, forecast, EN/TA copy, recs, risk flags) | PASS | Deterministic TS/SQL (`₹0/mo`, zero PII egress) — explicitly NOT claimed as trained ML |
| AI/ML Level 3 (trained ML / collaborative filtering) | NOT TESTED | Deferred until multi-month order volume warrants it |
| Web manifests & Service Workers (`v2`, `offline.html`) | PASS | Static assets & private exclusions verified; physical-device install/push NOT tested |
| Background OS Web Push delivery | BLOCKED | Needs server-side VAPID keys + `push_subscriptions` table |
| Native Android/iOS builds & Store publishing | BLOCKED | `mobile/` Capacitor iOS scaffold exists; Apple (\$99/yr), Play (\$25), Android SDK & signing keys required |

## D. Security Results
- **Secrets Scan:** Zero secrets leaked to `src/` client bundles or `NEXT_PUBLIC_*` / `VITE_*`.
- **Auth & Isolation:** HMAC cookies, AAL2 admin MFA, owner-isolated `/api/partner/*`, admin-only `/api/admin/*`, strict RLS mirror SQL for all additive tables including `shop_acquisition_leads`.
- **Payment Integrity:** Server-side price, stock CAS, delivery fee, and coupon recomputation; webhook raw-body HMAC checks; client `order_attributed` rejected (`400`).

## E. Extra Enhancements Added (Phases 14–20)
- `/admin/system-health` + `/api/admin/system-health` (real health & maintenance controls)
- `/admin/growth` + `/api/admin/growth` + `src/lib/growth-db.ts` (Shop Acquisition CRM, 11 stages, duplicate guard, EN/TA templates, TN city readiness)
- `/partner-with-us` (public honest partner acquisition landing page)
- `/delivery` (honest gated central delivery network status page)
- `supabase/migrations/20270102_phase17_growth_leads_and_delivery_gate.sql` (strict RLS mirror SQL)
- `docs/PHASE_15_LAUNCH_OPERATIONS_AND_RELEASE.md`, `docs/PHASE_18_ENTERPRISE_ARCHITECTURE_AND_ROADMAP.md`, `docs/PHASE_20_MOBILE_APP_STRATEGY_AND_READINESS.md`
- `src/app/robots.ts` updated (disallows `/delivery`, allows `/partner-with-us`, `/offers`, `/help`) & footer links added.

## F. Remaining Issues & Unverified Items
1. Manually clear legacy `waterType: "SEA FISH"` on the two live `AR FISH HOUSE` chicken products in `/partner/` or `/admin/products`.
2. Wire server-side `product_customisation_options` surcharge lookup if/when checkout UI submits paid add-on customisation options.
3. Run isolated staging load tests (Neon branch) before claiming specific concurrent user capacity.
4. Run Lighthouse & physical-device Android/iOS PWA/Capacitor tests on real hardware.
5. Complete legal/FSSAI/GST review, Google Search Console `/sitemap.xml` submission, GA4 ID setup, and Neon backup retention confirmation.

## G. Go-Live Recommendation
- **Approved for controlled soft launch** (Shop-Managed Delivery / Self-Pickup / manual UPI or COD) once external Resend DNS verification is complete.
- **Hold live automated online payments & central delivery dispatch** until Razorpay live credentials, verified delivery riders, and staging smoke tests pass.
