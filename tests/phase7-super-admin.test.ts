import fs from "node:fs";
import path from "node:path";
import {
  computeAdminFinancialSummary,
  slugifyLocationPart,
} from "../src/lib/admin-overview-utils";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

function check(id: string, title: string, cond: boolean, detail: string): TestResult {
  return { id, suite: "PHASE7_SUPER_ADMIN", title, status: cond ? "PASSED" : "FAILED", detail };
}

export function runPhase7SuperAdminTests(): TestResult[] {
  const results: TestResult[] = [];

  // 1. Strict 4-bucket financial separation
  const sum = computeAdminFinancialSummary({
    orders: [
      {
        shopId: "s1",
        shopName: "AR Fish House",
        orderStatus: "Delivered",
        paymentStatus: "PAID",
        grandTotal: 1000,
        discountAmount: 100,
        platformFee: 20,
        couponFundingSource: "platform_funded",
        items: [{ productId: "p1", name: "Vanjaram", itemCategory: "fish", lineTotal: 1000 }],
      },
      {
        shopId: "s2",
        shopName: "Poovai Star",
        orderStatus: "Order Received",
        paymentStatus: "PENDING",
        grandTotal: 600,
        discountAmount: 50,
        platformFee: 10,
        couponFundingSource: "partner_funded",
        items: [{ productId: "p2", name: "Broiler Chicken", itemCategory: "chicken", lineTotal: 600 }],
      },
      {
        shopId: "s1",
        shopName: "AR Fish House",
        orderStatus: "Cancelled",
        paymentStatus: "REFUNDED",
        grandTotal: 400,
      },
    ],
    subscriptionRevenueInr: 499,
    paidAdRevenueInr: 250,
    refundsInr: 400,
  });

  results.push(
    check(
      "P7-01",
      "Financial summary strictly separates marketplace sales, platform income & funding sources",
      sum.marketplaceSales.totalOrderValue === 1600 &&
        sum.marketplaceSales.completedOrderValue === 1000 &&
        sum.marketplaceSales.cancelledOrderValue === 400 &&
        sum.marketplaceSales.refundedOrderValue === 400 &&
        sum.platformRevenue.platformFees === 30 &&
        sum.platformRevenue.subscriptionIncome === 499 &&
        sum.platformRevenue.adIncome === 250 &&
        sum.platformRevenue.totalPlatformIncome === 779 &&
        sum.promotionalFunding.platformFundedDiscounts === 100 &&
        sum.promotionalFunding.partnerFundedDiscounts === 50 &&
        sum.topShops.length === 2 &&
        sum.categoryBreakdown.length === 2 &&
        /NEVER FissoFish profit/i.test(sum.definitionNote),
      `gmv=${sum.marketplaceSales.totalOrderValue}, platformRev=${sum.platformRevenue.totalPlatformIncome}`
    )
  );

  // 2. Multi-city slug helper
  results.push(
    check(
      "P7-02",
      "Location slugifier supports Coimbatore & multi-city expansion cleanly",
      slugifyLocationPart("RS Puram") === "rs-puram" &&
        slugifyLocationPart("Madurai!") === "madurai" &&
        slugifyLocationPart("  Chennai Central ") === "chennai-central",
      `slugs=${slugifyLocationPart("RS Puram")},${slugifyLocationPart("Madurai!")}`
    )
  );

  // 3. Static RBAC, audit logging & RLS checks
  const root = process.cwd();
  const locApi = fs.readFileSync(path.join(root, "src/app/api/admin/locations/route.ts"), "utf8");
  const ovApi = fs.readFileSync(path.join(root, "src/app/api/admin/overview/route.ts"), "utf8");
  const shell = fs.readFileSync(path.join(root, "src/components/admin/AdminShell.tsx"), "utf8");
  const sql = fs.readFileSync(
    path.join(root, "supabase/migrations/20270102_phase7_platform_locations.sql"),
    "utf8"
  );
  results.push(
    check(
      "P7-03",
      "Admin overview/locations enforce RBAC, audit logs, nav gating & RLS",
      locApi.includes('requireAdmin(request, "settings", "create")') &&
        locApi.includes('requireAdmin(request, "settings", "update")') &&
        locApi.includes('requireAdmin(request, "settings", "delete")') &&
        locApi.includes("writeAuditLog") &&
        ovApi.includes('requireAdmin(request, "overview", "view")') &&
        shell.includes("/admin/locations") &&
        sql.includes("ENABLE ROW LEVEL SECURITY"),
      "RBAC, audit logs, nav & RLS verified"
    )
  );

  return results;
}
