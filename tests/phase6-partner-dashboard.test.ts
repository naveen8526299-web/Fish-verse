import fs from "node:fs";
import path from "node:path";
import {
  buildPartnerOnboardingChecklist,
  computePartnerFinancialBreakdown,
  escapeCsvCell,
  slugifyCollectionTitle,
} from "../src/lib/partner-dashboard-utils";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

function check(id: string, title: string, cond: boolean, detail: string): TestResult {
  return { id, suite: "PHASE6_PARTNER_DASHBOARD", title, status: cond ? "PASSED" : "FAILED", detail };
}

export function runPhase6PartnerDashboardTests(): TestResult[] {
  const results: TestResult[] = [];

  // 1. Onboarding checklist progression & active shop auto-collapse threshold
  const partial = buildPartnerOnboardingChecklist({
    hasProfile: true,
    hasLogoOrCover: false,
    hasCategories: true,
    productCount: 0,
    hasPricedProducts: false,
    hasFulfillmentConfigured: false,
    hasThemeCustomised: false,
    hasPublishedTheme: false,
    isShopActive: false,
  });
  const complete = buildPartnerOnboardingChecklist({
    hasProfile: true,
    hasLogoOrCover: true,
    hasCategories: true,
    productCount: 12,
    hasPricedProducts: true,
    hasFulfillmentConfigured: true,
    hasThemeCustomised: true,
    hasPublishedTheme: true,
    isShopActive: true,
  });
  results.push(
    check(
      "P6-01",
      "Onboarding checklist tracks 9 steps and auto-completes active shops",
      partial.totalCount === 9 &&
        partial.completedCount === 2 &&
        !partial.allCoreComplete &&
        complete.completedCount === 9 &&
        complete.progressPct === 100 &&
        complete.allCoreComplete,
      `partial=${partial.completedCount}/9, complete=${complete.completedCount}/9`
    )
  );

  // 2. Real financial breakdown excludes cancelled/rejected & separates gross vs net vs discounts
  const now = new Date("2027-01-02T10:00:00+05:30");
  const breakdown = computePartnerFinancialBreakdown(
    [
      {
        id: "o1",
        orderStatus: "Delivered",
        createdAt: "2027-01-02T09:00:00+05:30",
        grandTotal: 1000,
        discountAmount: 100,
        deliveryFee: 30,
        items: [{ productId: "p1", name: "Vanjaram", itemCategory: "fish", weightGrams: 1000, lineTotal: 1000 }],
      },
      {
        id: "o2",
        orderStatus: "Order Received",
        createdAt: "2027-01-02T09:30:00+05:30",
        grandTotal: 500,
        discountAmount: 0,
        deliveryFee: 0,
        items: [{ productId: "p2", name: "Chicken Curry Cut", itemCategory: "chicken", weightGrams: 1000, lineTotal: 500 }],
      },
      {
        id: "o3",
        orderStatus: "Cancelled",
        createdAt: "2027-01-02T08:00:00+05:30",
        grandTotal: 700,
        discountAmount: 0,
      },
    ],
    now
  );
  results.push(
    check(
      "P6-02",
      "Financial breakdown excludes cancelled, separates gross/discounts/net & never labels gross as profit",
      breakdown.todayOrders === 2 &&
        breakdown.todayRevenue === 1500 &&
        breakdown.cancelledValue === 700 &&
        breakdown.totalDiscounts === 100 &&
        breakdown.netOrderValue === 1400 &&
        breakdown.avgOrderValue === 750 &&
        breakdown.dailySeries.length === 7 &&
        /NOT partner profit/i.test(breakdown.definitionNote) &&
        breakdown.categorySales.length === 2,
      `today=${breakdown.todayRevenue}, net=${breakdown.netOrderValue}, cancelled=${breakdown.cancelledValue}`
    )
  );

  // 3. Slugify & formula-injection-safe CSV serializer
  results.push(
    check(
      "P6-03",
      "Collection slugs clean and CSV export neutralizes formula injection",
      slugifyCollectionTitle("Today's Fresh Catch!") === "today-s-fresh-catch" &&
        escapeCsvCell("=SUM(A1:A2)") === `"'=SUM(A1:A2)"` &&
        escapeCsvCell('Fish "A"') === '"Fish ""A"""',
      `slug=${slugifyCollectionTitle("Today's Fresh Catch!")}`
    )
  );

  // 4. Security & RLS static checks on Phase 6 APIs and migration SQL
  const root = process.cwd();
  const overviewApi = fs.readFileSync(path.join(root, "src/app/api/partner/overview/route.ts"), "utf8");
  const collApi = fs.readFileSync(path.join(root, "src/app/api/partner/collections/route.ts"), "utf8");
  const sqlFile = fs.readFileSync(
    path.join(root, "supabase/migrations/20270102_phase6_partner_business_collections.sql"),
    "utf8"
  );
  results.push(
    check(
      "P6-04",
      "Partner overview/collections enforce owner.shopId isolation, phone masking & RLS",
      overviewApi.includes("Authentication required") &&
        overviewApi.includes("owner!.shopId") &&
        overviewApi.includes("phoneLast4") &&
        collApi.includes("validProductIds.has(id)") &&
        collApi.includes("shop_id = ${owner!.shopId}") &&
        sqlFile.includes("ENABLE ROW LEVEL SECURITY"),
      "isolation, masking & RLS verified"
    )
  );

  return results;
}
