# FissoFish — Phase 6: Production Fixes & Final Stabilization Report

- **Date:** 2026-12-29 (IST)
- **Git Branch:** `production-readiness-fixes` (branched locally from `5ac2389` — **NOT pushed, NOT merged, NOT deployed**)
- **Repository:** `https://github.com/naveen8526299-web/Fish-verse`
- **Website (live, unchanged):** `https://fissofish.in`
- **Live Payments:** **DISABLED / UNCHANGED** (no live Razorpay credentials enabled or requested)
- **Production Migrations:** **NOT EXECUTED** (SQL prepared for review & staging test only)
- **Change Volume:** `38` modified source files (`+1,756 / -556` lines) + `1` prepared SQL migration + `1` GitHub CI workflow + `4` test files (`tests/`)

---

## 1. Consolidated Audit Findings (Phases 1–5)

Consolidated from:
`docs/PRODUCTION_READINESS_AUDIT.md`, `docs/SECURITY_AUDIT.md`, `docs/PAYMENT_SECURITY_AUDIT.md`, `docs/DATABASE_AUDIT.md`, `docs/PHASE_2_SECURITY_DATABASE_AUDIT.md`, `docs/PHASE_3_PAYMENT_ORDER_AUDIT.md`, `docs/PHASE_4_SHOP_INVENTORY_DELIVERY_AUDIT.md`, `docs/PHASE_5_RELIABILITY_RECOVERY_AUDIT.md`.

