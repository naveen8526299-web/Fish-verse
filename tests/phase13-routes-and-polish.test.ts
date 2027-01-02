import fs from "node:fs";
import path from "node:path";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

function check(id: string, title: string, cond: boolean, detail: string): TestResult {
  return { id, suite: "PHASE13_MULTIPAGE", title, status: cond ? "PASSED" : "FAILED", detail };
}

export function runPhase13Tests(): TestResult[] {
  const root = process.cwd();
  const requiredRoutes = [
    "src/app/search/page.tsx",
    "src/app/offers/page.tsx",
    "src/app/help/page.tsx",
    "src/app/delivery-policy/page.tsx",
    "src/app/category/[slug]/[sub]/page.tsx",
    "src/app/account/profile/page.tsx",
    "src/app/account/addresses/page.tsx",
    "src/app/account/orders/page.tsx",
    "src/app/account/rewards/page.tsx",
    "src/app/account/referrals/page.tsx",
    "src/app/account/notifications/page.tsx",
    "src/app/partner/inventory/page.tsx",
    "src/app/partner/ai-assistant/page.tsx",
    "src/app/partner/subscription/page.tsx",
    "src/app/admin/partners/page.tsx",
    "src/app/admin/campaigns/page.tsx",
    "src/app/admin/subscriptions/page.tsx",
    "src/app/admin/ai-insights/page.tsx",
  ];
  const missing = requiredRoutes.filter((r) => !fs.existsSync(path.join(root, r)));

  const shopPage = fs.readFileSync(path.join(root, "src/app/shop/[id]/page.tsx"), "utf8");
  const adminInsights = fs.readFileSync(path.join(root, "src/app/admin/ai-insights/page.tsx"), "utf8");

  return [
    check(
      "P13-01",
      "All 18 Phase 13 customer, subcategory, partner & admin routes exist",
      missing.length === 0,
      missing.length === 0 ? "18/18 routes present" : `missing: ${missing.join(", ")}`
    ),
    check(
      "P13-02",
      "Shop header deduped, public collections rendered & AI insights requires human review",
      shopPage.includes("hideHeader") &&
        shopPage.includes("shop_collections") &&
        adminInsights.includes('resource="analytics"') &&
        adminInsights.includes("NEVER ban"),
      "shop polish & admin insights guards verified"
    ),
  ];
}
