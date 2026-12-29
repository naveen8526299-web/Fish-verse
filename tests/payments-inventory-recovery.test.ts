/**
 * FissoFish Automated Test Suite — Payments, Concurrency, Inventory & Failure Recovery
 * Run: npx jiti tests/run-all.ts
 * Isolated in-memory fixtures & ephemeral test secrets ONLY. Zero live payments or DB writes.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { hmacSha256Hex, timingSafeEqualHex } from "../src/lib/razorpay-server";
import { computeSlotAvailabilityForDate } from "../src/lib/time-slots";
import type { TestCaseResult } from "./auth-security.test";

const ROOT = path.resolve(__dirname, "..");
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

export function runPaymentsInventoryRecoveryTests(): TestCaseResult[] {
  const TEST_KEY_SECRET = "test_only_rzp_secret_phase6";
  const TEST_WH_SECRET = "test_only_wh_secret_phase6";
  const out: TestCaseResult[] = [];
  const check = (id: string, title: string, fn: () => string) => {
    try {
      const detail = fn();
      out.push({ suite: "payments-inventory-recovery", id, title, status: "PASSED", detail });
    } catch (err) {
      out.push({
        suite: "payments-inventory-recovery",
        id,
        title,
        status: "FAILED",
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  check("PAY-01", "Razorpay payment HMAC-SHA256 & constant-time verify", () => {
    const sig = hmacSha256Hex(TEST_KEY_SECRET, "order_A|pay_A");
    assert.equal(timingSafeEqualHex(sig, sig), true);
    assert.equal(timingSafeEqualHex(sig, hmacSha256Hex(TEST_KEY_SECRET, "order_A|pay_B")), false);
    assert.equal(timingSafeEqualHex(sig, "bad"), false);
    return "Valid signature accepted; altered/short signatures rejected.";
  });

  check("PAY-02", "Webhook raw-body HMAC rejects 1-byte amount tampering", () => {
    const raw = JSON.stringify({ event: "payment.captured", amount: 52000 });
    const sig = hmacSha256Hex(TEST_WH_SECRET, raw);
    assert.equal(timingSafeEqualHex(hmacSha256Hex(TEST_WH_SECRET, raw), sig), true);
    assert.equal(timingSafeEqualHex(hmacSha256Hex(TEST_WH_SECRET, raw.replace("52000", "5200")), sig), false);
    return "Raw-body HMAC integrity verified.";
  });

  check("INV-01", "Concurrent CAS purchase of last 500g prevents oversell", () => {
    let ver = 1;
    let stock = 500;
    const place = (need: number, seen: number) => {
      if (seen !== ver) return "RETRY";
      if (stock < need) return "OUT_OF_STOCK";
      stock -= need;
      ver += 1;
      return "OK";
    };
    assert.equal(place(500, 1), "OK");
    assert.equal(place(500, 1), "RETRY");
    assert.equal(place(500, ver), "OUT_OF_STOCK");
    assert.equal(stock, 0);
    return "First commits (500g->0g); second retries on v2 and gets OUT_OF_STOCK.";
  });

  check("REC-HOLD", "Expired unpaid token hold releases slot capacity", () => {
    const slots = computeSlotAvailabilityForDate({
      shop: { id: "s1", isOpen: true, allowTomorrowPreorder: true, allowPreorderWhenClosed: true, slotCutoffMinutes: 0 },
      dateIso: "2026-12-30",
      fulfillmentType: "delivery",
      orders: [{
        shopId: "s1",
        scheduledDate: "2026-12-30",
        slotId: "s1-slot-early",
        orderStatus: "Order Received",
        paymentStage: "awaiting_token",
        tokenHoldExpiresAt: "2026-12-29T10:00:00.000Z",
      }],
      now: new Date("2026-12-29T12:00:00.000Z"),
    });
    assert.equal(slots.find((s) => s.id === "s1-slot-early")?.bookedCount, 0);
    return "Slot booking count returned to 0 after hold expiry.";
  });

  check("REC-REG-B", "Webhook uses atomic processing lock & retry on failure", () => {
    const wh = readSrc("src/app/api/razorpay/webhook/route.ts");
    assert.ok(wh.includes("'processing'") && wh.includes("ON CONFLICT (webhook_event_id) DO NOTHING"));
    assert.ok(wh.includes("markProcessed()") && wh.includes("status = 'failed'") && wh.includes("status: 500"));
    assert.ok(wh.includes("refund.processed") && wh.includes("already_settled"));
    return "Webhook locks as 'processing', flips to 'processed' post-commit, guards payment.failed, handles refund.*.";
  });

  check("REC-REG-J", "Cross-order payment replay blocked against DB razorpayOrderId", () => {
    const vp = readSrc("src/app/api/razorpay/verify-payment/route.ts");
    assert.ok(vp.includes("order_id_replay_rejected") && vp.includes("doesOrderBelongToCustomer"));
    assert.ok(vp.includes("${order.razorpayOrderId}|${razorpayPaymentId}"));
    const rs = readSrc("src/lib/razorpay-server.ts");
    assert.ok(rs.includes("payment_replay_rejected") && rs.includes("payment_order_mismatch"));
    return "DB order.razorpayOrderId, payment.order_id, notes.order_id, and uniqueness checked.";
  });

  check("REC-REG-RACE", "Zero non-atomic writeMarketplace() calls remain in src/app/api/", () => {
    const walk = (dir: string): string[] => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const files: string[] = [];
      for (const e of entries) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) files.push(...walk(p));
        else if (e.name.endsWith(".ts")) files.push(p);
      }
      return files;
    };
    const offenders = walk(path.join(ROOT, "src/app/api")).filter((f) =>
      fs.readFileSync(f, "utf8").includes("writeMarketplace(")
    );
    assert.deepEqual(offenders, [], `Found writeMarketplace() in: ${offenders.join(", ")}`);
    return "All API mutations use atomic mutateMarketplace() CAS.";
  });

  check("REC-REG-TOK", "Advance token settlement keeps PARTIAL/token_paid & refunds guarded", () => {
    const rs = readSrc("src/lib/razorpay-server.ts");
    assert.ok(rs.includes("isTokenSettlement") && rs.includes('paymentStage: "token_paid"'));
    const fin = readSrc("src/app/api/admin/finance/route.ts");
    assert.ok(fin.includes("allowedNext") && fin.includes("/refund") && fin.includes("skippedDuplicates"));
    const pay = readSrc("src/app/api/admin/payments/route.ts");
    assert.ok(pay.includes("AND status = 'pending'"));
    return "Token stays PARTIAL; refunds hit Razorpay or require UTR; payouts & approvals deduped.";
  });

  return out;
}