| ID | Severity | Area / File | Status in `production-readiness-fixes` | Verification |
| :--- | :--- | :--- | :--- | :--- |
| `P0-1` | **P0** | Unverified phone/email binding (`marketplace`, `auth/otp`, `auth/account`, `neon-db`) | **FIXED (branch)** | `SEC-REG-01` PASSED |
| `P0-2` | **P0** | Fail-open `POST /api/delivery/webhook` + cross-shop leak | **FIXED (branch)** | `SEC-REG-02` PASSED |
| `P0-3` | **P0** | Unfiltered `saved.orders` / PII array leaks (`marketplace`, `payment-link`, `delivery/*`) | **FIXED (branch)** | Static check + `SEC-REG-02` / `REC-REG-RACE` |
| `P0-4` | **P0** | Unguarded `submit_payment_proof`, `submit_split_rating`, `create_quality_claim`, `toggle_subscription`, `razorpay/{create-order,verify-payment}` | **FIXED (branch)** | Ownership guards added (`403` on mismatch) |
| `P0-5` | **P0** | Over-broad `GET /api/media/[filename]` + `parcel-proofs` public | **FIXED (branch)** | `SEC-REG-03` PASSED |
| `P0-6` | **P0** | Cross-order Razorpay payment replay (`verify-payment`, `razorpay-server`) | **FIXED (branch)** | `REC-REG-J` PASSED |
| `P0-7` | **P0** | `advance_token` marked `PAID` in `settleRazorpayPaymentOnState()` | **FIXED (branch)** | `REC-REG-TOK` PASSED |
| `P0-8` | **P0** | Non-atomic `writeMarketplace()` clobbering concurrent orders & stock | **FIXED (branch)** (`0` left in `src/app/api/`) | `REC-REG-RACE` PASSED |
| `P0-9` | **P0** | Unsafe `refund_decision` / missing Razorpay refund API / duplicate refund requests | **FIXED (branch)** *(requires Razorpay test/live keys to execute live)* | `REC-REG-TOK` PASSED |
| `P0-10` | **P0** | Stale pack prices (`price1kg`/`500g`/`250g`) after Quick/Bulk rate update | **FIXED (branch)** | `OPS-REG-01` PASSED |
| `P0-11` | **P0 (Supabase)** | `002` header-spoof `customer_addresses` & anon `payment-proofs` upload + `12` `20261229` tables missing RLS | **PREPARED** (`20261229_phase6_security_rls_consolidation.sql`) — **NOT executed** | Manual SQL review + staging required |
| `P1-1` | **P1** | Missing `X-Hub-Signature-256` on `POST /api/messaging/webhook` | **FIXED (branch)** | `SEC-REG-02` PASSED |
| `P1-2` | **P1** | Webhook inserts `'processed'` before DB write (`Scenario H`) + `payment.failed` downgrades `PAID` + missing `refund.*` | **FIXED (branch)** | `REC-REG-B` PASSED |
| `P1-3` | **P1** | Static fallback key `admin-auth.ts:21` & cross-role secret coupling | **FIXED (branch)** | `SEC-REG-03` PASSED |
| `P1-4` | **P1** | `add_product` `stockGrams: 0` → `10000g` | **FIXED (branch)** | `OPS-REG-02` PASSED |
| `P1-5` | **P1** | Closed shop shows Today slots available (`time-slots.ts:368`) | **FIXED (branch)** | `OPS-REG-03` PASSED |
| `P1-6` | **P1** | No order state-transition graph + `Picked Up` proof bypass + missing `Cancelled`/`Rejected` stock restore | **FIXED (branch)** | `OPS-REG-04` PASSED |
| `P1-7` | **P1** | `admin/shops` `suspended → active`/`pending` + `mark_demo` sync gap | **FIXED (branch)** | `OPS-REG-04` PASSED |
| `P1-8` | **P1** | `delivery/cancel` double-refund + `delivery/book` overwrite of completed order | **FIXED (branch)** | Code updated |
| `P1-9` | **P1** | `admin/payments` double-approval + `admin/finance` payout commission/refund/duplicate bugs + `admin-sync.ts` hardcoded `8%` & `4.8` rating | **FIXED (branch)** | `REC-REG-TOK` PASSED |
| `P1-10` | **P1** | `messaging/route.ts` broadcast missing `STOP` opt-out filter | **FIXED (branch)** | Code updated (`listOptedOutPhones`) |
| `P1-11` | **P1** | `26/27` outbound server `fetch()` calls missing `AbortSignal.timeout` | **FIXED (branch)** | `SEC-REG-04` PASSED |
| `P1-12` | **P1** | Missing CI workflow | **FIXED (branch)** (`.github/workflows/ci.yml`) | Created |
| `P1-13` | **P1** | Razorpay `create-order` double creation on double-click / multi-tab; `payment-link` charging `grandTotal` instead of balance due | **FIXED (branch)** | Code updated |
| `P1-14` | **P1** | `collect_balance` unguarded mark-`PAID` without event log | **FIXED (branch)** | Code updated |
| `P1-15` | **P1** | Customer/Owner stateless cookie server-side revocation on logout/password reset | **OPEN (P1)** | Requires `token_version` DB migration + approval |
| `P1-16` | **P1** | Unpaid checkout / expired `tokenHoldExpiresAt` stock-release cron | **OPEN (P1)** | Requires cron schedule + staging validation |
| `P1-17` | **P1** | Live `RAZORPAY_WEBHOOK_SECRET`, `DELIVERY_WEBHOOK_SECRET`, `META_APP_SECRET` external configuration + Razorpay Route / PA decision | **BLOCKED (External)** | User/console configuration required |
| `P1-18` | **P1** | Neon PITR backup restoration drill + APM/error alerting SDK | **BLOCKED (External)** | Requires Neon Console + Sentry/Log Drain |

---

## 2. Files Modified (`38` tracked files on `production-readiness-fixes`)

