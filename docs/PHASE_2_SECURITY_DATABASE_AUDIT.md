# FissoFish — Phase 2: Deep Security & Database Audit

- **Date:** 2026-12-29 (IST)
- **Repository:** `https://github.com/naveen8526299-web/Fish-verse` (audited commit `HEAD = 5ac2389`, live deployment `https://fissofish.in`)
- **Mode:** Strictly **READ-ONLY** security and database audit. No production code, schemas, data, payment settings, or deployments were modified during Phase 2.
- **Executive Verdict:** **NOT READY FOR REAL-MONEY / MULTI-SHOP PRODUCTION LAUNCH.** Multiple **P0 Critical** authentication, IDOR/PII-leak, webhook fail-open, and private-media authorization flaws were confirmed in active Next.js API routes.

> **Evidence Rule:** Zero secret values, tokens, keys, or passwords appear in this report. Every finding cites exact file paths, line numbers, or migration names verified during this session. Simulated unit/contract checks are explicitly separated from unexecuted live multi-account database tests.

---

## 1. Authentication Assessment

| Surface | Mechanism | Password / Token Strength | Session Expiry & Invalidation | Brute-Force Protection | Issues Found |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Customer (Password)** | `POST /api/auth/account` (`customer_signup`, `customer_login`) → `fv_customer` HttpOnly cookie | Per-user salted `scrypt` (`src/lib/marketplace.ts:70-86`), `validateStrongPassword` (`src/lib/security.ts:32-52`, min 8 chars, letter+digit, weak blocklist), auto-rehash legacy SHA-256 | **30-day stateless HMAC cookie** (`src/lib/customer-session.ts:162-168`). Logout (`POST /api/auth/otp` `logout_customer`) only clears cookie; **NO server-side revocation** on logout or password reset. | `checkSharedRateLimit` (`customer_login`: 10/15m per IP+identifier; `customer_signup`: 6/1h per IP) | **P0:** `customer_signup` does NOT verify `phone`/`email` via OTP before inserting into `fv_customers` & binding `verifiedPhones` (L102). **P1:** Password reset (`confirm_reset_password`) does not invalidate stolen cookies. |
| **Customer (OTP)** | `POST /api/auth/otp` (`send`, `verify`) via Email / SMS / WhatsApp | `crypto.randomInt(100000, 1000000)` CSPRNG (`src/lib/otp-service.ts:41-43`), HMAC-SHA256 hashed, 10m expiry, 25s resend cooldown, 5 wrong attempts. Fails closed (`503`) in prod if no provider configured. | Same 30-day stateless `fv_customer` cookie. | `otp_send`: 5/15m per IP+dest; `otp_verify`: 10/15m per IP+dest. | **P0 (CRITICAL):** `customer_login` OTP verify (`src/app/api/auth/otp/route.ts:273-309`) accepts unverified `body.phone` (on email OTP) or `body.email` (on SMS/WA OTP), writes it into `fv_customers` (merging/overwriting existing rows by phone first!), and adds it to `session.verifiedPhones` / `verifiedEmails`! **P2:** `verifyNeonOtpChallenge` (`src/lib/neon-db.ts:575-597`) uses non-timing-safe `!==` and non-atomic check-then-increment on `attempts` (race allows >5 guesses). |
| **Customer (Password Reset)** | `POST /api/auth/account` (`request_reset_otp`, `confirm_reset_password`) | Enforces `validateStrongPassword` (`L251`), 6-digit OTP verification required, `devPreviewCode` gated to `NODE_ENV !== "production"`. | Does **not** revoke active customer/owner cookies after reset. | `reset_otp_req`: 5/15m **per IP only** (no per-destination cap — rotating IPs can spam a victim); `reset_otp_confirm`: 8/15m per IP. | **P2:** `scope === "partner"` returns `404 "No Partner or Staff account matched..."` (L318-329) — **account enumeration**. **P2:** IP-only OTP reset limit allows SMS/email bombing from distributed IPs. |
| **Partner / Shop Owner & Staff** | `POST /api/owner` (`login`, `signup`, `add_staff`, `toggle_staff`, `delete_staff`) → `fv_owner_id` HttpOnly cookie | Per-user salted `scrypt`, `validateStrongPassword` on `signup` & `add_staff` (NOT enforced on `otp` `owner_signup` L311-319 which falls back to random UUID if `<6` chars). Staff role checked (`OWNER`, `MANAGER`, `BILLING`, `CUTTING_DESK`, `DISPATCH`). | **7-day stateless HMAC cookie** (`src/lib/owner-auth.ts:46-54`). Deleted/paused staff are re-checked against `state.staffMembers` per request (good). Logout only clears browser cookie; **no revocation on password reset**. | `owner_login`: 8/15m per IP+email; `owner_signup`: 5/1h per IP. | **P1:** Secret fallback coupling across `OWNER_SESSION_SECRET`, `CUSTOMER_SESSION_SECRET`, `ADMIN_SESSION_SECRET`, `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (`owner-auth.ts:9-17`). **P2:** `POST /api/auth/otp` `send` (`owner_login`, L253-270) returns `404` on unknown email/phone — account enumeration. **P2:** `owner_signup` sets `isOpen: true` on `status: "pending"` shop (`otp/route.ts:386`, `owner/route.ts:381`). |
| **Super Admin** | `POST /api/admin/auth/login`, `/mfa`, `/logout`, `/bootstrap` → `fisso_admin_session` HttpOnly cookie | `scrypt` (`src/lib/admin-auth.ts:26-40`), **TOTP 2FA (`AAL2`) enforced** on `requireAdmin()` (`admin-auth.ts:336-346`), AES-256-GCM encrypted `totp_secret_enc`. | **Stateful DB-backed `admin_sessions`** (SHA-256 hashed token, 12h expiry, configurable 30m idle timeout, deleted server-side on logout at `logout/route.ts:15`). | DB-backed `admin_login_attempts` lockout (default 5 failures / 15m per email OR IP) + `raiseSecurityAlert` (`critical`). | **P1:** Static hardcoded fallback encryption key `"fisso-dev-fallback-key-change-in-production"` at `src/lib/admin-auth.ts:21` when `ADMIN_SESSION_SECRET`, `ADMIN_TOTP_KEY`, and `DATABASE_URL` are all unset. **Note:** `admin/auth/bootstrap` locks once `countAdminUsers() > 0` (must verify live count > 0 in Vercel/Neon). |
| **Cookie / CSRF Flags** | `httpOnly: true`, `sameSite: "lax"`, `secure: NODE_ENV === "production"`, `path: "/"` | Timing-safe HMAC verification (`crypto.timingSafeEqual`) on customer, owner, device, and admin tokens. | **No `src/middleware.ts` / `src/proxy.ts`**, no explicit Origin/Referer CSRF check on mutating endpoints. | `sameSite: "lax"` blocks most cross-site POST CSRF on modern browsers, but does not protect against same-site subdomain attacks. | **P2:** Add explicit Origin/Referer verification on state-changing `POST`/`PATCH`/`DELETE` API routes (except signed external webhooks). |

---

## 2. Database Security Assessment (Neon Primary vs Supabase Secondary)

- **Authoritative live database:** **Neon PostgreSQL** (`@neondatabase/serverless`), using `fv_marketplace_state` (single JSONB row `id = 'primary'` with optimistic `version` CAS column) plus `6` `fv_*` relational tables (`src/lib/neon-db.ts`), `26` `admin_*` / ops tables (`src/lib/admin-db.ts`), and `api_rate_limits` (`src/lib/rate-limit.ts`). Because the Next.js server connects directly with `DATABASE_URL`, **Supabase RLS does NOT protect Neon queries** — Neon security depends 100% on Next.js API route authorization (which currently has confirmed P0/P1 flaws documented in Sections 4, 5, and 9).
- **Secondary / Optional database:** **Supabase** (`22` SQL migrations in `supabase/migrations/`, `82` tables, `2` views, `10` triggers, `15` `SECURITY DEFINER` functions, `18` Edge Functions).
  - **Strength:** Every `SECURITY DEFINER` function (`15/15`) sets `SET search_path = public`. Audit log triggers (`admin_audit_logs`, `policy_acceptances`, `user_consent_logs`, `loyalty_audit_logs`) enforce immutability.
  - **Critical Supabase migration gaps found:**
    1. **`12` tables created in `20261229_fissofish_rewards_and_retention.sql` run *after* `20261225_security_rls_and_storage_audit.sql` and have `ENABLE ROW LEVEL SECURITY` omitted** (`RLS OFF` if migrated chronologically without re-running `20261225`).
    2. **`customer_addresses`** still carries the legacy `002_fishverse_v2_upgrade.sql` policy `"Users manage addresses by phone header"` (`USING (customer_phone = current_setting('request.headers', true)::json->>'x-customer-phone')`) — **any anonymous caller can spoof the HTTP header to read/modify/delete any customer's addresses!**
    3. **`orders`** still has the permissive `orders_insert_authenticated_only` policy (`20261221_security_hardening.sql`) without restricting `payment_status`, AND `orders_shop_update` allows shop members to update arbitrary columns (including `grand_total`, `platform_fee`, `payment_status`) without a column-guard trigger.
    4. **`products`** policy `products_public_read_active` (`20261221_security_hardening.sql:55-76`) contains a broken `CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns ... column_name = 'status') THEN TRUE` branch — it evaluates to `TRUE` whenever `shops.status` exists, exposing products from `pending`/`suspended`/`rejected` shops!
    5. **`shops`** has **9 overlapping active policies** mixing legacy `owner_id` (`001`) and `owner_user_id` (`20261221+`).
    6. **`storage.objects`** still has unauthenticated anon upload `"Customers upload payment-proofs"` (`002_fishverse_v2_upgrade.sql`) AND overly broad authenticated upload `"fisso_private_proofs_upload"` (`20261225`).
    7. **Views (`user_current_consents`, `public_products_view`):** Static SQL scan does not show `security_invoker = true` explicitly set — PostgreSQL views default to `SECURITY DEFINER`-like owner privileges unless declared `WITH (security_invoker = true)` (verify in live Supabase if enabled).

---

## 3. Full RLS Policy Matrix (All 82 Supabase Migration Tables + `storage.objects`)

> **Important:** Policy counts reflect chronological replay of all `22` files in `supabase/migrations/`. Live Supabase state (`pg_tables` / `pg_policies`) was **not queried** directly in this read-only session (no live production DB mutations/queries run).

| Table name | RLS enabled | Policies found (after drops) | Security problem | Severity |
| :--- | :--- | :--- | :--- | :--- |
| `admin_alerts` | ON | `SELECT:admin_alerts_read (authenticated)` | None observed (admin-scoped) | Info |
| `admin_audit_logs` | ON | `SELECT:audit_logs_read (authenticated); SELECT:admin_audit_logs_read (authenticated)` | Duplicate policy (`20261220` + `20261221`); immutable trigger present; `aal2` required | Low (P3) |
| `admin_login_attempts` | ON | `SELECT:admin_login_attempts_admin_read (authenticated)` | None observed | Info |
| `admin_message_reads` | ON | `ALL:admin_message_reads_own (authenticated)` | None observed | Info |
| `admin_messages` | ON | `SELECT:admin_messages_read (authenticated)` | None observed | Info |
| `api_rate_limits` | ON | `ALL:deny_all_client_rate_limits (PUBLIC)` | Deny-all (service_role only) — good | Info |
| `app_feature_flags` | ON | `SELECT:fisso_flags_public_read (PUBLIC, U:TRUE); ALL:fisso_flags_admin_write (PUBLIC)` | Intentional public read; verify admin write checks `is_super_admin()` | Low (P3) |
| `app_notifications` | ON | `SELECT:app_notifications_select (authenticated); UPDATE:app_notifications_update_read (authenticated)` | Scoped to `is_super_admin()` or `is_shop_member` | Info |
| `bulk_inquiries` | ON | `ALL:bulk_inquiries_owner_manage (authenticated); INSERT:bulk_inquiries_auth_insert (authenticated)` | Legacy `s.owner_id` check (may fail if schema uses `owner_user_id`); any `auth.uid()` can insert leads for any shop | Medium (P2) |
| `canned_replies` | ON | `SELECT:canned_replies_admin_read (authenticated)` | None observed | Info |
| `content_blocks` | ON | `SELECT:content_blocks_public_read (anon, authenticated)` | Intentional public read | Info |
| `coupon_redemptions` | ON | `SELECT:coupon_redemptions_own_read (authenticated)` | None observed | Info |
| `coupons` | ON | `SELECT:coupons_public_active (anon, authenticated)` | Intentional public read | Info |
| **`customer_addresses`** | **ON** | **`ALL:Users manage addresses by phone header (PUBLIC)`**; `ALL:addresses_own (authenticated)` | **Header spoofing `x-customer-phone` exposes/mutates ANY customer's saved addresses (`002_fishverse_v2_upgrade.sql`)** | **P0 (Supabase)** |
| **`customer_favourites`** | **OFF** | `NONE` | **Created in `20261229` without `ENABLE ROW LEVEL SECURITY` — full PostgREST read/write if migrated** | **P1 (Supabase)** |
| `data_principal_requests` | ON | `SELECT:dpr_own_read (authenticated); INSERT:dpr_own_insert (authenticated)` | None observed | Info |
| `delivery_bookings` | ON | `ALL:Owners manage delivery bookings (authenticated)` | Verify `owner_id` vs `owner_user_id` column consistency | Low (P3) |
| `delivery_events` | ON | `SELECT:Owners view delivery events (authenticated)` | Verify `owner_id` vs `owner_user_id` column consistency | Low (P3) |
| `delivery_settings` | ON | `ALL:Owners manage delivery settings (authenticated)` | Verify `owner_id` vs `owner_user_id` column consistency | Low (P3) |
| `fish_catalog_info` | ON | `SELECT:fisso_fishinfo_public_read (PUBLIC, U:TRUE); ALL:fisso_fishinfo_admin_write (PUBLIC)` | Intentional public read | Info |
| `fish_catalogue` | ON | `SELECT:fish_catalogue_public_approved (anon, authenticated)` | Intentional public read | Info |
| `freshness_claims` | ON | `ALL:freshness_claims_owner_manage (authenticated); INSERT:freshness_claims_auth_insert (authenticated)` | Any `auth.uid()` can insert claim on any shop's order; uses `s.owner_id` | Medium (P2) |
| `grievance_tickets` | ON | `SELECT:grievance_own_read (authenticated)` | None observed | Info |
| `invoices` | ON | `SELECT:invoices_member_or_admin_read (authenticated)` | None observed | Info |
| `legal_compliance_settings` | ON | `SELECT:legal_settings_public_read (anon, authenticated)` | Intentional public read | Info |
| `legal_documents` | ON | `SELECT:legal_docs_public_read (anon, authenticated)` | Intentional public read | Info |
| `loyalty_accounts` | ON | `SELECT:fisso_loyalty_own_read (PUBLIC)` | Check `auth.uid()` binding | Info |
| **`loyalty_audit_logs`** | **OFF** | `NONE` | **Created in `20261229` without RLS — audit history exposed in Supabase PostgREST** | **P1 (Supabase)** |
| **`loyalty_rules`** | **OFF** | `SELECT:Public read loyalty rules (PUBLIC, U:TRUE)` | **RLS OFF — `anon`/`authenticated` can UPDATE/DELETE loyalty rules unless revoked!** | **P0/P1 (Supabase)** |
| **`membership_history`** | **OFF** | `NONE` | **Created in `20261229` without RLS — full read/write exposed** | **P1 (Supabase)** |
| **`membership_tiers`** | **OFF** | `SELECT:Public read membership tiers (PUBLIC, U:TRUE)` | **RLS OFF — writes not blocked by RLS** | **P1 (Supabase)** |
| **`notification_preferences`** | **OFF** | `NONE` | **Created in `20261229` without RLS — customer PII/preferences exposed** | **P1 (Supabase)** |
| `offers` | ON | `ALL:Owners manage own offers (PUBLIC); SELECT:offers_public_read_active (anon, authenticated)` | `offers_public_read_active` does not check `shops.status = 'active'`; `owner_id` drift | Medium (P2) |
| `order_items` | ON | `SELECT:order_items_read (authenticated)` | Scoped to customer or shop member | Info |
| `order_status_events` | ON | `SELECT:order_status_events_read (authenticated)` | None observed | Info |
| `order_status_history` | ON | `NONE` | Deny-all for anon/auth (service_role only) — good | Info |
| **`orders`** | **ON** | `ALL:Owners manage own orders (PUBLIC)`; `SELECT:orders_customer_or_shop`; `INSERT:orders_customer_insert`; `UPDATE:orders_shop_update`; `INSERT:orders_insert_authenticated_only` (2 branches in script) | **Permissive `orders_insert_authenticated_only` does not restrict `payment_status`; `orders_shop_update` allows modifying `grand_total`/`payment_status`/`platform_fee` unless trigger-guarded** | **P1 (Supabase)** |
| `partner_offers` | ON | `SELECT:partner_offers_read (authenticated)` | None observed | Info |
| `payment_events` | ON | `SELECT:Owners view own shop payment events (authenticated)` | Uses `s.owner_id` (check column drift vs `owner_user_id`) | Low (P3) |
| `payment_proofs` | ON | `SELECT:payment_proofs_rw (authenticated); INSERT:payment_proofs_insert (authenticated)` | `verification_status = 'pending'` enforced on insert — good | Info |
| `payment_webhooks` | ON | `SELECT:payment_webhooks_admin_read (authenticated)` | AAL2 admin only — good | Info |
| `payouts` | ON | `SELECT:payouts_member_or_admin_read (authenticated)` | None observed | Info |
| `platform_settings` | ON | `SELECT:platform_settings_public_read (anon, authenticated)` | Confirm no secrets stored in `platform_settings` | Low (P3) |
| `policy_acceptances` | ON | `SELECT:policy_acceptances_own_read; INSERT:policy_acceptances_own_insert` | Immutable trigger present — good | Info |
| `product_price_history` | ON | `SELECT:product_price_history_public_read (anon, authenticated)` | Intentional public read | Info |
| **`products`** | **ON** | `ALL:Owners manage own products (PUBLIC)`; **`SELECT:products_public_read_active (anon, authenticated)`** | **Broken `CASE WHEN EXISTS (... column_name='status') THEN TRUE` leaks products of `pending`/`suspended`/`rejected` shops** | **P2 (Supabase)** |
| `profiles` | ON | `ALL:profiles_own (authenticated)` | `id = auth.uid()` — verify `is_blocked`/`role` cannot be self-modified if present | Low (P3) |
| `referral_codes` | ON | `NONE` | Deny-all (service_role only) — good | Info |
| `referrals` | ON | `NONE` | Deny-all (service_role only) — good | Info |
| `refund_requests` | ON | `SELECT:refund_requests_member_or_admin_read (authenticated)` | None observed | Info |
| `reviews` | ON | `SELECT:reviews_public_visible`; `INSERT:reviews_customer_insert`; `SELECT:reviews_public_read_verified` | `reviews_public_read_verified` lacks `is_hidden = FALSE` and `shops.status = 'active'` check (OR overrides `is_hidden = FALSE`!) | Medium (P2) |
| **`reward_campaigns`** | **OFF** | `SELECT:Public read active reward campaigns (PUBLIC)` | **Created in `20261229` without RLS — writes not blocked** | **P1 (Supabase)** |
| **`reward_redemptions`** | **OFF** | `NONE` | **Created in `20261229` without RLS — redemption tampering / PII exposure** | **P0/P1 (Supabase)** |
| `role_permissions` | ON | `SELECT:role_permissions_read; SELECT:role_permissions_admin_read` | Duplicate policy (`aal2` required) | Low (P3) |
| **`scheduled_orders`** | **OFF** | `NONE` | **Created in `20261229` without RLS — customer orders exposed** | **P1 (Supabase)** |
| **`seller_achievement_history`** | **OFF** | `NONE` | **Created in `20261229` without RLS** | **P2 (Supabase)** |
| **`seller_achievements`** | **OFF** | `SELECT:Public read seller achievements (PUBLIC, U:TRUE)` | **Created in `20261229` without RLS — writes not blocked** | **P2 (Supabase)** |
| `seo_analytics_events` | ON | `INSERT:fisso_seo_ev_insert (PUBLIC); SELECT:fisso_seo_ev_owner_read (authenticated)` | Public event insert expected; add rate limit / Edge gate | Low (P3) |
| `seo_sitemap_logs` | ON | `SELECT:fisso_seo_logs_admin_read (PUBLIC)` | None observed | Info |
| `shop_advertisements` | ON | `SELECT:public_read_active_ads (PUBLIC)` | Intentional public read | Info |
| `shop_category_approvals` | ON | `NONE` | Deny-all (service_role only) — good | Info |
| `shop_complaints` | ON | `SELECT:shop_complaints_select (authenticated); INSERT:shop_complaints_insert (anon, authenticated)` | Unauth spam risk on public complaint insert; rate limit recommended | Low (P3) |
| `shop_delivery_zones` | ON | `SELECT:fisso_zones_public_read; ALL:fisso_zones_owner_manage` | None observed | Info |
| `shop_feature_overrides` | ON | `NONE` | Deny-all (service_role only) — good | Info |
| `shop_members` | ON | `SELECT:shop_members_read (authenticated)` | None observed | Info |
| `shop_products` | ON | `SELECT:shop_products_public_active; ALL:shop_products_member_all` | Properly checks `shops.status = 'active'` & `is_demo = FALSE` — good | Info |
| `shop_reviews` | ON | `SELECT:shop_reviews_public_select` | Properly checks `is_public = TRUE` / admin / member | Info |
| `shop_status_logs` | ON | `SELECT:shop_status_logs_owner_read` | None observed | Info |
| `shop_subscriptions` | ON | `SELECT:shop_subscriptions_member_read` | None observed | Info |
| `shop_time_slots` | ON | `SELECT:shop_time_slots_public_read; ALL:shop_time_slots_owner_manage` | None observed | Info |
| **`shopping_lists`** | **OFF** | `NONE` | **Created in `20261229` without RLS — customer data exposed** | **P1 (Supabase)** |
| `shops` | ON | **9 overlapping policies** (`Owners manage own shops`, `shops_public_active`, `shops_member_read`, `shops_owner_insert`, `shops_owner_update`, `shops_public_read_active`, `shops_owner_update_own`, `Shop owner can update own shop location`, `fisso_shops_public_seo_read`) | Legacy `owner_id` vs `owner_user_id` drift; verify `shops_owner_update_own` and location policy cannot override `status`/`is_demo` without trigger `trg_guard_shop_owner_update` | Medium (P2) |
| `subscription_payments` | ON | `SELECT:sub_payments_read_own_or_admin; INSERT:sub_payments_insert_own` | Forces `status = 'pending'` on insert — good | Info |
| `subscription_plans` | ON | `SELECT:subscription_plans_public_read` | Intentional public read | Info |
| `subscriptions` | ON | `ALL:subscriptions_owner_manage` | Uses `s.owner_id` drift | Low (P3) |
| `support_tickets` | ON | `ALL:tickets_own` | None observed | Info |
| `ticket_messages` | ON | `SELECT:ticket_messages_read` | None observed | Info |
| `user_consent_logs` | ON | `SELECT:user_consent_logs_own_read; INSERT:user_consent_logs_own_insert` | Immutable trigger present — good | Info |
| `user_roles` | ON | `SELECT:user_roles_read; SELECT:user_roles_admin_read` | Duplicate policy (`aal2` required) | Low (P3) |
| `wholesale_profit_batches` | ON | `ALL:Owners manage wholesale profit` | Verify `owner_id` vs `owner_user_id` | Low (P3) |
| **`storage.objects`** | ON | 16 active policies across `shop-assets`, `catalogue-media`, `kyc-documents`, `payment-proofs`, `parcel-photos`, `parcel-proofs`, `quality-claims` | **`Customers upload payment-proofs TO anon, authenticated` (`002`) allows unauthenticated uploads! `fisso_private_proofs_upload` (`20261225`) allows any `auth.uid()` to write into any folder! Bucket drift: `parcel-photos` vs `parcel-proofs`, `catalogue-media` vs `shop-assets`.** | **P0/P1 (Supabase)** |

**Totals:** `82` SQL migration tables (`70` with explicit `ENABLE ROW LEVEL SECURITY`, **`12` missing RLS** in `20261229_fissofish_rewards_and_retention.sql`), `13` tables with `0` active policies (deny-all when RLS is ON; fully open when RLS is OFF!).

---

## 4. Multi-Shop Isolation Test Results

Executed `npx jiti scratch/test_isolation_phase2.ts` (ephemeral non-production secrets, in-memory fixtures simulating **Customer A, Customer B, Shop A, Shop B, Super Admin**). **Live HTTP multi-account DB tests against production Neon/Supabase were NOT executed** because Phase 2 prohibits modifying production data or creating test accounts in production.

| Test ID | Scenario | Result | Evidence / Method |
| :--- | :--- | :--- | :--- |
| `ISO-1a` | Customer A helper-level read filtering vs Customer B | **PASS** (Unit) | `filterOrdersForCustomer`, `filterAddressesForCustomer`, `filterSubscriptionsForCustomer`, and `maskOrderPiiForPublicTracking` hide Customer B's order/address/subscription when session holds only A's verified phone. |
| **`ISO-1b`** | **Customer A -> B read bypass via unverified phone binding** | **FAIL** (Simulated + Static) | `save_address` (`L1365`), `create_subscription` (`L1578`), `create_order` (`L1114`), and `auth/otp` (`L309`) inject unverified `phone` into `session.verifiedPhones`. Simulation proved victim Order B & Address B leak immediately. |
| `ISO-2a` | Forged Customer HMAC cookie rejected | **PASS** (Unit) | `decodeCustomerSession` returned `null` on swapped payload + bad signature. |
| **`ISO-2b`** | **Customer A cannot modify Customer B's orders/subscriptions** | **FAIL** (Static) | `submit_payment_proof` (`L1122`), `submit_split_rating` (`L1450`), `create_quality_claim` (`L1468`), and `PATCH toggle_subscription` (`L1949`) lack ownership checks and return full arrays. |
| `ISO-3a` | Forged Owner HMAC cookie rejected | **PASS** (Unit) | `verifyOwnerSessionToken` returned `null` when `owner-a` signature reused with `owner-b-id`. |
| **`ISO-3b`** | **Shop A cannot read Shop B's orders** | **FAIL** (Static) | `verify_payment` (`L1272`), `save_sealed_parcel` (`L1798`), `razorpay/payment-link` (`L124`), `delivery/{book:86,manual:107,status:60,webhook:85}` return unfiltered `saved.orders` across ALL shops. |
| `ISO-4` | Shop A cannot update Shop B's products | **PASS** (Static) | `update_product` (`L2013`), `edit_product` (`L2221`), `delete_product` (`L2323`), `duplicate_product` (`L2343`) call `requireOwnerForShop(state, targetProd.shopId)` → `403`. *(Live HTTP test NOT executed.)* |
| `ISO-5` | Shop owners cannot self-approve shop `status` | **PASS** (Static) | `update_shop` (`L2474-2627`) whitelists fields and omits `status`/`isVerified`/`isDemo`. *(Caveat: `shopCategories` bypasses signup compliance approval — P2.)* |
| `ISO-6` | Customers cannot access `/api/admin/*` | **PASS** (Static + Prior Unauth Probe) | Distinct cookie (`fisso_admin_session`), DB-backed `admin_sessions`, `role_permissions`, `AAL2` TOTP. Prior live unauth probes returned `401`. |
| `ISO-7` | Partners cannot promote themselves to Admin | **PASS** (Static) | `state.owners` is isolated from `admin_users`/`user_roles`/`role_permissions`; `/api/owner` cannot write admin tables. |
| `ISO-8a` | Crypto & upload primitives (`scrypt`, `timingSafeEqualHex`, SVG magic bytes) | **PASS** (Unit) | Salted `scrypt`, constant-time compare, and SVG-disguised-as-PNG block all passed. |
| **`ISO-8b`** | **Private media isolation (`GET /api/media/[filename]`)** | **FAIL** (Static) | `canReadPrivateMedia()` (`src/app/api/media/[filename]/route.ts:21-29`) returns `true` for ANY owner OR ANY valid `fv_customer` cookie; `fv_media_assets` stores no `owner_id`/`shop_id`. |

**Executed script summary:** `TOTAL=12 PASS=8 FAIL=4`.

---

## 5. API Vulnerability Assessment (All 74 Routes)

Static inventory across all `74` `src/app/api/**/route.ts` files (`WM` = calls non-atomic `writeMarketplace()`, `RL` = rate-limited):

### 5A. Admin Routes (`32` routes)
- `27` operational routes use `requireAdmin(...)` (AAL2 TOTP + RBAC): `alerts`, `analytics`, `audit-logs`, `auth/support-mode`, `catalogue`, `complaints`, `compliance`, `content`, `cron-expiry`, `customers`, `delivery`, `finance`, `library` (**WM**), `loyalty`, `messages`, `offers`, `orders`, `overview`, `partner-offers`, `payments`, `reviews`, `seo`, `settings`, `shop-ops`, `shops`, `support`. *(Note: confirm `cron-expiry` supports cron bearer auth if invoked automatically, otherwise manual-only is safe.)*
- `admin/auth/login` (`POST`, **RL**): DB lockout + scrypt.
- `admin/auth/logout` (`POST`, `adminSess`), `admin/auth/me` (`GET`, `adminSess`), `admin/auth/mfa` (`GET,POST`, `adminSess`).
- `admin/auth/bootstrap` (`POST`, `NONE`): locked once `countAdminUsers() > 0` (verify live count > 0).
- `admin/seed-demo` (`POST`, `NONE`): **permanently disabled (`403`)** (`src/app/api/admin/seed-demo/route.ts:3-8`). Good.

### 5B. Core Marketplace, Auth, Customer & Partner Routes (`26` routes)
| Route | Methods | Guard | RL | WM | Confirmed Issues |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/api/marketplace` | GET, POST, PATCH | Mixed (`requireOwner`, `ownerSess`, `custSess`) | **-** | **WM** | **P0:** Unverified phone binding (`L1114`, `L1365`, `L1578`); unguarded `submit_payment_proof` (`L1122`), `submit_split_rating` (`L1450`), `create_quality_claim` (`L1468`), `toggle_subscription` (`L1949`); unfiltered `saved.orders`/`shops`/`freshnessClaims`/`bulkInquiries`/`stockAlerts`/`subscriptions`/`wholesaleBatches`/`deliverySettings` leaks; **10+ `writeMarketplace()` races**. **P2:** `update_shop` lets owners self-add restricted `shopCategories`; unverified `invoiceNumber` check grants `verifiedBuyer: true` in `create_review`. |
| `/api/auth/otp` | GET, POST | `ownerSess`, `custSess` | **RL** | - | **P0:** `customer_login` accepts unverified `body.phone` / `body.email` (`L273-309`). **P2:** `owner_login` email/phone enumeration (`404`); `owner_signup` skips `validateStrongPassword`; upstream `errBody.slice(0,140)` disclosure in `otp-service.ts`. |
| `/api/auth/account` | POST | `custSess` | **RL** | - | **P0:** `customer_signup` does not OTP-verify `phone`/`email` before overwriting/binding `fv_customers` + `verifiedPhones`. **P2:** Partner reset enumeration (`404`); IP-only reset OTP rate limit; active cookies not revoked on reset. |
| `/api/owner` | GET, POST | `requireOwner`, `ownerSess` | **RL** | - | Secret fallback coupling (`owner-auth.ts:9-17`); no revocation on logout/password reset. |
| `/api/media` | POST | `adminSess`, `ownerSess`, `custSess` | **RL** | - | **P1:** Customers can upload to `payment-proofs`/`quality-claims` with arbitrary `scopeId` (no order check). Cross-tenant SHA-256 dedup side-channel in `fv_media_assets` (`neon-db.ts:369-378`). |
| `/api/media/[filename]` | GET | `adminSess`, `ownerSess`, `custSess` | - | - | **P0:** `canReadPrivateMedia()` allows ANY owner or ANY customer cookie to read ANY private proof; `parcel-proofs` treated as public despite `20261225` marking it private. |
| `/api/maps` | GET, POST | **NONE** | **-** | - | **P2:** Unauthenticated open proxy to Google Maps Places/Geocode/DistanceMatrix API quota (if key set). `resolveGoogleMapsLinkServer` restricts hosts to Google Maps allowlist (`isAllowedMapsUrl`, good SSRF mitigation), uses `redirect: "manual"`, 6 hops, 6s timeout. *(Minor: `google-maps-server.ts` has `prefer-const` lint error.)* |
| `/api/messaging/webhook` | GET, POST | `waVerifyToken` (GET only!) | **-** | - | **P1 (NEW):** `POST` performs **ZERO `X-Hub-Signature-256` HMAC verification**! Anyone can forge inbound WhatsApp messages / `STOP` opt-outs into `fv_messages`. |
| `/api/ads`, `/api/analytics/track`, `/api/commerce`, `/api/integrations/status`, `/api/messaging`, `/api/notifications`, `/api/partner/{analytics,growth,ops}`, `/api/seo/assist`, `/api/storefront`, `/api/categories`, `/api/features`, `/api/loyalty`, `/api/fish-info`, `/api/slots`, `/api/system/capacity`, `/api/legal/{acceptance,consent,data-request,delete-account,grievance,settings}` | Various | See Section 5 inventory | Partial | - | `GET /api/commerce?mode=loyalty_summary` hardened (`401` when unauth). Lack of rate limiting on `/api/loyalty`, `/api/legal/*`, `/api/maps`, `/api/marketplace` (note `invoice+phone` lookup in `GET /api/marketplace` has no RL). |

