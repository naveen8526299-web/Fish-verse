# FissoFish 2027 — Unified Platform Reference (Phases 22 & 23)

This single document describes what **actually exists** in the live repository and production deployment (`https://fissofish.in`).

## 1. Authoritative Technology Stack
- **Frontend & Server:** Next.js 16.5.1 (App Router, Turbopack), React 19.3.1, TypeScript 5, Tailwind CSS v4.3.3.
- **Authoritative DB:** Neon PostgreSQL (`@neondatabase/serverless`) with optimistic CAS (`mutateMarketplace()`).
- **RLS Mirror Migrations:** `supabase/migrations/` (additive SQL matching Neon schemas + strict RLS policy definitions).
- **Hosting & Crons:** Vercel (`iad1`), `2/2` Hobby daily crons (`cron-expiry`, `daily-offers`).

## 2. Canonical Route Registry
Authoritative typed list lives in [route-registry.ts](file:///Users/naveensv/fish%20shop%20/src/lib/route-registry.ts).
- **Customer Marketplace:** `/`, `/category/{fish,chicken,mutton,eggs}`, `/category/[slug]/[sub]`, `/shop/[id]`, `/product/[id]`, `/search`, `/offers`, `/help`, `/cart`, `/checkout`, `/orders`, `/track/[invoice]`, `/account`, `/rewards`, `/wishlist`, `/subscriptions`, `/ref/[code]`.
- **Distinct Corporate Ecosystem:** `/our-story`, `/our-platform`, `/partner-with-us`, `/business`, `/business/investor-information` (AAL2 admin gated), `/careers`, `/news`, `/press`.
- **Gated Delivery Network:** `/delivery` (disabled until `fissofish_delivery_network` is turned ON with verified riders).
- **Partner Portal:** `/partner` (plus clean redirect aliases `/partner/{inventory,ai-assistant,subscription}`).
- **Admin Ops (`AAL2 MFA + RBAC`):** `/admin`, `/admin/requests`, `/admin/growth`, `/admin/partner-success`, `/admin/shops`, `/admin/orders`, `/admin/customers`, `/admin/catalogue`, `/admin/categories`, `/admin/finance`, `/admin/payments`, `/admin/delivery`, `/admin/support`, `/admin/complaints`, `/admin/offers`, `/admin/ads`, `/admin/corporate`, `/admin/loyalty`, `/admin/reviews`, `/admin/analytics`, `/admin/ai-insights`, `/admin/locations`, `/admin/system-health`, `/admin/settings`.

## 3. Canonical Database Tables (Zero Duplicate Sources of Truth)
- **Marketplace State & Ops:** Neon JSON CAS store + relational `admin_ops_shops`, `admin_ops_orders` *(note: fixed `system-health` mismatch that briefly queried `admin_orders` instead of `admin_ops_orders`!)*, `admin_customers`, `admin_support_tickets`, `admin_alerts`, `admin_subscriptions`, `admin_audit_logs`, `payment_webhook_events`.
- **Multi-Category & Storefronts:** `marketplace_categories`, `marketplace_subcategories`, `shop_enabled_categories`, `product_variants`, `product_media`, `product_customisation_options`, `shop_collections`.
- **Ads & Funding Integrity:** `shop_advertisements`, `shop_ad_events` (deduped), `v3_coupons` (strict `partner_funded` vs `platform_funded`).
- **Expansion & Corporate:** `platform_locations`, `shop_acquisition_leads`, `corporate_enquiries`, `career_applications`, `corporate_news_posts`, `app_feature_flags`.

## 4. Unified Design System
- Canvas `#F8F7F2`, Ink `#102B2E`, Primary `#205651`, Soft Sage `#E7EFE9`, Warm Sand `#F2EAE0`.
- Typography: `Fraunces` (display), `Manrope` (UI/body/prices), `Noto Sans Tamil` (`line-height: 1.62` anti-clipping).
- Note: Legacy marketing pages (`/about`, `/platform`, `/solutions`) remain intact on the older navy theme until you decide to retire or redirect them to `/our-story` & `/our-platform`.

## 5. Auth, Roles, Payments & AI/ML Architecture
- **Roles:** Customer (HMAC cookie), Partner (owner-scoped HMAC cookie + `owner.shopId` isolation), Admin (6 RBAC roles in `src/lib/admin-types.ts`, AAL2 MFA + audit log).
- **Payments:** Server-side price/weight/stock/coupon recomputation; raw-body HMAC webhook checks; `payment_gateway_razorpay` stays **OFF** until live keys & webhook secrets exist.
- **Financial Separation:** Always separates **Gross Marketplace Sales (GMV)** from **Platform Revenue** (fees + subscriptions + paid ads) and **Partner vs Platform Promo Funding**.
- **AI/ML:** Strictly **deterministic TypeScript/SQL (Levels 1–2)** in `src/lib/intelligence-engine.ts` (`₹0/month`, zero PII egress). Level 3 trained ML deferred until sufficient multi-month clean order history exists.

## 6. Post-Launch 30 / 60 / 90-Day Operating Plan (No Fabricated Targets)
- **Days 1–30:** Monitor real Coimbatore orders via `/admin`, `/admin/partner-success`, and `/admin/system-health`; clear legacy `waterType: "SEA FISH"` on two live `AR FISH HOUSE` chicken items; verify Resend DNS (`DKIM`/`SPF`/`DMARC`) and collect genuine customer feedback.
- **Days 31–60:** Use `/admin/growth` CRM to onboard additional verified fish/chicken/mutton/egg shops; track real repeat purchase rate and checkout drop-offs; configure Razorpay live mode once merchant approval clears.
- **Days 61–90:** Review actual 30-day category GMV vs platform revenue (not profit until costs logged); verify Neon PITR backup retention & run isolated staging load tests before enabling any additional Tamil Nadu city.

## 7. Known Limitations & Remaining External Blockers
- Live Razorpay credentials & webhook secret (`BLOCKED`).
- Resend DNS (`DKIM`/`SPF`/`DMARC`), SMS/WhatsApp OTP keys (`BLOCKED`).
- Server-side VAPID keys + `push_subscriptions` table for OS Web Push (`BLOCKED`).
- Apple Developer (\$99/yr), Google Play (\$25), Android SDK (`gradle`/`adb`) for `mobile/` Capacitor store releases (`BLOCKED`).
- Isolated staging load test, physical-device PWA test, legal/FSSAI/GST sign-off, and Google Search Console `/sitemap.xml` submission (`NOT TESTED`).
