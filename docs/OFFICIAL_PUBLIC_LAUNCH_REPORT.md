# FissoFish 2027 — Official Public Launch & Go-Live Readiness Report

**Website:** https://fissofish.in  
**Runtime Stack:** Next.js 16.5.1 (App Router, Turbopack) + React 19.3.1 + TypeScript 5 + Tailwind CSS v4.3.3 + Neon PostgreSQL (`@neondatabase/serverless`), RLS mirror SQL in `supabase/migrations/`.

## 1. Go-Live Status Summary
- **Production Website Status:** **LIVE (Controlled Soft Launch)** — HTTPS active on `https://fissofish.in` (Vercel `iad1`), zero runtime errors.
- **Automated Online Payments:** **BLOCKED (Safely OFF)** — `payment_gateway_razorpay` stays **OFF** until live Razorpay keys & webhook secret are approved and configured.
- **Central Rider Delivery Network:** **GATED OFF** — `/delivery` honestly states only `Shop-Managed Delivery` and `Customer Self-Pickup` are active.

## 2. Part 14 Final Go-Live Acceptance Checklist
- [x] **PASS** — Production build succeeds (`185+` routes, zero Turbopack warnings)
- [x] **PASS** — HTTPS & custom domain `fissofish.in` active
- [x] **PASS** — Multi-page navigation (`/`, `/category/*`, `/shop/*`, `/product/*`, `/search`, `/offers`, `/help`, `/partner-with-us`, `/our-story`, `/our-platform`, `/business`, `/careers`, `/news`, `/press`)
- [x] **PASS** — Fish, Chicken, Mutton, Eggs dedicated category pages & empty-state guards
- [x] **PASS** — Search bilingual EN/TA/Tanglish (fixed `waterType` cross-match bug + 1-tap segmented sort pills)
- [x] **PASS** — Multi-shop cart & per-shop checkout grouping
- [x] **PASS** — Privacy, Terms, Partner Terms, Refund, Delivery, Food Safety, Grievance pages
- [x] **PASS** — Admin RBAC, AAL2 MFA, immutable audit logs, System Health (`/admin/system-health`), Growth CRM (`/admin/growth`), Corporate CMS (`/admin/corporate`), Investor access gate (`/business/investor-information`)
- [x] **PASS** — Zero leaked secrets in `src/` client bundles or `NEXT_PUBLIC_*` / `VITE_*`
- [x] **PASS** — Launch announcement creatives prepared for review (NOT auto-published)
- [ ] **PARTIAL** — Active shop data hygiene: manually clear legacy `waterType: "SEA FISH"` on two live `AR FISH HOUSE` chicken products in `/partner/` or `/admin/products`
- [ ] **BLOCKED** — Razorpay live merchant approval & production credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`)
- [ ] **BLOCKED** — Resend DNS verification (`DKIM` / `SPF` / `DMARC`) on Hostinger for `fissofish.in`
- [ ] **BLOCKED** — SMS / WhatsApp OTP provider credentials (`FAST2SMS_API_KEY` / `MSG91_AUTH_KEY` / `TWILIO_ACCOUNT_SID` / `WHATSAPP_TOKEN`)
- [ ] **BLOCKED** — Server-side VAPID keys + `push_subscriptions` table for OS Web Push
- [ ] **BLOCKED** — Apple Developer (\$99/yr), Google Play (\$25), and Android SDK (`gradle`/`adb`) for native store releases
- [ ] **NOT TESTED** — Full legal/FSSAI/GST sign-off by qualified Indian counsel
- [ ] **NOT TESTED** — Confirm Neon PITR backup retention tier & run isolated staging restore drill
- [ ] **NOT TESTED** — Submit `/sitemap.xml` in Google Search Console (indexing/rankings cannot be guaranteed)
- [ ] **NOT TESTED** — Authenticated live customer→partner→admin E2E order cycle using test accounts in staging
- [ ] **NOT TESTED** — Lighthouse & physical-device mobile/PWA tests

## 3. Rollback Plan
1. **Application:** Use Vercel Deployment History to promote the immediately preceding `READY` rollback candidate (`isRollbackCandidate: true`).
2. **Database:** All migrations (`supabase/migrations/20270102_*.sql`) are strictly additive (`CREATE TABLE IF NOT EXISTS`, `ON CONFLICT DO NOTHING`) with explicit rollback comments; never drop production tables containing customer/order records.
3. **Emergency Maintenance:** Toggle `maintenance_mode` in `/admin/system-health` (`settings:update`, audit-logged) while preserving `/admin/*` recovery access.