### 5C. Delivery & Razorpay Routes (`11` routes)
| Route | Methods | Guard | WM | Confirmed Issues |
| :--- | :--- | :--- | :--- | :--- |
| **`/api/delivery/webhook`** | POST | `dlvSecret` (**FAIL-OPEN!**) | **WM** | **P0:** `if (webhookSecret && ...)` skips auth when `DELIVERY_WEBHOOK_SECRET` unset! Live probe returned `HTTP 200 {"received":true,"matched":false}`. Uses `!==` (non-timing-safe). Returns ALL `saved.orders`, `deliveryBookings`, `deliveryEvents`. |
| `/api/delivery/{book,manual,status}` | POST | `requireOwner` | **WM** | **P0:** All three return unfiltered `orders: saved.orders`, `deliveryBookings`, `deliveryEvents` across ALL shops (`book:86`, `manual:107`, `status:60`). |
| `/api/delivery/cancel` | POST | `requireOwner` | **WM** | Uses non-atomic `writeMarketplace()`. |
| `/api/delivery/quote` | POST | **NONE** | - | **P2:** Unauthenticated, no rate limit (may hit 3PL quote API quota if configured). |
| **`/api/razorpay/create-order`** | POST | **NONE** | - | **P1:** No caller ownership check (`order_id` only). Anyone with an `order_id` can mutate `paymentMethod` & create Razorpay orders. |
| **`/api/razorpay/verify-payment`** | POST | **NONE** | - | **P1:** No caller ownership check (`order_id` only). Good: verifies HMAC-SHA256 via `timingSafeEqualHex`. |
| `/api/razorpay/payment-link` | POST | `requireOwner` | **WM** | **P0:** Line `124` returns unfiltered `orders: saved.orders` across ALL shops. |
| `/api/razorpay/webhook` | POST | `rzpHmac` | - | Fails closed (`503 RAZORPAY_WEBHOOK_SECRET not configured` on live probe). **P1:** `settleRazorpayPaymentOnState()` (`razorpay-server.ts:229-243`) marks `advance_token` orders as `PAID` instead of `PARTIAL`/`token_paid`. Missing `refund.*` handlers. |
| `/api/razorpay/status` | GET | **NONE** | - | Returns boolean configuration status only (verify no key IDs/secrets leaked — safe if public-only). |

