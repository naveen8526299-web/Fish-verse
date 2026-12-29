# FissoFish — Phase 7: First Real Shop Pilot & Controlled Production Launch Report

- **Date:** 2026-12-29 (IST)
- **Repository:** `https://github.com/naveen8526299-web/Fish-verse`
- **Live URL:** `https://fissofish.in` *(running commit `5ac2389` — Phase 6 fixes sit on local branch `production-readiness-fixes` and are NOT deployed)*
- **Decision:** **`NOT READY`** *(per Section 13: critical requirements / deployment / external approvals / live pilot evidence remain incomplete)*

> **Strict Rule Check:** Zero live payments enabled, zero production credentials changed, zero production migrations executed, zero deployments made, zero real customer messages sent, zero refunds issued.

---

## 1. Phases 1–6 Gate Verification

| Gate | Status | Evidence |
| :--- | :--- | :--- |
| Architecture & security audits (Phases 1–2) | **COMPLETED (Audit)** | `PRODUCTION_READINESS_AUDIT.md`, `PHASE_2_SECURITY_DATABASE_AUDIT.md` |
| Payment & ops audits (Phases 3–4) | **COMPLETED (Audit)** | `PHASE_3_PAYMENT_ORDER_AUDIT.md`, `PHASE_4_SHOP_INVENTORY_DELIVERY_AUDIT.md` |
| Reliability & baseline suite (Phase 5) | **COMPLETED (Audit)** | `PHASE_5_RELIABILITY_RECOVERY_AUDIT.md`, `tests/run-all.ts` |
| Phase 6 P0/P1 code fixes committed & **deployed live** | **BLOCKED / NOT DEPLOYED** | Fixes live only locally on branch `production-readiness-fixes`; `https://fissofish.in` still serves unpatched `5ac2389`! |
| Customer & shop data isolation proven **live** | **NOT VERIFIED LIVE** | Unit/static checks `28/28 PASSED` on branch; live multi-account HTTP E2E NOT executed |
| Payment verification proven in **Razorpay sandbox** | **BLOCKED** | No `rzp_test_*` keys configured; live webhook returns `503 RAZORPAY_WEBHOOK_SECRET not configured` |
| Backup restoration verified | **BLOCKED** | `BACKUP_AND_RECOVERY.md` exists; Neon PITR restore drill NOT executed |
| External approvals (Razorpay Route/PA, FSSAI review, deploy approval) | **MISSING** | Awaiting explicit owner confirmation |

**STOP Triggered:** Multiple mandatory launch gates are unsatisfied — **live pilot transactions must NOT start yet**.

---

## 2. First Shop Onboarding Checklist (Real Coimbatore Shop — No Fake Records)

Use this checklist for your first genuine shop (e.g., **POOVAI STAR FISH STALL**, Saravananpatti, once verified with the owner directly — **do not auto-assume approval**):

- [ ] **Identity & Authorization:** Confirm signed Partner Terms agreement and legal authorization of the shop owner (`owner` account email + phone verified via OTP).
- [ ] **Business Licence & FSSAI:** Verify active FSSAI certificate number & expiry on government FoSCoS portal (match stall name & Saravananpatti/local address).
- [ ] **Contact & Care Number:** Verify working 10-digit Tier-1 shop customer care mobile & WhatsApp number (`customer_care_phone`, call hours).
- [ ] **Location Pin:** Confirm exact dragged pin on map (`lat`/`lng`, street, landmark, 6-digit pincode) — no default Gandhipuram pin.
- [ ] **Operating Hours (IST):** Confirm real morning & evening shift hours (`Asia/Kolkata`) + weekly off day.
- [ ] **Catalog & Stock Accuracy:** Confirm fish-only category separation, real English + Tamil names, real `1kg`/`500g`/`250g` prices, real photos (`shop-assets`), and opening `stockGrams` (test `0g` out-of-stock item stays hidden/blocked).
- [ ] **Fulfillment & Zone:** Confirm Self-Pickup vs Home Delivery, delivery radius (km), fees, free-delivery threshold, and Tomorrow pre-order token rules.
- [ ] **Cancellation & Refund Policy:** Owner confirms handling for cancellations before cutting vs spoiled/missing fish within 2-hour freshness window.
- [ ] **Device Check:** Owner tests Partner PWA on **their actual phone** (Android Chrome / iPhone Safari) to confirm login, Open/Closed toggle, order alert sound (foreground + unlock tap), and WhatsApp receipt link.

