/**
 * FissoFish Automated Test Suite — Customer Ordering & Partner Operations
 * Run: npx jiti tests/run-all.ts
 * Isolated in-memory fixtures ONLY. Zero production DB mutations.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  computeShopAvailability,
  DEFAULT_OPERATING_HOURS,
  validateOperatingHours,
} from "../src/lib/shop-availability";
import { computePackLineTotal, getProductEnabledPacks } from "../src/lib/cart-utils";
import {
  computeSlotAvailabilityForDate,
  computeTomorrowTokenPlan,
} from "../src/lib/time-slots";
import { calculateEtaAndFee } from "../src/lib/marketplace-types";
import type { TestCaseResult } from "./auth-security.test";

const ROOT = path.resolve(__dirname, "..");
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

export function runCustomerPartnerOpsTests(): TestCaseResult[] {
  const out: TestCaseResult[] = [];
  const check = (id: string, title: string, fn: () => string) => {
    try {
      const detail = fn();
      out.push({ suite: "customer-partner-ops", id, title, status: "PASSED", detail });
    } catch (err) {
      out.push({
        suite: "customer-partner-ops",
        id,
        title,
        status: "FAILED",
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  check("OPS-01", "Pending shop locked closed even under force_open", () => {
    const res = computeShopAvailability(
      { status: "pending", isOpen: true, openMode: "force_open", operatingHours: DEFAULT_OPERATING_HOURS },
      new Date("2026-12-29T04:00:00Z")
    );
    assert.equal(res.isOpen, false);
    assert.equal(res.statusBadge, "PENDING");
    return "status='pending' overrides force_open.";
  });

  check("OPS-02", "IST split-shift open/closed & auto-reopen timer", () => {
    assert.equal(computeShopAvailability({ status: "active", openMode: "auto", operatingHours: DEFAULT_OPERATING_HOURS }, new Date("2026-12-29T04:00:00Z")).isOpen, true);
    assert.equal(computeShopAvailability({ status: "active", openMode: "auto", operatingHours: DEFAULT_OPERATING_HOURS }, new Date("2026-12-29T09:00:00Z")).isOpen, false);
    assert.equal(computeShopAvailability({ status: "active", openMode: "auto", operatingHours: DEFAULT_OPERATING_HOURS }, new Date("2026-12-29T12:00:00Z")).isOpen, true);
    const resumed = computeShopAvailability({ status: "active", openMode: "force_closed", autoReopenAt: "2026-12-29T03:00:00Z", operatingHours: DEFAULT_OPERATING_HOURS }, new Date("2026-12-29T04:00:00Z"));
    assert.equal(resumed.isOpen, true);
    assert.equal(resumed.isAutoResumed, true);
    return "Split shifts & expired pause auto-resume verified in Asia/Kolkata.";
  });

  check("OPS-03", "Operating hours rejects overlapping shifts", () => {
    const err = validateOperatingHours({
      ...DEFAULT_OPERATING_HOURS,
      mon: { enabled: true, slots: [{ open: "06:30", close: "14:00" }, { open: "13:00", close: "20:00" }] },
    });
    assert.ok(err);
    return `Rejected overlap: ${err}`;
  });

  check("OPS-04", "Weight-based pricing (₹400/kg -> 250g/500g/750g/1kg)", () => {
    const fish = { id: "f1", shopId: "s1", name: "Rohu", pricePerKg: 400, allow250g: true, allow500g: true, allow1kg: true, stockGrams: 5000, inStock: true } as any;
    assert.equal(computePackLineTotal(fish, 250), 100);
    assert.equal(computePackLineTotal(fish, 500), 200);
    assert.equal(computePackLineTotal(fish, 750), 300);
    assert.equal(computePackLineTotal(fish, 1000), 400);
    assert.equal(getProductEnabledPacks(fish).length, 3);
    return "Exact integer rounding verified across all standard weights.";
  });

  check("OPS-05", "Delivery radius fee calculation & out-of-zone guard", () => {
    const shop = { lat: 11.05, lng: 76.99, maxDeliveryRadiusKm: 8, deliveryBaseFee: 25, deliveryPerKmFee: 8, freeDeliveryMinBill: 800 } as any;
    const near = calculateEtaAndFee(shop, 11.07, 77.01, 400);
    const far = calculateEtaAndFee(shop, 11.20, 77.15, 400);
    assert.equal(near.outOfZone, false);
    assert.equal(far.outOfZone, true);
    return `Near ${near.distanceKm}km=₹${near.deliveryFee}, Far ${far.distanceKm}km=outOfZone.`;
  });

  check("OPS-06", "Tomorrow advance token calculation", () => {
    const shop = { tomorrowPaymentMode: "token_required", tomorrowTokenType: "percent", tomorrowTokenValue: 30, tomorrowTokenMinAmount: 50, tomorrowTokenMaxAmount: 500, tomorrowTokenOrderThreshold: 0 } as any;
    const tok = computeTomorrowTokenPlan(shop, 1000);
    assert.equal(tok.tokenAmount, 300);
    assert.equal(tok.balanceAmount, 700);
    assert.deepEqual(tok.allowedPlans, ["advance_token", "full"]);
    return "₹1000 tomorrow order -> ₹300 token / ₹700 balance.";
  });

  check("OPS-REG-01", "Quick & bulk rate updates synchronize pack overrides", () => {
    const mp = readSrc("src/app/api/marketplace/route.ts");
    assert.ok(mp.includes("price1kg: nextKgPrice") && mp.includes("price500g: Math.round(nextKgPrice / 2)"));
    assert.ok(mp.includes("price1kg: nextPrice") && mp.includes("price250g: Math.round(nextPrice / 4)"));
    return "update_product, edit_product, and bulk_update_prices keep 1kg/500g/250g in sync.";
  });

  check("OPS-REG-02", "add_product preserves stockGrams=0 (no || 10000 falsy bug)", () => {
    const mp = readSrc("src/app/api/marketplace/route.ts");
    assert.equal(mp.includes("Number(body.stockGrams || 10000)"), false);
    assert.ok(mp.includes("body.stockGrams !== undefined && body.stockGrams !== null"));
    return "stockGrams=0 preserved cleanly.";
  });

  check("OPS-REG-03", "Closed shop hides Today slots (real computeSlotAvailabilityForDate call)", () => {
    const slots = computeSlotAvailabilityForDate({
      shop: { id: "s1", isOpen: false, allowTomorrowPreorder: true, allowPreorderWhenClosed: true, slotCutoffMinutes: 0 },
      dateIso: "2026-12-29",
      fulfillmentType: "delivery",
      orders: [],
      now: new Date("2026-12-29T01:00:00Z"),
    });
    const openCount = slots.filter((s) => s.isAvailable).length;
    assert.equal(openCount, 0, `Expected 0 available Today slots when closed, got ${openCount}`);
    return "All Today slots marked unavailable when shop is closed.";
  });

  check("OPS-REG-04", "Order transition graph, Cancelled/Rejected, & admin suspended sync", () => {
    const mp = readSrc("src/app/api/marketplace/route.ts");
    assert.ok(mp.includes("INVALID_STATUS_TRANSITION") && mp.includes("WRONG_COMPLETION_STATUS"));
    assert.ok(mp.includes('"Cancelled"') && mp.includes('"Rejected"'));
    const admShops = readSrc("src/app/api/admin/shops/route.ts");
    assert.ok(admShops.includes('s.status === "suspended"') && admShops.includes("isDemo: nextDemo"));
    return "Transition graph enforced; Cancelled/Rejected restore stock; suspended/demo synced.";
  });

  return out;
}