### 5D. Injection / XSS / Header Check
- **`0` occurrences** of `sql.raw`, `eval`, `new Function`, `child_process`, or `exec` across `src/`.
- All `dangerouslySetInnerHTML` wrap `safeJsonLd(...)` (`.replace(/</g, "\\u003c")`). `ThreeSpecimen.tsx:27` only clears `container.innerHTML = ""`.
- `vercel.json` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and `Content-Security-Policy` (`object-src 'none'`, `frame-ancestors 'none'`, `script-src` includes `'unsafe-inline'` for Next.js hydration).

---

## 6. Secret Exposure Assessment (Repo & Git History)

| Check | Result | Action Required |
| :--- | :--- | :--- |
| Tracked env/key files (`git ls-files`) | Only `.env.example` and `src/lib/server-secrets.ts` | Clean |
| Hardcoded secrets in `src/` | `0` real keys found (`admin-auth.ts:21` has a **static fallback dev key string** — flagged P1) | Remove static fallback in prod |
| Git history (`--all`) for `postgres(ql)://user:pass@` | **`0` commits** | Clean |
| Git history (`--all`) for `rzp_live_`, `sk_live_`, `AIza...`, `-----BEGIN ... PRIVATE KEY-----`, `EAA...`, `re_...`, `gh[pousr]_...`, `AKIA...` | **`0` commits** for every pattern | Clean |
| Git history (`--all`) for `eyJ[A-Za-z0-9_-]{10,}` | **1 false-positive commit:** `db96f20` (`Initial commit from Create Next App`) in `package-lock.json` (`len=30, parts=1` — NOT a JWT) | Clean (no JWT leaked) |
| Commit `1c808ae` verification (env var references) | **`HAS_EYJ=False`** on every hit; all matches are env variable *names* (`RAZORPAY_KEY_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `DELIVERY_WEBHOOK_SECRET`, etc.) | Clean |
| Upstream error body disclosure | `src/lib/otp-service.ts` includes `errBody.slice(0, 140)` in 502 responses for Resend/WhatsApp/Fast2SMS/MSG91/Twilio | Sanitize upstream error bodies (P3) |

*Zero live credentials were found in source or git history, and zero secret values are reproduced here.*

---

## 7. File & Storage Security Assessment

| Layer | MIME / Size / Magic-Bytes | Bucket Visibility & Ownership | Flaws Found |
| :--- | :--- | :--- | :--- |
| **`POST /api/media`** (`src/app/api/media/route.ts`) | Allowlist `image/jpeg`, `image/png`, `image/webp`; max `5 MB`; **real magic-byte + `<svg`/`<html`/`<script`/`<?xml` header check** (`security.ts:58-97`). Auth runs BEFORE parsing `formData` (good anti-DoS). | Shop owners restricted to own `scopeId` for `shop-assets` & `parcel-proofs`. **Customers NOT restricted on `scopeId` for `payment-proofs` / `quality-claims`.** | **P1:** Any customer cookie can upload to any `scopeId` in private buckets. **P2:** Global SHA-256 deduplication across tenants (`neon-db.ts:369-378`). |
| **`GET /api/media/[filename]`** (`src/app/api/media/[filename]/route.ts`) | Strict filename regex (`/^[a-zA-Z0-9._-]+$/`, blocks `..`), MIME allowlist, `X-Content-Type-Options: nosniff`, `private, no-store` for private buckets. | `PRIVATE_BUCKETS = Set(["payment-proofs", "quality-claims"])`. **`parcel-proofs` served publicly** (mismatch vs `20261225` SQL marking it private!). | **P0:** `canReadPrivateMedia()` (`L21-29`) accepts ANY owner OR ANY valid `fv_customer` cookie without verifying order/shop ownership. `fv_media_assets` has no `owner_id`/`shop_id` columns. |
| **Supabase Storage SQL** (`supabase/migrations/`) | `5 MB` limit + `jpeg`/`png`/`webp` MIME allowlist in `002`, `004`, `20261225` (missing explicit limit/MIME on `kyc-documents`, `parcel-photos`, `catalogue-media` in `20261221`). | `002`: anon upload on `payment-proofs` **never dropped!** `20261225`: `fisso_private_proofs_upload` allows any `auth.uid()` without folder check. Bucket name drift (`parcel-photos` vs `parcel-proofs`, `catalogue-media` vs `shop-assets`). | **P0/P1 (Supabase):** Unauthenticated `payment-proofs` uploads + missing folder isolation + bucket naming drift. |

---

## 8. Database Integrity & Neon-vs-Supabase Authority

| Store | Table Count | Constraints (PK / FK / UNIQUE / CHECK) | Race / Atomicity Risks |
| :--- | :--- | :--- | :--- |
| **Neon Core (`src/lib/neon-db.ts`)** | `7` (`fv_marketplace_state`, `fv_customers`, `fv_otp_verifications`, `fv_customer_addresses`, `fv_orders_index`, `fv_media_assets`, `fv_messages`) | **PK=7, FK=0, UNIQUE=0 (beyond PK), CHECK=0** | Single JSONB row `fv_marketplace_state` uses optimistic CAS (`version`) in `mutateMarketplace()`, **BUT 10+ route handlers still call non-atomic `writeMarketplace()`** (overwrites concurrent stock/order updates!). Mirror syncs (`syncNeonOrderAndCustomer`, `syncNeonAddress`) swallow errors with `.catch(() => {})`. |
| **Neon Admin/Ops (`src/lib/admin-db.ts`)** | `26` tables | **PK=26, FK=3** (`user_roles`, `admin_sessions`, `admin_coupon_redemptions` only!), **UNIQUE=3**, **CHECK=13** | No FKs linking `admin_ops_orders`, `admin_subscriptions`, `admin_refund_requests`, `admin_payouts`, `admin_reviews` to `admin_ops_shops`. Leftover defaults: `admin_ops_shops.rating DEFAULT 4.5` (`L154`), `admin_ops_orders.area`/`admin_customers.area DEFAULT 'Gandhipuram'` (`L181, L219`). Duplicate dead `admin_plans` seed block (`L654-669`). |
| **Supabase Migrations (`supabase/migrations/`)** | `82` tables | **`92` FK references**, extensive `CHECK` constraints, immutability triggers | **Secondary/optional store only** — constraints do NOT protect Neon! Also column drift (`owner_id` vs `owner_user_id`) and missing RLS on `12` tables from `20261229`. |

---

## 9. Confirmed P0–P3 Vulnerabilities (Summary Register)

### P0 — Critical (Fix Immediately Before Real Customers / Money)
1. **P0-1 — Unverified Phone/Email Binding Account & Order Takeover**
   - **Location:** `src/app/api/marketplace/route.ts:1114` (`create_order`), `L1365` (`save_address`), `L1578` (`create_subscription`); `src/app/api/auth/otp/route.ts:273-309` (`customer_login`); `src/app/api/auth/account/route.ts:102` (`customer_signup`); `src/lib/neon-db.ts:482-487`.
   - **Vulnerability & Impact:** Attacker can submit a victim's 10-digit phone number (no OTP required!) and receive a validly signed `fv_customer` cookie containing the victim's phone in `session.verifiedPhones`, exposing ALL of the victim's orders, addresses, and subscriptions via `GET /api/marketplace` (and overwriting `fv_customers` rows on email OTP login).
   - **Safe Repro (Do NOT run against real customer phones):** In non-prod/test environment, call `POST /api/marketplace` `{ action: "save_address", customerPhone: "<test-victim>", houseNo: "1", street: "x", landmark: "y" }`, then `GET /api/marketplace` with the returned cookie → returns `<test-victim>` orders (`ISO-1b` confirmed in `scratch/test_isolation_phase2.ts`).
   - **Fix:** Split `verifiedPhones` (ONLY populated after OTP verification or password login against a verified row!) from `guestOrderIds` / `recentAddressIds`. Never bind unverified `body.customerPhone`/`body.phone`/`body.email` to `verifiedPhones`/`verifiedEmails`. Require OTP before linking an email & phone together in `fv_customers`.

2. **P0-2 — Fail-Open Delivery Webhook (`POST /api/delivery/webhook`)**
   - **Location:** `src/app/api/delivery/webhook/route.ts:11-17, 85`.
   - **Vulnerability & Impact:** When `DELIVERY_WEBHOOK_SECRET` is unset, auth is skipped (`if (webhookSecret && ...)`). Live probe returned **`HTTP 200 {"received":true,"matched":false}`**. Non-timing-safe `!==`. Any attacker can spoof delivery status transitions and receive ALL `saved.orders`, `deliveryBookings`, and `deliveryEvents`.
   - **Fix:** Fail closed (`503` if `DELIVERY_WEBHOOK_SECRET` missing, `401` on mismatch using `crypto.timingSafeEqual`). Return only `{ received: true, matched: true, bookingId }`.

3. **P0-3 — Unfiltered Cross-Shop / Cross-Customer `saved.orders` & PII Leaks**
   - **Location:** `src/app/api/marketplace/route.ts:1183` (`submit_payment_proof`), `L1272` (`verify_payment`), `L1465` (`submit_split_rating`), `L1496-1500` (`freshnessClaims`), `L1533` (`bulkInquiries`), `L1605` (`stockAlerts`), `L1798` (`save_sealed_parcel`), `L1958` (`subscriptions`), `L2624` (`shops`); `src/app/api/razorpay/payment-link/route.ts:124`; `src/app/api/delivery/{book:86,manual:107,status:60,webhook:85}/route.ts`.
   - **Vulnerability & Impact:** Responses dump full arrays belonging to ALL shops and ALL customers (phones, addresses, UPI IDs, wholesale costs, B2B leads, order totals).
   - **Fix:** Always scope owner responses to `.filter(x => x.shopId === auth.owner.shopId)` and customer responses to `filterOrdersForCustomer` / single returned record only (never return `stockAlerts`, `bulkInquiries`, `freshnessClaims`, or other shops' `shops`).

4. **P0-4 — Unguarded Order / Payment / Rating / Claim / Subscription Mutations**
   - **Location:** `src/app/api/marketplace/route.ts:1122` (`submit_payment_proof`), `L1450` (`submit_split_rating`), `L1468` (`create_quality_claim`), `L1949` (`PATCH toggle_subscription`).
   - **Vulnerability & Impact:** No caller ownership check (`doesOrderBelongToCustomer` / `requireOwnerForShop`). Any unauthenticated user with an `orderId` or `subscriptionId` can alter payment state to `PENDING_VERIFICATION` / inject fake UTRs, submit ratings/claims, or pause subscriptions.
   - **Fix:** Enforce `doesOrderBelongToCustomer(order, session)` (using truly verified phone or `orderIds`!) or `requireOwnerForShop(state, order.shopId)` on all four handlers.

5. **P0-5 — Over-Broad Private Media Read (`GET /api/media/[filename]`)**
   - **Location:** `src/app/api/media/[filename]/route.ts:19-29` + `fv_media_assets` (`src/lib/neon-db.ts:122-131`).
   - **Vulnerability & Impact:** `canReadPrivateMedia()` returns `true` for ANY owner or ANY customer cookie (no order/shop ownership check), and `parcel-proofs` is excluded from `PRIVATE_BUCKETS`. Shop B or Customer B can view Shop A/Customer A's payment screenshots and quality claim photos.
   - **Fix:** Store `owner_user_id`, `shop_id`, and `order_id` columns on `fv_media_assets`; require exact matching owner (`shop_id === owner.shopId`), owning customer, or AAL2 admin for private buckets. Add `parcel-proofs` to `PRIVATE_BUCKETS` (or explicitly align with Supabase policy).

6. **P0-6 (Supabase Only, if Supabase ever enabled) — Spoofable `x-customer-phone` Header Policy & Unauthenticated Upload Policy**
   - **Location:** `supabase/migrations/002_fishverse_v2_upgrade.sql` (`customer_addresses` policy `"Users manage addresses by phone header"`, `storage.objects` policy `"Customers upload payment-proofs"`).
   - **Fix:** New idempotent hardening migration dropping both legacy policies.

### P1 — High
- **P1-1 — Missing HMAC Verification on `POST /api/messaging/webhook`** (`src/app/api/messaging/webhook/route.ts:24-65`): Verify `X-Hub-Signature-256` against `META_APP_SECRET` using `crypto.timingSafeEqual`; fail closed when unset.
- **P1-2 — Missing Ownership Check on `POST /api/razorpay/{create-order,verify-payment}`** (`src/app/api/razorpay/create-order/route.ts`, `verify-payment/route.ts`): Verify `doesOrderBelongToCustomer` or `requireOwnerForShop` before creating/verifying orders.
- **P1-3 — Razorpay Advance Token Settlement Bug & Missing Webhook Secret / Refund Events** (`src/lib/razorpay-server.ts:229-243`, live `POST /api/razorpay/webhook` → `503`): Mark `advance_token` payments as `PARTIAL`/`token_paid` (not `PAID`); add `refund.created`/`processed`/`failed` webhook handling; configure `RAZORPAY_WEBHOOK_SECRET` before enabling live gateway.
- **P1-4 — Static Fallback Admin Key & Secret Env Coupling** (`src/lib/admin-auth.ts:21`, `src/lib/owner-auth.ts:9-17`, `src/lib/customer-session.ts:28-34`): Throw in production if dedicated `ADMIN_SESSION_SECRET`, `OWNER_SESSION_SECRET`, `CUSTOMER_SESSION_SECRET`, `OTP_SECRET` are unset instead of using a literal string or cross-secret fallback.
- **P1-5 — Non-Atomic `writeMarketplace()` Calls (10+ Handlers)**: Concurrent edits/orders can overwrite stock or payment updates. Migrate all remaining `writeMarketplace()` calls in `marketplace`, `razorpay/payment-link`, `delivery/*`, and `admin/library` to CAS `mutateMarketplace()`.
- **P1-6 — `12` Supabase Tables Missing `ENABLE ROW LEVEL SECURITY`** (`supabase/migrations/20261229_fissofish_rewards_and_retention.sql`): Add `ENABLE ROW LEVEL SECURITY` + strict policies for all 12 tables (`loyalty_rules`, `reward_redemptions`, `scheduled_orders`, `customer_favourites`, `loyalty_audit_logs`, etc.) plus fix `orders` column-update & `orders_insert_authenticated_only` policies and `fisso_private_proofs_upload` folder check.
- **P1-7 — Customer Private Media Upload Missing `scopeId` Check** (`src/app/api/media/route.ts:62-79`): Verify uploaded `orderId`/`shopId` belongs to customer session before writing to `payment-proofs`/`quality-claims`.
- **P1-8 — No Server-Side Session Revocation for Customer/Owner on Logout or Password Reset**: Add `token_version` or `revoked_before` timestamp per customer/owner account and check inside `getAuthenticatedOwner` / `getCustomerSession`.

### P2 — Medium
- **P2-1:** Account enumeration (`404` on unknown email/phone) in `POST /api/auth/account` (`confirm_reset_password` partner branch `L318-329`) and `POST /api/auth/otp` (`owner_login` `L253-270`).
- **P2-2:** `GET`/`POST /api/maps` and `POST /api/delivery/quote` lack authentication & rate limiting (paid API quota abuse risk); `GET /api/marketplace` `invoice+phone` lookup lacks rate limiting.
- **P2-3:** `request_reset_otp` (`account/route.ts:174`) rate-limits by IP only — add per-destination cooldown/limit across IPs.
- **P2-4:** `verifyNeonOtpChallenge` (`neon-db.ts:575-597`) uses non-timing-safe `!==` and non-atomic `attempts` increment.
- **P2-5:** `update_shop` (`marketplace/route.ts:2565-2572`) accepts arbitrary `shopCategories` without filtering `requiresComplianceApproval` (bypasses signup gate in `owner/route.ts:331`).
- **P2-6:** `create_review` (`marketplace/route.ts:1413-1420`) sets `verifiedBuyer: true` based solely on knowing a paid `invoiceNumber` (no caller ownership check, no rate limit).
- **P2-7:** `owner_signup` via OTP (`otp/route.ts:311-319`) skips `validateStrongPassword`, and both signup flows set `isOpen: true` on `status: "pending"` shops.
- **P2-8:** Cross-tenant SHA-256 media deduplication in `fv_media_assets` (`neon-db.ts:369-378`) should be scoped per shop/order for private buckets.
- **P2-9:** Missing explicit Origin/Referer CSRF check on mutating API routes; `owner_id` vs `owner_user_id` column drift and broken `products_public_read_active` `CASE` expression in Supabase migrations; leftover `admin_ops_shops.rating DEFAULT 4.5` & `'Gandhipuram'` defaults in `admin-db.ts`.
- **P2-10:** Pre-existing ESLint failure (`npm run lint` exits `1`: `64` errors, `4` warnings — React 19 `react-hooks/set-state-in-effect` + `prefer-const` in `google-maps-server.ts:340`).

### P3 — Low
- **P3-1:** `otp-service.ts` returns `errBody.slice(0, 140)` from upstream SMS/Email/WhatsApp APIs on 502 — log internally and return generic error text.
- **P3-2:** Duplicate RLS policies on `admin_audit_logs`, `role_permissions`, `user_roles`, and `9` overlapping policies on `shops` in `supabase/migrations/`.
- **P3-3:** Dead second `admin_plans` seed block in `src/lib/admin-db.ts:654-669`.
- **P3-4:** `src/app/api/marketplace/route.ts:1319` fallback `lat/lng` (`13.0012, 80.2681` Chennai) in `save_address` if missing.
- **P3-5:** Silent `.catch(() => {})` on mirror syncs (`fv_orders_index`, `fv_customer_addresses`) could cause drift without alerting.

---

## 10. Recommended Fix Plan (Awaiting Approval Before Any Changes)

1. **Batch A — Immediate P0 Containment (Recommended first before taking real orders):**
   - Stop binding unverified phone/email in `marketplace/route.ts` (`L1114`, `L1365`, `L1578`), `auth/otp/route.ts` (`L273-309`), and `auth/account/route.ts` (`L102`).
   - Fail closed on `POST /api/delivery/webhook` with `timingSafeEqual` and minimal response.
   - Strip unfiltered `saved.orders` / `saved.shops` / `saved.freshnessClaims` / `saved.bulkInquiries` / `saved.stockAlerts` / `saved.subscriptions` from all 13 leak sites.
   - Add ownership checks to `submit_payment_proof`, `submit_split_rating`, `create_quality_claim`, `toggle_subscription`, `razorpay/create-order`, and `razorpay/verify-payment`.
   - Add `owner_id`/`shop_id`/`order_id` metadata to `fv_media_assets` and restrict `GET /api/media/[filename]` & `POST /api/media` private buckets strictly to owner/customer/AAL2 admin.
2. **Batch B — P1 Hardening & Payment Readiness:**
   - Add `X-Hub-Signature-256` verification to `POST /api/messaging/webhook`.
   - Remove static fallback key in `admin-auth.ts:21` and separate session secrets in production.
   - Convert all remaining `writeMarketplace()` handlers to atomic `mutateMarketplace()`.
   - Fix `advance_token` settlement status + add `refund.*` webhook handlers.
   - Add `token_version` / `revoked_before` session invalidation on password reset/logout.
   - Write a single consolidated Supabase RLS & Storage hardening migration (fixing the 12 `20261229` tables, dropping `002` header/anon policies, fixing `products` & `orders` policies, unifying bucket names) — **review only; apply only with explicit approval**.
3. **Batch C — P2/P3 Hygiene & Live Multi-Account Verification:**
   - Rate-limit `/api/maps`, `/api/delivery/quote`, `GET /api/marketplace` lookup, and per-destination OTP resets; eliminate account enumeration; fix `verifyNeonOtpChallenge` timing-safety & atomicity; restrict `update_shop` `shopCategories`; verify `create_review` ownership.
   - Execute live automated end-to-end tests against a **staging/non-production** Neon branch + test accounts for all 8 isolation scenarios.

---

## 11. Remaining Unknowns (Require Live Console / Non-Prod Access)

- Exact runtime environment variables set on Vercel (`ADMIN_SESSION_SECRET`, `OWNER_SESSION_SECRET`, `CUSTOMER_SESSION_SECRET`, `DELIVERY_WEBHOOK_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `META_APP_SECRET`, `OTP_SECRET`) — **never read or printed** in this audit.
- Whether `admin_users` count is `> 0` in live Neon (locking `POST /api/admin/auth/bootstrap`).
- Live `pg_tables` / `pg_policies` / `storage.buckets` state in the Supabase project (if Supabase is actively provisioned alongside Neon), and whether `user_current_consents` / `public_products_view` expose restricted columns.
- Actual live HTTP multi-account tests (`Customer A/B`, `Shop A/B`, `Super Admin`) against deployed endpoints (blocked from read-only Phase 2 because creating real accounts/orders pollutes production).
