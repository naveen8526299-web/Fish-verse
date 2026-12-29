# FissoFish — Database, Integrity & Backup Audit

**Audit Date:** 2026-12-29

---

## 1. Dual-Database Authority Map

| Entity Group | Authoritative Runtime Store | Mirror / Companion | Risk |
| --- | --- | --- | --- |
| Shops, Products, Stock, Offers, Reviews, Orders, Owners, Staff, Delivery Bookings/Settings | **Neon Postgres** (`fv_marketplace_state` JSONB singleton, optimistic `version BIGINT`) | `fv_orders_index`, `admin_ops_*`, `supabase/migrations/*.sql` | **P1:** Single JSONB row concentrates all writes; secondary syncs use `.catch(() => {})` (silent drift possible) |
| Customers, Auth Passwords, OTP Challenges, Addresses, Messages, Media Assets | **Neon Postgres** (`fv_customers`, `fv_otp_verifications`, `fv_customer_addresses`, `fv_messages`, `fv_media_assets`) | Optional Supabase Storage bucket | **P1:** Keep `fv_media_assets` owner metadata (`shop_id`/`order_id`) for strict private reads |
| Admin Users, Roles, Sessions, Login Lockouts, Webhook Events, Rate Limits, Audit Logs | **Neon Postgres** (`admin_users`, `user_roles`, `admin_sessions`, `admin_login_attempts`, `payment_webhook_events`, `api_rate_limits`, `admin_audit_logs`) | `supabase/migrations/20261220_super_admin.sql` | **PASS** (separate relational tables with proper indexes) |
| Loyalty, Referrals, Rewards, Campaigns, Lists, Schedules, Loyalty Audit | **Neon Postgres** (`loyalty_*`, `membership_*`, `reward_*`, `customer_favourites`, `shopping_lists`, `scheduled_orders`, `seller_achievements`, `notification_preferences`) | `supabase/migrations/20261229_fissofish_rewards_and_retention.sql` (manual apply required if Supabase used directly) | **P2:** Manual SQL mirror pending on Supabase |

---

## 2. Schema, Concurrency & Transaction Findings

| ID | Severity | Finding |
| --- | --- | --- |
| **D-01** | **P1** | **Non-atomic `writeMarketplace()` calls still exist in 10+ mutating handlers** (`marketplace/route.ts` lines 1061, 1151, 1325, 1338, 1382, 1415, 1450, 1487, 1658, 1746, 1793, 1815, 1838, 1867, 1881; `admin/library/route.ts:42`; `delivery/{book,cancel,manual,status,webhook}/route.ts`; `razorpay/payment-link/route.ts:114`). Any concurrent order created during those calls can be silently overwritten. **Fix:** Convert all to `mutateMarketplace(...)`. |
| **D-02** | **P1** | **Silent mirror drift** — `syncNeonOrderAndCustomer()` and `syncMarketplaceIntoAdminOps()` run with `.catch(() => {})` (`marketplace/route.ts:1054`). **Fix:** Add structured error logging + admin reconciliation check comparing `fv_marketplace_state.orders` count vs `fv_orders_index` / `admin_ops_orders`. |
| **D-03** | **P1** | **Order status missing seller cancel/reject + stock restore** — `OrderStatus` has no `Cancelled`/`Rejected`, so stock deducted at `create_order` cannot yet be automatically restored via seller cancellation. |
| **D-04** | **P2** | **Supabase RLS migration parity** — Confirm in Supabase Dashboard that all `22` files in `supabase/migrations/` (especially `20261221_security_hardening.sql` and `20261229_fissofish_rewards_and_retention.sql`) match live Supabase if Supabase is enabled for any client. |
| **D-05** | **P2** | **Backup verification unconfirmed** — Runbook exists at [BACKUP_AND_RECOVERY.md](file:///Users/naveensv/fish shop /docs/BACKUP_AND_RECOVERY.md), **but** automated Neon PITR retention and quarterly `pg_dump` restore test have **NOT** been verified inside Neon Console yet. |

---

## 3. Verified Database Strengths

- `mutateNeonMarketplaceState` uses optimistic `version BIGINT` concurrency control inside Neon PostgreSQL (protects `create_order` stock checks & decrement).
- Zero raw SQL string concatenation (`sql.raw` count = `0`).
- `loyalty_audit_logs` has a `BEFORE UPDATE OR DELETE` immutability trigger (`trg_loyalty_audit_immutable`).
- Every `SECURITY DEFINER` function across `supabase/migrations/` pins `SET search_path = public`.
- `create_order` no longer truncates `orders` at `.slice(0, 250)` (`35fa9f2`).
- Existing `admin_orders`, `fv_orders_index`, `fv_customers`, and `payment_webhook_events` have proper indexes on lookup columns.

---

## 4. Backup & Migration Plan (Before Phase 6 / Schema Changes)

1. Take a named **Neon branch snapshot** (`backup-20261229-pre-phase6`) in Neon Console before any migration.
2. Confirm automated **PITR retention ≥ 7 days** in Neon Console and daily backups in Supabase Console.
3. Run dry-run `SELECT` checks (never `DROP`/`TRUNCATE`) and keep every migration idempotent (`IF NOT EXISTS`).
4. Note: Fixing P0 findings **S-01**, **S-02**, **P-01**, **D-01** requires **zero schema changes**! (Only **S-03** private media ownership metadata needs an optional nullable `ALTER TABLE fv_media_assets ADD COLUMN IF NOT EXISTS owner_shop_id TEXT, ADD COLUMN IF NOT EXISTS order_id TEXT`.)
