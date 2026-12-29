# FissoFish — Application Security Audit

**Audit Date:** 2026-12-29  
**Scope:** All `74` API routes, auth/session modules, media upload/read routes, `22` Supabase SQL migrations, XSS/SQLi/injection scans, and live unauthenticated probes against `https://fissofish.in`.

---

## P0 — Critical Security & Data-Leak Vulnerabilities

### S-01 [P0] — Unauthenticated Fail-Open Delivery Webhook (`CONFIRMED LIVE`)
- **File:** `src/app/api/delivery/webhook/route.ts:11-17, 72-86`
- **Evidence:** `if (webhookSecret && request.headers.get("x-delivery-webhook-secret") !== webhookSecret)` skips auth completely when `DELIVERY_WEBHOOK_SECRET` is unset. Live probe `POST https://fissofish.in/api/delivery/webhook` with no auth returned **`HTTP 200 {"received":true,"matched":false}`**.
- **Impact:** Any anonymous caller knowing/guessing an `order_id` or `bookingId` can mark deliveries `DELIVERED` **and** receive the entire `orders`, `deliveryBookings`, and `deliveryEvents` arrays (all customers' names, phones, addresses, GPS pins).
- **Required Fix:** Fail **CLOSED** (`503` when `DELIVERY_WEBHOOK_SECRET` is missing), use `crypto.timingSafeEqual`, switch to `mutateMarketplace`, and return `{ received: true, matched: true, bookingStatus }` only (NEVER return `orders`).

### S-02 [P0] — Cross-Tenant / Cross-Customer PII Leaks (`orders: saved.orders`)
Unfiltered `saved.orders` (containing all shops' customer names, `+91` phone numbers, home addresses, GPS coordinates, and UTRs) are returned in **9 API response sites**:
1. `src/app/api/marketplace/route.ts:1183` (`submit_payment_proof` — returns ALL `orders` & `paymentEvents` to a **customer**)
2. `src/app/api/marketplace/route.ts:1272` (`verify_payment` — returns ALL `orders` & `paymentEvents` to Shop A)
3. `src/app/api/marketplace/route.ts:1465` (`rate_order` — returns ALL `orders` to a **customer**)
4. `src/app/api/marketplace/route.ts:1798` (`save_sealed_parcel` — returns ALL `orders` & `deliveryBookings` to Shop A)
5. `src/app/api/razorpay/payment-link/route.ts:124` (returns ALL `orders` to Shop A)
6. `src/app/api/delivery/book/route.ts:86` (returns ALL `orders` to Shop A)
7. `src/app/api/delivery/manual/route.ts:107` (returns ALL `orders` to Shop A)
8. `src/app/api/delivery/status/route.ts:60` (returns ALL `orders` to Shop A)
9. `src/app/api/delivery/webhook/route.ts:85` (returns ALL `orders` to unauthenticated caller — see S-01)
- **Required Fix:** Filter owner responses strictly by `.filter((o) => o.shopId === auth.owner.shopId)` and customer responses strictly to `{ order: updatedOrder }` (never return `saved.orders` to a customer!).

### S-03 [P0] — Private Media Authorization Too Broad (`payment-proofs` / `quality-claims`)
- **File:** `src/app/api/media/[filename]/route.ts:21-29`
- **Evidence:** `canReadPrivateMedia()` returns `true` for `Boolean(decodeCustomerSession(cookieStore.get(CUSTOMER_COOKIE_NAME)?.value))`.
- **Impact:** Any Customer A holding any valid `fv_customer` cookie can read Customer B's uploaded UTR screenshot or quality-claim photo if the filename is leaked/known.
- **Required Fix:** Record `owner_shop_id` / `owner_customer_id` / `order_id` metadata on `fv_media_assets` (migration plan required) and verify strict ownership (admin `aal2`, matching `owner.shopId`, or matching `customerSession.orderIds`).

---

## P1 — High-Priority Security Findings

### S-04 [P1] — Static Fallback Encryption Key in Admin Auth
- **File:** `src/lib/admin-auth.ts:16-22`
- **Evidence:** Falls back to `"fisso-dev-fallback-key-change-in-production"` if `ADMIN_SESSION_SECRET`, `ADMIN_TOTP_KEY`, and `DATABASE_URL` are unset (unlike `server-secrets.ts`, which throws in production).
- **Required Fix:** Reuse `resolveServerSecret("admin-totp", [...])` so production throws instead of silently encrypting TOTP secrets with a known literal.

### S-05 [P1] — Missing Caller Ownership Check on Razorpay `create-order` & `verify-payment`
- **Files:** `src/app/api/razorpay/create-order/route.ts`, `src/app/api/razorpay/verify-payment/route.ts`
- **Impact:** Any caller with an `order_id` UUID can initiate Razorpay orders or submit verification probes.
- **Required Fix:** Verify matching `fv_customer` session (`orderIds`), signed `billToken`, shop owner (`requireOwnerForShop`), or admin `aal2`.

### S-06 [P1] — Secret Fallback Coupling (`owner-auth.ts`, `server-secrets.ts`)
- **Files:** `src/lib/owner-auth.ts:10-16`, `src/lib/customer-session.ts:30-35`
- **Impact:** Cross-falls back to `DATABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` / other session secrets instead of failing loudly if dedicated secrets are missing; rotating one rotates others unexpectedly.

---

## Verified Security Controls (PASS)

- **SQL Injection:** `0` `sql.raw` calls found; Neon queries use tagged parameterized templates.
- **XSS / Code Execution:** `0` `eval()`, `new Function()`, `child_process`, or `exec()`; every `dangerouslySetInnerHTML` wraps `safeJsonLd(...)`.
- **Supabase RLS & `SECURITY DEFINER`:** All `SECURITY DEFINER` functions in `supabase/migrations/` include `SET search_path = public`; `20261221_security_hardening.sql` drops legacy open `USING (true)` write policies; all 16 loyalty tables enable RLS with zero anonymous write policies.
- **Password & Session Crypto:** `scrypt` hashing (`admin-auth.ts` & `marketplace.ts`), automatic rehash upgrade on login, timing-safe HMAC verification on `fv_customer`, `fv_owner_id`, `fv_device`, and Razorpay webhooks; `httpOnly`, `sameSite=lax`, `secure` cookie flags.
- **Rate Limiting:** Shared DB-backed `checkSharedRateLimit` active on `owner_login`, `customer_signup`, `customer_login`, `media_upload`, and `admin_login_attempts` (5-failure lockout).
- **File Uploads (`src/app/api/media/route.ts`):** Authenticates **before** parsing `formData()`, validates MIME allowlist (`jpg`/`png`/`webp`), enforces `5 MB` cap, checks binary magic bytes (`verifyImageMagicBytes`), and scopes shop write buckets to `owner.shopId`.
- **HTTP Security Headers (`vercel.json`):** `HSTS`, `CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- **Live Unauth Auth Checks:** `/api/admin/overview` (`401`), `/api/admin/loyalty` (`401`), `/api/partner/growth` (`401`), `/api/integrations/status` (`401`), `/api/commerce?mode=loyalty_summary&phone=...` (`401`), `POST /api/loyalty` (`401`).
- **Secrets Hygiene:** `0` hardcoded API keys or `service_role` tokens found in tracked frontend/loyalty source.
