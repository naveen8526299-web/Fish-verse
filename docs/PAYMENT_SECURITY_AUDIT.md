# FissoFish — Payment Security & State-Machine Audit

**Audit Date:** 2026-12-29  
**Live Probe Status:** `POST https://fissofish.in/api/razorpay/webhook` → **`HTTP 503 {"error":"RAZORPAY_WEBHOOK_SECRET not configured."}`** (Razorpay is **NOT live-ready / unconfigured**).

---

## 1. Razorpay 12-Point Security Checklist

| # | Check | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Payment orders created server-side | **PASS** | `src/app/api/razorpay/create-order/route.ts:55-75` |
| 2 | Amounts calculated server-side (paise) | **PASS** | Uses `order.advanceTokenAmount` or `order.grandTotal` from DB (`create-order:45-52`), never client amount |
| 3 | Product prices tamper-proof | **PASS** | `POST /api/marketplace` recomputes unit prices, pack totals, delivery fees, and shop-scoped coupons server-side |
| 4 | Payment signatures verified server-side | **PASS** | `hmacSha256Hex(keySecret, "${rzpOrderId}|${rzpPaymentId}")` + `timingSafeEqualHex` (`verify-payment/route.ts:56-57`) |
| 5 | Webhooks verify raw-body signature | **PASS** | `request.text()` raw body + `x-razorpay-signature` + `timingSafeEqualHex` (`webhook/route.ts:14-24`); fails closed with `503` if unset |
| 6 | Webhook idempotency enforced | **PASS** | Deduplicates via `payment_webhook_events(webhook_event_id)` in Postgres (`webhook/route.ts:74-80`) |
| 7 | Duplicate callbacks prevented | **PASS** | Returns `{ received: true, duplicate: true }` |
| 8 | Failed payments never marked `PAID` | **PASS** | Non-captured payments map to `FAILED` / `UNPAID`; UPI UTR proofs remain `PENDING_VERIFICATION` |
| 9 | Browser redirect cannot confirm payment | **PASS** | Payment callback only links to `/?invoice=...`; status updates require server verification/webhook/manual seller verify |
| 10 | Payment & order state consistency | **PARTIAL (P1)** | `settleRazorpayPaymentOnState` (`razorpay-server.ts:229-243`) marks `paymentStatus: "PAID"` even when only an **advance token** was paid (must set `PARTIAL` + `paymentStage: "token_paid"`!) |
| 11 | Refunds tracked & verified | **FAIL (P1)** | No Razorpay `refund.created` / `refund.processed` / `refund.failed` webhook handlers; no `REFUND_PENDING` or `PARTIALLY_REFUNDED` transition API |
| 12 | Auditable payment records | **PASS** | `paymentEvents` log captures `expectedAmountPaise`, `receivedAmountPaise`, `mismatchFlag`, `providerRef`, `actor`, `notes` |

---

## 2. Specific Payment Findings

| ID | Severity | Location | Finding & Required Fix |
| --- | --- | --- | --- |
| **P-01** | **P0** | `src/app/api/razorpay/payment-link/route.ts:114, 124` | Returns unfiltered `orders: saved.orders` (**all shops' PII**) AND uses non-atomic `writeMarketplace`. Fix: `mutateMarketplace` + `.filter((o) => o.shopId === auth.owner.shopId)`. |
| **P-02** | **P1** | `src/app/api/razorpay/create-order/route.ts` & `verify-payment/route.ts` | Missing caller authorization (`fv_customer` session / `billToken` / `owner` / `admin`) before creating or probing Razorpay orders. |
| **P-03** | **P1** | `src/lib/razorpay-server.ts:229-243` | `settleRazorpayPaymentOnState()` does not handle `advance_token` orders separately (sets `PAID` instead of `PARTIAL` / `token_paid` + preserving `balanceDueAmount`). |
| **P-04** | **P1** | `src/app/api/razorpay/webhook/route.ts` | Missing `refund.created` / `refund.processed` / `refund.failed` handling and `REFUND_PENDING` / `PARTIALLY_REFUNDED` state transitions. |
| **P-05** | **P1** | Live Environment | `RAZORPAY_WEBHOOK_SECRET` (and likely `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`) not configured in Vercel → live `503`. **Do NOT enable online card payments until configured and sandbox-tested.** |
| **P-06** | **P1** | `src/app/api/marketplace/route.ts:1175, 1265` | `submit_payment_proof` and `verify_payment` use non-atomic `writeMarketplace` (race risk against concurrent orders) and leak `saved.orders` (see S-02). |

---

## 3. Target Payment State Machine (Recommended Alignment)

`CREATED` (`UNPAID`) → `PENDING` (`PENDING_VERIFICATION` for UTR) → `AUTHORIZED` → `PAID` (or `PARTIAL` for `advance_token`) / `FAILED` → `REFUND_PENDING` → `PARTIALLY_REFUNDED` / `REFUNDED`.  
Card numbers, CVVs, and UPI PINs are **never** stored anywhere in FissoFish.

## 4. Recommended Launch Payment Mode

Launch the first shop tomorrow on **Direct Shop UPI QR (with manual seller UTR/bank verification) + Counter Pickup/COD** ONLY — after fixing **P-01** and **P-06** in Phase 6. Keep Razorpay disabled until sandbox keys (`rzp_test_...`) and webhook testing pass.