- **Security / Auth / Media:** `src/lib/admin-auth.ts`, `src/lib/owner-auth.ts`, `src/lib/customer-session.ts`, `src/lib/server-secrets.ts`, `src/lib/neon-db.ts`, `src/lib/otp-service.ts`, `src/app/api/auth/otp/route.ts`, `src/app/api/auth/account/route.ts`, `src/app/api/owner/route.ts`, `src/app/api/media/route.ts`, `src/app/api/media/[filename]/route.ts`, `src/app/api/messaging/route.ts`, `src/app/api/messaging/webhook/route.ts`
- **Payments / Refunds / Admin / Delivery:** `src/lib/razorpay-server.ts`, `src/lib/admin-sync.ts`, `src/lib/admin-types.ts`, `src/app/api/razorpay/create-order/route.ts`, `src/app/api/razorpay/verify-payment/route.ts`, `src/app/api/razorpay/payment-link/route.ts`, `src/app/api/razorpay/webhook/route.ts`, `src/app/api/admin/finance/route.ts`, `src/app/api/admin/library/route.ts`, `src/app/api/admin/orders/route.ts`, `src/app/api/admin/payments/route.ts`, `src/app/api/admin/shops/route.ts`, `src/app/api/delivery/book/route.ts`, `src/app/api/delivery/cancel/route.ts`, `src/app/api/delivery/manual/route.ts`, `src/app/api/delivery/status/route.ts`, `src/app/api/delivery/webhook/route.ts`
- **Marketplace / Pricing / Slots / Timeouts / Frontend:** `src/app/api/marketplace/route.ts`, `src/lib/marketplace-types.ts`, `src/lib/i18n.ts` (added bilingual Tamil/English `Cancelled` & `Rejected` labels), `src/lib/time-slots.ts`, `src/lib/delivery-server.ts`, `src/lib/google-maps-server.ts` (fixed `prefer-const` + 6 timeouts), `src/lib/messaging-service.ts`, `src/components/marketplace/CartAndCheckoutDrawer.tsx` (`useRef` submit lock, `orderId` attached on payment proof upload, `#205651` Razorpay modal theme)
- **New Files (Untracked on branch):**
  - `supabase/migrations/20261229_phase6_security_rls_consolidation.sql` *(prepared only — NOT executed)*
  - `.github/workflows/ci.yml`
  - `tests/{run-all,auth-security.test,customer-partner-ops.test,payments-inventory-recovery.test}.ts`

---

## 3. Database Migrations Prepared (Not Executed)

- **`supabase/migrations/20261229_phase6_security_rls_consolidation.sql`**: Enables RLS on all 12 `20261229_fissofish_rewards_and_retention.sql` tables, drops legacy `002` header-spoofing (`customer_addresses`) and anon upload (`storage.objects`) policies, fixes broken `products_public_read_active` `CASE`, tightens `fisso_private_proofs_upload` to UUID folder ownership, removes `reviews_public_read_verified` override, cleans duplicate admin read policies.
- **Neon Runtime Schema (`src/lib/neon-db.ts`):** Additive `ALTER TABLE fv_media_assets ADD COLUMN IF NOT EXISTS owner_id, shop_id, order_id` (non-destructive, backward-compatible with legacy NULL rows).

---

## 4. Verification Results (Phase 5 vs Phase 6 Comparison)

| Check | Phase 5 Baseline | Phase 6 (`production-readiness-fixes`) | Status |
| :--- | :--- | :--- | :--- |
| `npx tsc --noEmit` | `EXIT 0` | **`EXIT 0`** (fixed `src/lib/i18n.ts` exhaustive switch) | **PASSED** |
| `npx jiti tests/run-all.ts` | `17 / 25 PASSED` (`8 FAILED`) | **`28 / 28 PASSED` (`0 FAILED`)** | **PASSED** |
| `npm run build` | Not re-run in Phase 5 | **`EXIT 0`** (`137/137` pages generated in `15.3s`, compiled `811ms`, 1 pre-existing `fs.writeFile` tracing warning in `media/route.ts:183`) | **PASSED** |
| `npm audit --omit=dev --audit-level=moderate` | Not run | **`found 0 vulnerabilities`** | **PASSED** |
| `npm run lint` | `64 errors, 4 warnings` | `70 errors, 5 warnings` (pre-existing React 19 `set-state-in-effect` + `no-explicit-any` in new `tests/`) | **FAILED (pre-existing)** |
| Live multi-account DB E2E / Staging PITR restore | `BLOCKED` | Still **`BLOCKED`** (requires staging Neon branch) | **BLOCKED** |
| Razorpay live test-mode API E2E | `BLOCKED` | Still **`BLOCKED`** (no `rzp_test_*` keys configured) | **BLOCKED** |

