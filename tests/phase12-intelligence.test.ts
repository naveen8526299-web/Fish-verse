import fs from "node:fs";
import path from "node:path";
import {
  answerBusinessQuestion,
  computeDemandForecast,
  computeSmartInventoryAlerts,
  generateBilingualAdCopy,
  rankSmartRecommendations,
} from "../src/lib/intelligence-engine";

interface TestResult {
  id: string;
  suite: string;
  title: string;
  status: "PASSED" | "FAILED";
  detail: string;
}

function check(id: string, title: string, cond: boolean, detail: string): TestResult {
  return { id, suite: "PHASE12_INTELLIGENCE", title, status: cond ? "PASSED" : "FAILED", detail };
}

export function runPhase12IntelligenceTests(): TestResult[] {
  const products = [
    { id: "p1", shopId: "s1", name: "Vanjaram", itemCategory: "fish", pricePerKg: 700, stockGrams: 5000, inStock: true, caughtToday: true, rating: 4.5, ratingCount: 3 },
    { id: "p2", shopId: "s1", name: "Broiler Chicken", itemCategory: "chicken", pricePerKg: 260, stockGrams: 1200, inStock: true, caughtToday: false, rating: 0, ratingCount: 0 },
    { id: "p3", shopId: "s1", name: "Goat Mutton", itemCategory: "mutton", pricePerKg: 820, stockGrams: 0, inStock: false, caughtToday: false, rating: 0, ratingCount: 0 },
    { id: "p4", shopId: "s2", name: "Country Eggs", itemCategory: "eggs_marinades", pricePerKg: 120, stockGrams: 4000, inStock: true, caughtToday: true, rating: 0, ratingCount: 0 },
  ];
  const orders = [
    { id: "o1", orderStatus: "Delivered", createdAt: "2027-01-01T08:00:00+05:30", grandTotal: 700, items: [{ productId: "p1", name: "Vanjaram", itemCategory: "fish", weightGrams: 1000, lineTotal: 700 }] },
    { id: "o2", orderStatus: "Cancelled", createdAt: "2027-01-01T09:00:00+05:30", grandTotal: 500 },
  ];

  // 1. Business Assistant answers from real shop data & labels NOT net profit
  const stockAns = answerBusinessQuestion("Which products need restocking?", products, orders);
  const monthAns = answerBusinessQuestion("How much did I sell this month?", products, orders, new Date("2027-01-02T10:00:00+05:30"));
  const cancelAns = answerBusinessQuestion("How many orders were cancelled?", products, orders);
  const r1 = check(
    "P12-01",
    "Business assistant answers stock, month sales & cancellations from real data",
    stockAns.measurementType === "measured" &&
      stockAns.answer.includes("1 item(s) are sold out") &&
      stockAns.answer.includes("1 item(s) are low stock") &&
      monthAns.answer.includes("700") &&
      monthAns.facts.some((f) => /NOT net profit/i.test(f)) &&
      cancelAns.answer.includes("1 order(s) cancelled"),
    `stock=${stockAns.answer}`
  );

  // 2. Honest demand forecast refuses small sample
  const fSmall = computeDemandForecast(orders);
  const fEnough = computeDemandForecast([
    { id: "1", orderStatus: "Delivered", createdAt: "2027-01-01T10:00:00Z", grandTotal: 500 },
    { id: "2", orderStatus: "Delivered", createdAt: "2027-01-01T12:00:00Z", grandTotal: 400 },
    { id: "3", orderStatus: "Delivered", createdAt: "2027-01-02T10:00:00Z", grandTotal: 600 },
    { id: "4", orderStatus: "Delivered", createdAt: "2027-01-02T14:00:00Z", grandTotal: 300 },
    { id: "5", orderStatus: "Delivered", createdAt: "2027-01-03T10:00:00Z", grandTotal: 800 },
  ]);
  const r2 = check(
    "P12-02",
    "Demand forecast flags insufficient data and marks ready estimates honestly",
    fSmall.status === "insufficient_data" &&
      /Not enough sales history/i.test(fSmall.message) &&
      fEnough.status === "ready" &&
      fEnough.measurementType === "estimated" &&
      fEnough.confidence === "low",
    `small=${fSmall.status}, enough=${fEnough.status}/${fEnough.confidence}`
  );

  // 3. Smart inventory alerts & bilingual copy assistant (zero fake % / review warning)
  const alerts = computeSmartInventoryAlerts(products, orders);
  const copy = generateBilingualAdCopy({
    shopName: "AR Fish House",
    productName: "Vanjaram",
    tamilName: "வஞ்சிரம்",
    pricePerKg: 700,
    cuts: ["Fry Slices"],
    occasion: "weekend",
  });
  const r3 = check(
    "P12-03",
    "Inventory alerts & bilingual copy drafts stay truthful with review notice",
    alerts.outOfStock.length === 1 &&
      alerts.lowStock.length === 1 &&
      alerts.slowMovers.length === 2 &&
      copy.headlineTa.includes("வஞ்சிரம்") &&
      !/\d+%\s*off/i.test(copy.headlineEn + copy.descriptionEn) &&
      /review and approve/i.test(copy.requiresReviewNotice),
    `oos=${alerts.outOfStock.length}, low=${alerts.lowStock.length}, slow=${alerts.slowMovers.length}`
  );

  // 4. Smart recommendations filter out sold-out & closed shops + enforce diversity
  const recs = rankSmartRecommendations(products, new Set(["s1", "s2"]), { limit: 3 });
  const assistantApi = fs.readFileSync(path.join(process.cwd(), "src/app/api/partner/assistant/route.ts"), "utf8");
  const r4 = check(
    "P12-04",
    "Recommendations exclude out-of-stock/inactive shops & assistant API enforces auth/isolation",
    recs.length === 3 &&
      !recs.some((p) => p.id === "p3") &&
      new Set(recs.map((p) => p.itemCategory)).size === 3 &&
      assistantApi.includes("Authentication required") &&
      assistantApi.includes("owner!.shopId") &&
      assistantApi.includes("checkSharedRateLimit"),
    `recs=${recs.map((r) => r.id).join(",")}`
  );

  return [r1, r2, r3, r4];
}
