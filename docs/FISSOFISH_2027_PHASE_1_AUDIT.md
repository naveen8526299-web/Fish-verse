# FissoFish 2027 — Phase 1 Technical Audit & Dependency Map

- **Date:** 2027-01-02 (IST)
- **Live Site:** https://fissofish.in (serving commit `9f24ae9`)
- **Authoritative Runtime Stack:** **Next.js 16.5.1 (App Router, Turbopack) + React 19.3.1 + TypeScript 5 + Tailwind CSS v4.3.3 + Neon PostgreSQL (`@neondatabase/serverless`)**
- **Legacy / Inactive Stack:** Supabase (`@supabase/supabase-js`, 23 SQL files in `supabase/migrations/`, 18 Edge Functions in `supabase/functions/`) is NOT configured in `.env.local` and returns `null` at runtime.

## 1. Existing Architecture & Key Hotspots
- **Total routes:** 69 `page.tsx` routes + 78 `route.ts` API/feed handlers under `src/app/`.
- **Database tables:** 76 `CREATE TABLE IF NOT EXISTS` definitions lazily initialized across 9 server libs (`neon-db.ts`, `categories-db.ts`, `admin-db.ts`, `partner-ops-db.ts`, `commerce-v3-db.ts`, `loyalty-db.ts`, `legal-db.ts`, `seo-analytics-db.ts`, `rate-limit.ts`).
- **Relationships:** Only 10 SQL `REFERENCES` foreign keys exist in `src/lib/*.ts`; most cross-table links use flat `TEXT` IDs (`shop_id`, `product_id`, `order_id`) referencing the single JSONB state row `fv_marketplace_state` (`id = 'primary'`).
- **Monolith client components:** `OwnerPortalClient.tsx` (3,934 lines), `MarketplaceApp.tsx` (3,102 lines), `CartAndCheckoutDrawer.tsx` (2,047 lines).
- **Static media assets:** 19 `.webp` photos in `public/images/` (`hero-seer-editorial`, `seer-fish`, `dam-fish-rohu`, `fish-fillets-cut`, `pomfret-crab`, `prawns-snapper`, `cat-chicken`, `cat-mutton`, `cat-eggs`, `cat-pork`, `cat-duck`, `cat-quail`, `cat-turkey`, `cat-pigeon`, `cat-curry-cut`, `cat-fry-slices`, `cat-marinated-pack`, `counter-display`, `ocean-hero`).
- **Hosting limits:** Vercel Hobby plan (**2/2 daily crons already used**: `/api/admin/cron-expiry` at `0 1 * * *` and `/api/cron/daily-offers` at `0 3 * * *`).

## 2. Reusable Existing Systems (Zero Duplication)
- **Categories & Ads:** `marketplace_categories`, `shop_category_approvals`, `shop_advertisements` (`src/lib/categories-db.ts`). Regulated category `pigeon` remains strictly OFF by default until admin/legal verification.
- **Customer Engagement:** `customer_favourites`, `shopping_lists`, `scheduled_orders`, `loyalty_accounts`, `loyalty_transactions`, `membership_tiers` (`src/lib/loyalty-db.ts`, `/api/loyalty`).
- **Order & Price Integrity:** `POST /api/marketplace` (`action: "create_order"`) enforces `product.shopId === shop.id`, live stock checks (`OUT_OF_STOCK` / `INSUFFICIENT_STOCK`), server-side pack/slot pricing recomputation, `CUT_REQUIRED`, and `SHOP_CLOSED` race guards.
- **Auth Isolation:** Admin scrypt + AES-256-GCM TOTP MFA (`aal2`) + RBAC; Owner/Staff HMAC cookie `fv_owner_id`; Customer HMAC cookie `fv_customer`.

## 3. Confirmed Bugs & Gaps Fixed in Phases 1–3
1. **Non-fish prep chip leakage:** `ChooseCutPanel.tsx` and `MarketplaceApp.tsx` showed fish options (`"Include Head & Tail"`, `"Keep Roe / Eggs"`) on non-fish items (chicken/mutton/eggs).
2. **Homepage disconnected from Neon categories & ads:** `src/app/page.tsx` fetched `initialCategories` and `initialAds`, but `MarketplaceApp.tsx` accepted and ignored them; `CategoryHubSection` had 0 imports.
3. **Hardcoded category pills & SEO routes:** Homepage switcher hid `pork`, `duck`, `quail`, `turkey` and custom categories; `/category/[slug]` 404ed any new admin-created category not in `SEO_CATEGORIES`.
4. **No Admin create/edit/soft-delete for unlimited categories:** `src/app/api/categories/route.ts` supported only `GET` and `PATCH`.
5. **Hardcoded `/coimbatore/gandhipuram` breadcrumb links:** Found in `src/app/shop/[id]/page.tsx` and `src/app/coimbatore/[locality]/page.tsx`.
6. **Refund payout reconciliation by mutable `shop_name`:** `admin_refund_requests` lacked `shop_id` (Phase 8 P2 finding).
7. **Missing customer/partner/admin routes:** `/wishlist`, `/subscriptions`, `/account`, `/cart`, `/checkout`, `/partner/{products,categories,orders,store-design,advertisements,analytics,settings}`, `/admin/products`, `/admin/advertisements`.
8. **Silent cart wipe on shop switch:** Switching shops cleared the cart with only a toast instead of asking confirmation first.

## 4. Remaining External Dependencies & Later-Phase Roadmap
- **External DNS blocker:** `fissofish.in` needs Resend DKIM/SPF/DMARC DNS records in Hostinger and updated `RESEND_FROM_EMAIL` in Vercel to deliver emails beyond the owner inbox.
- **External secrets unset:** Razorpay live keys (`payment_gateway_razorpay` stays OFF), SMS/WhatsApp OTP provider keys, and Porter/Shiprocket tokens (`MANUAL_SMART` mode active).
- **Phase 5–7 Roadmap:** Partner Store Design editor backed by `shop_storefront_themes`, standalone Partner sub-pages extracted from `OwnerPortalClient.tsx`, append-only `payment_events` table to offload `fv_marketplace_state` JSONB growth, and PowerMapper/WCAG contrast & `<12pt` label sweep.
