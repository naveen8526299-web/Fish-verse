# FissoFish — Phase 5: Automated Testing, Failure Simulation & Recovery Audit

- **Date:** 2026-12-29 (IST)
- **Repository:** `https://github.com/naveen8526299-web/Fish-verse` (audited `HEAD = 5ac2389`, live site `https://fissofish.in`)
- **Mode:** Non-destructive reliability audit + newly created isolated in-memory test suite (`tests/`). Zero `src/` edits, zero `package.json` changes, zero destructive production tests, zero real notifications, zero live payments, zero deployments.
- **Executive Verdict:** **NOT READY** for unattended real-world operations. While TypeScript compiles cleanly (`tsc --noEmit` exit `0`) and core crypto/CAS/IST helpers pass, **8 regression tests in the new `tests/` suite fail**, **26 of 27 outbound `fetch()` calls lack timeouts**, **zero monitoring/CI pipelines exist**, **backups are untested**, and **`GET /api/marketplace?catalog=1` recorded an `8.075s` live TTFB** on cache `MISS`.

> **Honest Status Legend:** `PASSED` = executed and passed · `FAILED` = executed and failed · `BLOCKED` = could not execute without non-prod DB/keys/devices · `NOT TESTED` = not executed in this phase · `NOT APPLICABLE` = not relevant. No test is marked `PASSED` from code inspection alone.

---

## 1. Testing Infrastructure Assessment

| Component | Current State in Repo | Gap / Risk |
| :--- | :--- | :--- |
| Unit / Integration framework | **None installed** in `package.json` (no `vitest`, `jest`, `mocha`, `test` script) | Added zero-dependency `tests/` suite runnable via `npx jiti tests/run-all.ts` |
| End-to-End framework | **None installed** (no `playwright`, `cypress`) | Browser checks rely on manual/ad-hoc subagent runs |
| Database testing environment | **No separate test/staging DB branch** configured in repo | Cannot safely run destructive/rollback/isolation DB tests against production Neon/Supabase |
| CI/CD pipeline (`.github/workflows/`) | **None** (`.github` directory missing) | No automated PR/push gate for `tsc`, `lint`, tests, or `build` |
| `npx tsc --noEmit` | **PASSED** (exit `0`) | Type safety clean |
| `npm run lint` | **FAILED** (pre-existing: `64` errors, `4` warnings — React 19 `react-hooks/set-state-in-effect` + `prefer-const` in `google-maps-server.ts:340`) | CI lint gate currently red |
| Test coverage reporting | **None** (`0%` automated coverage tracked prior to `tests/`) | Add coverage once Vitest/Node test runner adopted |

---

## 2. Structured Test Suite Added (`tests/`)

