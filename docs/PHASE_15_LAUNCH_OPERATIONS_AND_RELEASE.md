# FissoFish 2027 — Phase 15: Production Launch Operations, Staging & Release SOP

## 1. Live Production Environment (Actual Stack)
- **Domain:** `https://fissofish.in` (Vercel production project `fishverse-aqua-marketplace`, `iad1`).
- **Runtime Stack:** Next.js 16.5.1 (App Router, Turbopack), React 19.3.1, TypeScript 5, Tailwind CSS v4.3.3.
- **Authoritative Database:** Neon PostgreSQL (`@neondatabase/serverless`) with optimistic CAS (`mutateMarketplace()`) and additive DDL initialization.
- **RLS Mirror Migrations:** `supabase/migrations/` (kept synchronized with Neon schemas for Supabase portability and RLS policy documentation).
- **Daily Crons (Vercel Hobby 2/2 cap):** `cron-expiry`, `daily-offers`.

## 2. Staging Environment Procedure
To test safely without touching production orders or personal data:
1. Provision a separate **Neon branch** (staging) and a **Vercel Preview** deployment environment with isolated env vars (`DATABASE_URL`, `SESSION_SECRET`, `ADMIN_JWT_SECRET`).
2. Keep `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` strictly in **Test/Sandbox** mode in staging; keep `payment_gateway_razorpay` OFF until live approval.
3. Use synthetic test customer/partner/admin accounts only — never copy real customer phone numbers or payment records into staging.
4. Execute the controlled customer → partner → admin test journey before promoting any breaking release.

## 3. Controlled Release & Rollback Procedure
1. **Pre-release gate:** `npx tsc --noEmit && npx jiti tests/run-all.ts` (all suites passing) + `npm run build` (0 build errors).
2. **Database migrations:** Additive-only DDL (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `ON CONFLICT DO NOTHING`). Every migration file in `supabase/migrations/` includes a rollback SQL comment.
3. **Deploy:** Push verified commit to `main` → Vercel deploys preview/production. Verify `READY` status and `get_runtime_errors` (`0` clusters).
4. **Rollback:** Instant rollback via Vercel Deployment History (`isRollbackCandidate: true`, e.g., `dpl_DBhNag3XKrGJNk9gHfuDoYEEPUjq`) + targeted non-destructive SQL rollback if required. Never run `DROP TABLE` against production customer/order data.

## 4. First Shop Launch Programme Checklist (Coimbatore)
- Shop identity, real address, owner phone/email verified.
- Categories selected (`fish`, `chicken`, `mutton`, `eggs_marinades`).
- Real product photos, selling prices (250g/500g/1kg), and stock quantities set.
- Note: Fix legacy `waterType: "SEA FISH"` on `AR FISH HOUSE` chicken items (`677326bc-...`, `d8d77e23-...`) in `/partner/` or `/admin/products` so product badges stay clean.
- Shop-Managed Delivery zones & fee slabs OR Self-Pickup slots confirmed.
- Order notifications tested (email/WhatsApp/bell).
- `payment_gateway_razorpay` remains OFF until Razorpay live keys + webhook secrets are configured and verified.

## 5. System Health, Monitoring & Maintenance Mode
- **Admin Screen:** `/admin/system-health` backed by `/api/admin/system-health` (strictly `settings:view` / `settings:update`, AAL2 MFA, zero secrets returned).
- Monitors: DB ping & latency, schema readiness probes, storage backend & bytes, failed webhooks, pending orders, open alerts, external integration presence flags (Razorpay, Resend, SMTP, SMS, WhatsApp, VAPID, Google Maps, Porter, GA4), AI mode (`deterministic-ts-sql`, `₹0/mo`), and cron slot usage.
- **Maintenance Mode Toggle:** Controlled via `app_feature_flags` key `maintenance_mode` (default `false`); `/admin/*` remains accessible for recovery.
- **Backups & Disaster Recovery:** See [BACKUP_AND_RECOVERY.md](file:///Users/naveensv/fish%20shop%20/docs/BACKUP_AND_RECOVERY.md). Confirm Neon PITR/backup retention tier in the Neon Console before full-scale marketing spend.

## 6. Automated Business Reports Specification
Use `/admin` + `/admin/finance` + `/admin/analytics` CSV exports (formula-injection protected) until volume justifies background report emails (do not add a 3rd cron on Vercel Hobby):
- **Daily:** Orders, GMV vs platform revenue (kept separate), new shops, new customers, payment webhook failures.
- **Weekly:** Shop performance, category breakdown, repeat order rate, active coupon/ad metrics.
- **Monthly:** Subscription revenue, platform-funded vs partner-funded promos, refunds, active city supply.