---

## 3. Production Environment Verification

| Item | Current Verified State | Action Before Pilot |
| :--- | :--- | :--- |
| Domain & HTTPS | `https://fissofish.in` `HTTP 200` with HSTS (`max-age=31536000; includeSubDomains`) | Verified |
| Security Headers | `X-Frame-Options: DENY`, `nosniff`, CSP, `Referrer-Policy`, `Permissions-Policy` in `vercel.json` | Verified |
| Deployed Code | `5ac2389` (pre-Phase 6!) | **MUST approve, merge, and deploy `production-readiness-fixes`** |
| Secrets Separation | Zero real secrets in git history; dedicated env names documented in Phase 6 | Set distinct `ADMIN_SESSION_SECRET`, `OWNER_SESSION_SECRET`, `CUSTOMER_SESSION_SECRET`, `DELIVERY_WEBHOOK_SECRET`, `META_APP_SECRET` in Vercel |
| Storage & RLS | `supabase/migrations/20261229_phase6_security_rls_consolidation.sql` prepared | Execute on staging first, then prod (only if Supabase enabled) |
| Catalog Performance | `/api/marketplace?catalog=1` measured `8.075s` cold TTFB live | Re-measure after deploying 60s expired-shop cache |
| Logging & Monitoring | Console errors added to webhook/sync paths on branch; no external APM | Wire Vercel Log Drain / Sentry + uptime monitor |
| Backup & Recovery | Runbook present; restore untested | Run 1 non-production Neon PITR branch restore drill |

---

## 4. Live Payment Activation Approval Gate (Hold — Approval Required)

**Do NOT enable live Razorpay keys yet.** Recommend **Direct Shop UPI (manual owner verify) + Self-Pickup / COD** for Pilot Wave 1 (5–10 invited customers) while completing Razorpay onboarding:

- [ ] Razorpay KYC & live merchant account approved.
- [ ] Legal/compliance decision signed: **Razorpay Route (Linked Accounts)** for multi-vendor splits vs **Direct Shop UPI** per stall (no unauthorized fund pooling).
- [ ] Test Mode (`rzp_test_*`) verified end-to-end (Scenarios A–L: success, failure, delayed webhook, duplicate webhook, replay rejection, advance token `PARTIAL`, `refund.processed`).
- [ ] Live webhook endpoint `https://fissofish.in/api/razorpay/webhook` registered with `payment.captured`, `payment_link.paid`, `payment.failed`, `refund.created`, `refund.processed`, `refund.failed` and `RAZORPAY_WEBHOOK_SECRET` set in Vercel.
- [ ] `RAZORPAY_USE_EDGE_FUNCTIONS` confirmed `false` / unset (do not route to drifting Edge Functions).
- [ ] Explicit owner sign-off to switch `rzp_test_*` → `rzp_live_*`.

---

## 5. Controlled Pilot Plan (5–10 Invited Customers — Execute ONLY After Deploy & Sign-Off)

1. Inform 5–10 invited Coimbatore customers clearly that this is a **controlled pilot** (share Tier-1 shop number + Tier-2 helpline `+91 93632 28912`).
2. Record **every pilot order** in a reconciliation sheet (without storing raw card/PIN/UPI MPIN secrets):
   `Order ID | Invoice # | Customer Ref | Shop ID | Items/Weights | Expected ₹ | Payment Ref (UTR / pay_*) | Verification Status | Order Status | Stock Before → After | Delivery/Pickup Proof | Refund Ref`