---

## 5. Production Configuration Checklist (Variable Names Only — No Values)

- **Domain & HTTPS:** `https://fissofish.in` (Vercel HSTS + CSP + `X-Frame-Options: DENY` active)
- **Database:** `DATABASE_URL` (Neon primary with PITR enabled in Console)
- **Auth & Sessions (separate dedicated values in Vercel):** `ADMIN_SESSION_SECRET`, `ADMIN_TOTP_KEY`, `OWNER_SESSION_SECRET`, `CUSTOMER_SESSION_SECRET`, `DEVICE_COOKIE_SECRET`, `OTP_SECRET`
- **Webhooks (mandatory before enabling corresponding integration):** `RAZORPAY_WEBHOOK_SECRET`, `DELIVERY_WEBHOOK_SECRET`, `META_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`
- **Payment Sandbox (keep live OFF until approved):** `RAZORPAY_KEY_ID` (`rzp_test_*` only for pilot testing), `RAZORPAY_KEY_SECRET`
- **Email / SMS / WhatsApp:** `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `FAST2SMS_API_KEY` (or `MSG91_*` / `TWILIO_*`), `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`
- **Supabase (if enabled alongside Neon):** Execute `20261229_phase6_security_rls_consolidation.sql` on staging first.
- **Monitoring & Backup:** Connect Vercel Log Drains / Sentry DSN + verify Neon PITR snapshot restoration (RPO ≤ 5 min, RTO ≤ 30 min target).

---

## 6. Remaining P1 / P2 / P3 Findings

- **P1 Remaining:** Server-side `token_version` session revocation (`P1-15`), unpaid/expired-hold stock-release cron (`P1-16`), external webhook/Razorpay secrets & Route/PA decision (`P1-17`), Neon PITR restore drill & external alerting (`P1-18`), Edge Function parity (`supabase/functions/*` still older mirrors — keep `RAZORPAY_USE_EDGE_FUNCTIONS` unset/false!).
- **P2 Remaining:** Pre-existing ESLint cleanup (`70` errors), `/api/maps` & `/api/delivery/quote` rate limiting, `userLat/Lng` coordinate cross-check, `payment_events` append-only table (currently unbounded in `mutateMarketplace` instead of truncated at `500` — add pagination/archive table before high volume!), `src/app/icon.png` (`301.6 KB` → `<20 KB`), `redeemOrderPointsIdempotent()` transactional atomicity, and `stock_movements` audit ledger.
- **P3 Remaining:** Remove unused non-fish WebP assets (`567 KB`), add Playwright browser E2E suite against staging, verify physical iPhone Safari / Android Chrome audio & background Web Push alerts.

---

## 7. Rollback Instructions

- Branch is **purely local** (`production-readiness-fixes`). Production (`main`, `5ac2389`) is untouched.
- To discard branch changes safely: `git checkout main` (or keep branch for PR review).
- Once deployed later: instant rollback via **Vercel Deployments → promote previous `READY` deployment** (`< 30s`); schema changes on `fv_media_assets` are nullable additive columns and safe for rollback.

---

## 8. Phase 6 GO / NO-GO Recommendation for Phase 7

**`NO-GO` for live money / unattended launch** right now — **all critical code blockers in `src/` are fixed locally on branch `production-readiness-fixes`**, *but* they are **not deployed**, external webhook secrets/Razorpay test keys are unconfigured, Supabase RLS migration is unexecuted, `token_version` revocation + stock-release cron remain open, and Neon PITR restore + live staging E2E tests have not yet been executed. Proceed to **Phase 7 preparation only** (do not activate live payments yet).