Zero extra packages were installed; all tests run via `npx jiti tests/run-all.ts` using isolated in-memory fixtures and ephemeral non-production secrets:
- [run-all.ts](file:///Users/naveensv/fish shop /tests/run-all.ts) — unified runner (exits `1` if any test fails)
- [auth-security.test.ts](file:///Users/naveensv/fish shop /tests/auth-security.test.ts) — `AUTH-01..04`, `SEC-01..02`, `SEC-REG-01`
- [customer-partner-ops.test.ts](file:///Users/naveensv/fish shop /tests/customer-partner-ops.test.ts) — `OPS-01..06`, `OPS-REG-01..03`
- [payments-inventory-recovery.test.ts](file:///Users/naveensv/fish shop /tests/payments-inventory-recovery.test.ts) — `PAY-01..02`, `INV-01`, `REC-C`, `REC-HOLD`, `REC-REG-B`, `REC-REG-J`, `REC-REG-RACE`, `REC-REG-TOK`

**Execution result (`npx jiti tests/run-all.ts`):** `TOTAL=25`, **`PASSED=17`**, **`FAILED=8`** (exit code `1`).

---

## 3. Customer Journey Results

| Step | Status | Evidence |
| :--- | :--- | :--- |
| Registration / Email verification / Login / Password recovery (live DB) | **BLOCKED** | Requires isolated staging Neon DB + email/SMS sandbox provider (zero prod accounts created). Pure crypto/policy helpers `AUTH-01..03` **PASSED**; unverified phone binding `SEC-REG-01` **FAILED**. |
| Shop discovery / Product browsing / Cart / Quantity / Address / Delivery vs Pickup | **PASSED** (unit math) / **NOT TESTED** (live DB E2E) | `OPS-04` (`₹400/kg` → `250g/500g/750g/1kg`), `OPS-05` (radius/fee), `OPS-06` (token math) **PASSED**. Live storefront `Pre-Order`, `320–1440px` rendering verified prior to Phase 5. |
| Checkout / Sandbox payment / Order confirmation / Tracking | **FAILED** (code regressions) / **BLOCKED** (live Razorpay test keys) | `REC-REG-J`, `REC-REG-TOK`, `REC-REG-RACE`, `OPS-REG-01` **FAILED**. Sandbox Razorpay API calls blocked until `rzp_test_*` keys configured in staging. |
| Cancellation / Refund status | **NOT TESTED** / **FAILED** (absent) | Customer cancellation and real gateway refunds do not exist (Phases 3–4). |

---

## 4. Partner Journey Results

| Step | Status | Evidence |
| :--- | :--- | :--- |
| Partner registration / Auth / Dashboard / Live multi-account DB ownership | **BLOCKED** | Requires staging Neon DB accounts (`AUTH-03` forged-owner HMAC **PASSED**). |
| Product creation (`stockGrams: 0`), Quick/Bulk price updates | **FAILED** | `OPS-REG-01` (`₹500 → ₹650` keeps stale `₹500` pack price) and `OPS-REG-02` (`0g → 10,000g`) **FAILED**. |
| Open/closed IST split shifts & shift overlap validation | **PASSED** | `OPS-01`, `OPS-02`, `OPS-03` **PASSED**. |
| Closed-shop Today slot hiding | **FAILED** | `OPS-REG-03` (`5` Today slots still marked available while `isOpen=false`). |
| Order accept / prepare / reject / complete (live DB) | **BLOCKED** | Rejection/cancellation endpoints absent; transition graph & proof bypass documented in Phase 4. |

---

## 5. Concurrent User Test Results

- **`INV-01` — Two customers racing for last 500g via CAS (`mutateMarketplace`):** **`PASSED`** — `cust-1` commits (`500g → 0g`), `cust-2` retries on `v2` and gets `OUT_OF_STOCK`.
- **`REC-C` — Sequential duplicate webhook delivery:** **`PASSED`** — second identical `eventId` ignored.
- **`REC-REG-RACE` — Owner `writeMarketplace()` racing with customer `create_order`:** **`FAILED`** — stale JSONB overwrite drops customer order and resurrects sold-out stock.
- **Load / parallel HTTP stress tests against live APIs:** **`NOT TESTED`** (explicitly skipped against production per Phase 5 rules; requires isolated staging Neon branch).

---

## 6. Network Failure Simulation

- **Outbound server `fetch()` timeout audit (Python scan across `src/lib/` + `src/app/api/`):**
  - **`OUTBOUND_FETCH_CALLS=27`**, **`WITH_TIMEOUT=1`**, **`MISSING_TIMEOUT=26`**.
  - Only `src/lib/google-maps-server.ts:400` sets `AbortSignal.timeout(6000)`. All calls to **Razorpay (`razorpay-server.ts:63`), Resend / WhatsApp / Fast2SMS / MSG91 / Twilio (`otp-service.ts`), Google Maps autocomplete/geocode/distance, and 3PL delivery providers (`delivery-server.ts`)** lack timeouts — hung upstreams can exhaust serverless execution time.
- **Slow/disconnected client, browser refresh during checkout, interrupted image upload:** **`NOT TESTED`** in automated Playwright fault-injection (note Phase 3 confirmed `onClearCart()` runs *before* Razorpay modal finishes and `CartAndCheckoutDrawer.tsx` lacks a synchronous `useRef` submit lock).

---

## 7. Database Failure, Backup & Recovery Assessment

- **Runbook exists:** [BACKUP_AND_RECOVERY.md](file:///Users/naveensv/fish shop /docs/BACKUP_AND_RECOVERY.md) documents Neon PITR, named pre-migration branches, Supabase daily backups, `pg_dump` manual export, and Vercel deployment rollback (`<30s`).
- **Critical gaps:**
  - **Backup restoration test:** **`BLOCKED / NOT TESTED`** — No separate Neon recovery branch was restored or verified during Phase 5 (must NOT test destructively against production).
  - **PITR / automated snapshot retention verified in Neon Console:** **`NOT TESTED`** (requires Neon Dashboard check).
  - **Quantitative RTO / RPO SLAs:** **Not defined** in `BACKUP_AND_RECOVERY.md` (recommend explicit targets: e.g., RPO ≤ 5 min via Neon PITR, RTO ≤ 30 min).
  - **Migration rollback strategy:** `supabase/migrations/` are forward-only `IF NOT EXISTS` scripts; **no down-migrations exist**. Neon runtime `ensureAdminSchema()` / `ensureNeonSchema()` run DDL lazily at request time.
  - **Connection pooling:** Uses `@neondatabase/serverless` HTTP driver (stateless, avoids traditional TCP pool exhaustion on Vercel).
  - **Silent data-integrity failures:** Mirror syncs (`syncNeonOrderAndCustomer`, `syncNeonAddress`, `redeemOrderPointsIdempotent`) swallow errors with `.catch(() => {})` — no reconciliation queue or retry job exists!

---

## 8. Monitoring & Error Handling Assessment

- **APM / Error Tracking SDK (`Sentry`, `OpenTelemetry`, `Datadog`, `New Relic`, `PostHog`):** **NONE installed** in `package.json` or `src/`.
- **Structured server logging:** **`0` `console.error` calls** across `src/app/api/` and `src/lib/`. Exceptions are caught silently (`catch { return NextResponse.json({ error: ... }) }`), leaving **zero correlation IDs, zero stack traces, zero payment/webhook/DB failure alerts, and zero inventory-mismatch telemetry**.
- **Error boundaries:** `src/app/error.tsx`, `src/app/global-error.tsx`, and `src/app/not-found.tsx` are present (good). Customer-facing JSON errors generally hide internals (exception: `otp-service.ts` includes upstream `errBody.slice(0, 140)` on HTTP 502).
- **Existing DB audit logs:** `admin_audit_logs` (immutable trigger) and `payment_webhook_events` exist — good foundations, but **no external alerting** fires on spikes/outages.

---

## 9. Performance Results (Polite Single-Request Baseline, Zero Load)

Executed 1 GET request per public route against `https://fissofish.in` via Node `fetch`:

| Route | HTTP | TTFB | Total | Bytes | `x-vercel-cache` | Assessment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | `200` | `0.168s` | `0.171s` | `182.9 KB` | `STALE` | Fast edge hit (watch HTML payload size) |
| `/partner` | `200` | `0.488s` | `0.490s` | `27.3 KB` | `PRERENDER` | Good |
| `/robots.txt` | `200` | `0.274s` | `0.275s` | `444 B` | `MISS` | Good |
| `/sitemap.xml` | `200` | `0.553s` | `0.553s` | `8.4 KB` | `PRERENDER` | Good |
| `/shops` | `404` | `0.439s` | `0.442s` | `37.6 KB` | `MISS` | Note: real shop routes are `/coimbatore`, `/s/[shop]`, `/shop/[id]` (add redirect only if desired) |
| **`/api/marketplace?catalog=1`** | **`200`** | **`8.075s`** | **`8.076s`** | `23.9 KB` | **`MISS`** | **P1 Bottleneck!** Cold Neon + `ensureNeonSchema()` + dynamic `admin_ops_shops` query inside public catalog GET! |

- **Static asset sizes:** `public/images/` total `2.2 MB` (individual WebPs `21 KB–144 KB`; `hero-seer-editorial.webp` `144 KB`; `567 KB` of unused non-fish category images remain). **`src/app/icon.png` is `301.6 KB`** (oversized for a tab favicon — resize to `<20 KB`).
- **API memory / DB query `EXPLAIN ANALYZE` / controlled load:** **`NOT TESTED`** (requires staging Neon DB + profiling environment).

---

## 10. Failure Recovery Test Cases (Cases A–L)

| Case | Scenario | Status | Expected Result | Actual Result / DB State | Recovery / Manual Intervention? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A** | Order created, payment fails | **NOT TESTED** (live) / Code reviewed | `FAILED`, stock released on timeout | Stock stays decremented forever (no release sweep) | **Manual** stock restock required |
| **B** | Payment succeeds, order update fails | **`FAILED`** (`REC-REG-B`) | Retriable (`500`), next webhook settles order | `webhook/route.ts:80-89` writes `processed` BEFORE order mutation → retry returns `duplicate: true`, order stuck `UNPAID` | **Manual** DB/owner fix required! |
| **C** | Webhook arrives twice (after success) | **`PASSED`** (`REC-C`) | 2nd call ignored idempotently | Returns `duplicate: true` sequentially (race window exists on concurrent `SELECT`-then-`INSERT`) | Auto (sequential) |
| **D** | Database temporarily unavailable | **BLOCKED** | Graceful `503` + retry queue | No circuit breaker / retry queue; silent `.catch(() => {})` drops mirror writes | **Manual** resync after outage |
| **E** | Shop closes during checkout | **NOT TESTED** (HTTP) / Unit verified | `409 SHOP_CLOSED` | Server checks `computeShopAvailability()`; UI Today slot picker still shows stale open slots (`OPS-REG-03`) | Auto (server blocks) |
| **F** | Stock becomes unavailable during checkout | **`PASSED`** (`INV-01`) | `409 OUT_OF_STOCK` | CAS retries on v2 and rejects cleanly; `stockGrams` stays `>= 0` | Auto |
| **G** | Customer disconnects after paying | **BLOCKED** | Webhook settles `PAID`; order preserved | Order saved in DB, **but** live webhook is `503` (secret unset) & `onClearCart()` fired early | **Manual** verification until webhook live |
| **H** | Refund request fails | **BLOCKED** | Status stays `REFUND_PENDING` | No Razorpay refund API exists (`admin/finance` writes DB string blindly) | **Manual** bank/dashboard refund |
| **I** | Notification service unavailable | **BLOCKED** | Order succeeds; failed alert queued for retry | Orders do not block on notifications, **but** no retry queue/outbox for failed WhatsApp/SMS | **Manual** `wa.me` follow-up |
| **J** | Partner loses internet accepting order | **NOT TESTED** | Safe retry without duplicate side-effects | No offline queue / idempotency token on status changes | Refresh & re-tap |
| **K** | App restarts during active transaction | **NOT TESTED** | CAS atomic commit or clean retry | `mutateMarketplace` CAS is atomic on Neon HTTP; `writeMarketplace` is NOT safe | Auto for CAS only |
| **L** | Backup restoration required | **BLOCKED** | Restore from PITR branch, verify counts | Runbook exists; **never executed or verified** in non-prod branch | **Manual** Neon Console PITR |

---

## 11. Security Regression Results

Re-ran critical Phase 2 controls via [tests/auth-security.test.ts](file:///Users/naveensv/fish shop /tests/auth-security.test.ts):
- **`PASSED`:** `AUTH-01` (salted `scrypt`), `AUTH-02` (password policy), `AUTH-03` (HMAC tamper rejection), `AUTH-04` (helper-level Customer A/B isolation), `SEC-01` (magic-byte SVG/HTML block), `SEC-02` (`safeJsonLd` escape).
- **`FAILED`:** `SEC-REG-01` (unverified phone binding takeover), `REC-REG-J` (cross-order payment replay).
- **Still open from Phase 2 (not yet fixed in `src/`):** Fail-open `POST /api/delivery/webhook`, unfiltered cross-shop `saved.orders` leaks, `canReadPrivateMedia()` gap, unauthenticated `POST /api/messaging/webhook`, `12` Supabase migration tables without RLS, legacy `002` policies.

---

## 12. Confirmed Defects & Recovery Limitations

- **P0:** All `8` failing regression tests in `tests/run-all.ts` (`SEC-REG-01`, `OPS-REG-01`, `OPS-REG-02`, `OPS-REG-03`, `REC-REG-B`, `REC-REG-J`, `REC-REG-RACE`, `REC-REG-TOK`) plus Phase 2–4 P0s.
- **P1:**
  - `26 / 27` outbound server `fetch()` calls missing `AbortSignal.timeout(...)`.
  - Zero error tracking / APM / structured logging / alerting SDKs (silent `catch` & `.catch(() => {})` everywhere).
  - `/api/marketplace?catalog=1` **`8.075s`** cold/miss TTFB (investigate cold-start + `ensureNeonSchema()` + `admin_ops_shops` sub-query on every cache miss).
  - Zero CI/CD workflow (`.github/workflows/`) and `npm run lint` failing (`64` errors, `4` warnings).
  - Unverified Neon PITR backup restoration & missing RTO/RPO targets.
- **P2:** `src/app/icon.png` is `301.6 KB`; `567 KB` unused non-fish category images in `public/images/`; no Playwright E2E suite yet; no down-migrations or transactional outbox for notifications/mirror syncs.

---

## 13. Recommended Fixes (Prioritized — Awaiting Approval)

1. **Fix all 8 failing regression tests (`tests/run-all.ts` → `25/25 PASSED`)** plus Phase 2–4 P0/P1 items (`src/` changes).
2. **Add `AbortSignal.timeout(8000)`** to all 26 outbound `fetch()` calls in `razorpay-server.ts`, `otp-service.ts`, `delivery-server.ts`, `google-maps-server.ts`, and `messaging-service.ts`.
3. **Add lightweight observability:** structured JSON error logger with request correlation ID (redacting PII/secrets) + optional Sentry DSN integration (or Vercel Log Drains + alert rules for 5xx/webhook/DB errors).
4. **Optimize `/api/marketplace?catalog=1`:** remove `admin_ops_shops` dynamic import/query from the hot public catalog path (cache expired shop IDs or store `subscriptionExpired` directly on shop record / ISR tag), reducing cold miss from `8.075s` toward `<0.5s`.
5. **Add `.github/workflows/ci.yml`** running `npx tsc --noEmit`, `npx jiti tests/run-all.ts`, and `npm run build` on every push/PR (add `npm run lint` once React 19 lint errors are resolved).
6. **Verify disaster recovery:** create a temporary **non-production Neon branch** from current production timestamp, confirm row counts & integrity queries, record actual RTO/RPO in `docs/BACKUP_AND_RECOVERY.md`, then delete the temp branch.
7. **Shrink `src/app/icon.png`** from `301 KB` to `<20 KB` (`64×64` or `192×192` optimized PNG) and add Playwright smoke tests against a staging deployment.

---

## Approval Gate

No `src/` files, `package.json`, database settings, production records, live keys, or deployments were changed in Phase 5. The repository now contains **all 5 audit reports** (`docs/PHASE_2_...` through `docs/PHASE_5_...` + Phase 1 reports) plus the **repeatable test suite (`tests/run-all.ts`)**.

Please confirm which step you want next:
1. **Fix all P0/P1 issues across Phases 2–5** until `npx jiti tests/run-all.ts` hits **`25/25 PASSED`**, `tsc --noEmit` passes, and `npm run build` passes (keeping live Razorpay keys disabled until approved).
2. **Also optimize `/api/marketplace?catalog=1` (`8.075s`) + add outbound fetch timeouts + structured error logging + GitHub CI workflow.**
3. **Run live staging deployment / backup-restore drill** (requires your staging Neon branch & approval).