3. Verify daily: FissoFish orders vs `payment_events` vs bank/UPI statement or Razorpay dashboard vs settlement payouts. Investigate any `₹1`+ mismatch before next day's orders open.

---

## 6. Incident Response Procedures

| Incident | Immediate Action | Owner | Customer Communication | Recovery / Reconciliation |
| :--- | :--- | :--- | :--- | :--- |
| Payment charged, order missing | Freeze checkout for affected shop if recurring; check `payment_webhook_events` + bank/Razorpay | Founder (`+91 93632 28912`) | Call/WhatsApp within 15 min confirming hold & SLA | Match `pay_*`/UTR; fulfill manually or refund — **never auto-retry uncertain payments** |
| Duplicate payment | Verify 2 distinct `pay_*`/UTR refs on bank/Razorpay | Founder + Finance | Confirm duplicate caught & refund ETA (5–7 business days) | Refund duplicate strictly with traceable `refund_id`/UTR |
| Incorrect order amount | Pause item/coupon causing mismatch; preserve invoice snapshot | Founder + Partner | Explain correction transparently before dispatch | Reconcile delta; honor lower advertised rate or cancel+refund |
| Failed refund | Keep status `REFUND_PENDING`; escalate to Razorpay/bank ticket | Founder | Share ticket ref & updated bank timeline | Re-attempt only after verifying original refund did not settle |
| Customer data exposure | Immediately rotate session secrets & affected keys; pull Vercel logs | Founder / Security | Assess DPDP notification obligation with legal counsel | Patch, audit `admin_audit_logs`, verify isolation |
| Shop unavailable / out of stock | Toggle shop CLOSED (`force_closed`) immediately | Shop Owner | Offer switch to another slot/shop or full cancellation refund | Restore stock accurately; reverse loyalty points if cancelled |
| Database outage / site down | Check Neon & Vercel status pages; stop accepting new orders | Founder | Post maintenance banner / WhatsApp pilot group | Promote last good Vercel deploy or recover from Neon PITR branch |

---

## 7. Rollback Plan

- **Application:** Vercel Deployments → Promote previous `READY` deployment (`< 30s`).
- **Database:** Restore named Neon pre-migration snapshot/branch; reconcile order & payment deltas — **never delete financial records or audit logs**.
- **Payments:** Remove `RAZORPAY_KEY_ID`/`SECRET` or toggle `razorpayEnabled = false` per shop to fall back instantly to Direct Shop UPI / Pickup.
- **Inventory:** Reconcile `stockGrams` manually against physical stall counter weight.

---

## 8. Final Business Decision

### **`NOT READY`**

**Why:**
1. Phase 6 fixes on branch `production-readiness-fixes` are **not yet deployed** to `https://fissofish.in` (live site still serves `5ac2389`).
2. External webhook secrets (`RAZORPAY_WEBHOOK_SECRET`, `DELIVERY_WEBHOOK_SECRET`, `META_APP_SECRET`) and Razorpay Test/Live onboarding remain unverified/unconfigured.
3. No real backup-restore drill, no staging live multi-account E2E test, and no real 5–10 customer pilot order evidence exist yet.
4. Remaining P1 items: `token_version` session revocation, unpaid/expired-hold stock-release cron, and Razorpay Route/PA legal decision.

**Clear Path to `READY FOR CONTROLLED PILOT`:**
1. Review & approve merging/deploying `production-readiness-fixes` (with dedicated Vercel secrets configured).
2. Run 1 Neon PITR restore drill + 1 staging multi-account E2E test + 1 real-handset iPhone/Android check.
3. Keep live Razorpay **OFF** for Wave 1 (use **Direct Shop UPI + Pickup/COD** on 1 verified shop, 5–10 invited customers) OR complete Test Mode (`rzp_test_*`) verification + Route/PA decision first.
