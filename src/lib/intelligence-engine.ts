/**
 * FissoFish Phase 12 Deterministic Business Intelligence, Forecasting,
 * Inventory Alerts, Bilingual Copy Assistant & Smart Recommendations.
 *
 * Cost design: 100% database/rule-driven (₹0/month external LLM fees,
 * zero customer PII sent to third-party AI APIs, works offline/under outages).
 * Clearly separates MEASURED facts from ESTIMATES and RECOMMENDATIONS.
 */

export interface IntelOrder {
  id: string;
  orderStatus: string;
  createdAt: string;
  grandTotal: number;
  items?: Array<{
    productId: string;
    name: string;
    itemCategory?: string;
    weightGrams?: number;
    lineTotal?: number;
  }>;
}

export interface IntelProduct {
  id: string;
  shopId: string;
  name: string;
  tamilName?: string;
  itemCategory?: string;
  pricePerKg: number;
  stockGrams: number;
  inStock: boolean;
  caughtToday?: boolean;
  rating?: number;
  ratingCount?: number;
  cutOptions?: string[];
  imageUrl?: string;
}

export interface BusinessAssistantResponse {
  question: string;
  measurementType: "measured";
  dataPeriod: string;
  answer: string;
  facts: string[];
  recommendations: string[];
}

export interface DemandForecastResult {
  status: "ready" | "insufficient_data";
  measurementType: "estimated";
  confidence: "none" | "low" | "medium";
  distinctDays: number;
  orderCount: number;
  avgDailyOrders: number;
  avgDailyGrossInr: number;
  weekendLiftPct: number | null;
  message: string;
}

export interface InventoryAlertsResult {
  outOfStock: Array<{ id: string; name: string; stockGrams: number }>;
  lowStock: Array<{ id: string; name: string; stockGrams: number }>;
  slowMovers: Array<{ id: string; name: string; pricePerKg: number }>;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function toIstDate(d: Date): Date {
  return new Date(d.getTime() + 5.5 * 3600_000);
}

export function computeSmartInventoryAlerts(
  products: IntelProduct[],
  orders: IntelOrder[],
  lowThresholdGrams = 2000
): InventoryAlertsResult {
  const soldProductIds = new Set<string>();
  for (const o of orders) {
    if (o.orderStatus === "Cancelled" || o.orderStatus === "Rejected") continue;
    for (const it of o.items || []) soldProductIds.add(it.productId);
  }
  const outOfStock = products
    .filter((p) => !p.inStock || Number(p.stockGrams ?? 0) <= 0)
    .map((p) => ({ id: p.id, name: p.name, stockGrams: Math.max(0, Number(p.stockGrams ?? 0)) }));
  const lowStock = products
    .filter(
      (p) =>
        p.inStock &&
        Number(p.stockGrams ?? 0) > 0 &&
        Number(p.stockGrams ?? 0) <= lowThresholdGrams
    )
    .map((p) => ({ id: p.id, name: p.name, stockGrams: Number(p.stockGrams ?? 0) }));
  const slowMovers = products
    .filter((p) => p.inStock && !soldProductIds.has(p.id))
    .slice(0, 8)
    .map((p) => ({ id: p.id, name: p.name, pricePerKg: p.pricePerKg }));
  return { outOfStock, lowStock, slowMovers };
}

export function computeDemandForecast(orders: IntelOrder[]): DemandForecastResult {
  const activeOrders = orders.filter(
    (o) => o.orderStatus !== "Cancelled" && o.orderStatus !== "Rejected"
  );
  const byDay = new Map<string, { orders: number; revenue: number; isWeekend: boolean }>();
  for (const o of activeOrders) {
    const dt = new Date(o.createdAt);
    if (!Number.isFinite(dt.getTime())) continue;
    const ist = toIstDate(dt);
    const key = ist.toISOString().slice(0, 10);
    const dow = ist.getUTCDay();
    const prev = byDay.get(key) || { orders: 0, revenue: 0, isWeekend: dow === 0 || dow === 6 };
    prev.orders += 1;
    prev.revenue += Math.max(0, Number(o.grandTotal || 0));
    byDay.set(key, prev);
  }

  const distinctDays = byDay.size;
  if (activeOrders.length < 5 || distinctDays < 3) {
    return {
      status: "insufficient_data",
      measurementType: "estimated",
      confidence: "none",
      distinctDays,
      orderCount: activeOrders.length,
      avgDailyOrders: 0,
      avgDailyGrossInr: 0,
      weekendLiftPct: null,
      message: "Not enough sales history to generate a reliable forecast (need at least 5 orders across 3 days).",
    };
  }

  let totalOrd = 0;
  let totalRev = 0;
  let wkDays = 0;
  let wkOrd = 0;
  let wdDays = 0;
  let wdOrd = 0;
  for (const d of byDay.values()) {
    totalOrd += d.orders;
    totalRev += d.revenue;
    if (d.isWeekend) {
      wkDays += 1;
      wkOrd += d.orders;
    } else {
      wdDays += 1;
      wdOrd += d.orders;
    }
  }
  const avgDailyOrders = Math.round((totalOrd / distinctDays) * 10) / 10;
  const avgDailyGrossInr = Math.round(totalRev / distinctDays);
  const weekendLiftPct =
    wkDays > 0 && wdDays > 0 && wdOrd > 0
      ? Math.round((((wkOrd / wkDays) - (wdOrd / wdDays)) / (wdOrd / wdDays)) * 100)
      : null;
  const confidence: "low" | "medium" = distinctDays >= 14 ? "medium" : "low";
  const msg =
    weekendLiftPct !== null && weekendLiftPct > 10
      ? `Based on ${activeOrders.length} orders across ${distinctDays} days, weekend demand averages ~${weekendLiftPct}% higher than weekdays (estimate, not guaranteed).`
      : `Based on ${activeOrders.length} orders across ${distinctDays} days, average volume is ~${avgDailyOrders} orders/day (₹${avgDailyGrossInr}/day gross, estimate only).`;

  return {
    status: "ready",
    measurementType: "estimated",
    confidence,
    distinctDays,
    orderCount: activeOrders.length,
    avgDailyOrders,
    avgDailyGrossInr,
    weekendLiftPct,
    message: msg,
  };
}

export function answerBusinessQuestion(
  question: string,
  products: IntelProduct[],
  orders: IntelOrder[],
  now = new Date()
): BusinessAssistantResponse {
  const q = question.trim().toLowerCase();
  const istNow = toIstDate(now);
  const monthPrefix = istNow.toISOString().slice(0, 7);
  const activeOrders = orders.filter(
    (o) => o.orderStatus !== "Cancelled" && o.orderStatus !== "Rejected"
  );
  const cancelledOrders = orders.filter(
    (o) => o.orderStatus === "Cancelled" || o.orderStatus === "Rejected"
  );
  const alerts = computeSmartInventoryAlerts(products, orders);

  const prodStats = new Map<string, { name: string; revenue: number; count: number; grams: number }>();
  const catStats = new Map<string, number>();
  const dowStats = new Array<number>(7).fill(0);
  let monthRevenue = 0;
  let monthOrders = 0;

  for (const o of activeOrders) {
    const dt = new Date(o.createdAt);
    if (Number.isFinite(dt.getTime())) {
      const ist = toIstDate(dt);
      dowStats[ist.getUTCDay()] += 1;
      if (ist.toISOString().slice(0, 7) === monthPrefix) {
        monthOrders += 1;
        monthRevenue += Math.max(0, Number(o.grandTotal || 0));
      }
    }
    for (const it of o.items || []) {
      const prev = prodStats.get(it.productId) || { name: it.name, revenue: 0, count: 0, grams: 0 };
      prev.revenue += Math.max(0, Number(it.lineTotal || 0));
      prev.count += 1;
      prev.grams += Math.max(0, Number(it.weightGrams || 0));
      prodStats.set(it.productId, prev);
      const cat = String(it.itemCategory || "fish").toLowerCase();
      catStats.set(cat, (catStats.get(cat) || 0) + Math.max(0, Number(it.lineTotal || 0)));
    }
  }

  const topProducts = Array.from(prodStats.values()).sort((a, b) => b.revenue - a.revenue);
  const topCats = Array.from(catStats.entries()).sort((a, b) => b[1] - a[1]);
  const busiestIdx = dowStats.indexOf(Math.max(...dowStats));
  const dataPeriod = `All recorded orders (${orders.length}) • Current month ${monthPrefix} (IST)`;

  if (/stock|restock|low|out/.test(q)) {
    return {
      question,
      measurementType: "measured",
      dataPeriod,
      answer: `${alerts.outOfStock.length} item(s) are sold out and ${alerts.lowStock.length} item(s) are low stock (≤ 2 kg).`,
      facts: [
        ...(alerts.outOfStock.slice(0, 4).map((p) => `Out of stock: ${p.name}`)),
        ...(alerts.lowStock.slice(0, 4).map((p) => `Low stock: ${p.name} (${(p.stockGrams / 1000).toFixed(1)} kg left)`)),
      ],
      recommendations:
        alerts.outOfStock.length + alerts.lowStock.length > 0
          ? ["Review and update stock quantities manually in the Items tab before peak hours."]
          : ["All active items currently look stocked above 2 kg."],
    };
  }

  if (/cancel|reject/.test(q)) {
    const cancelVal = Math.round(
      cancelledOrders.reduce((s, o) => s + Math.max(0, Number(o.grandTotal || 0)), 0)
    );
    return {
      question,
      measurementType: "measured",
      dataPeriod,
      answer: `${cancelledOrders.length} order(s) cancelled/rejected totaling ₹${cancelVal.toLocaleString("en-IN")}.`,
      facts: [`Total orders: ${orders.length}`, `Cancelled/rejected: ${cancelledOrders.length}`],
      recommendations:
        cancelledOrders.length > 0
          ? ["Keep sold-out items toggled OFF quickly to prevent avoidable cancellations."]
          : ["Zero cancellations recorded so far."],
    };
  }

  if (/slow|not sell|least|no order/.test(q)) {
    return {
      question,
      measurementType: "measured",
      dataPeriod,
      answer: `${alerts.slowMovers.length} active in-stock item(s) have no recorded orders yet.`,
      facts: alerts.slowMovers.slice(0, 5).map((p) => `${p.name} — ₹${p.pricePerKg}/kg`),
      recommendations: [
        "Consider adding a clear photo, Tamil name, or featuring these items in your Shop Collections.",
      ],
    };
  }

  if (/busy|day|weekend/.test(q)) {
    const maxCount = Math.max(...dowStats);
    return {
      question,
      measurementType: "measured",
      dataPeriod,
      answer:
        maxCount > 0
          ? `${WEEKDAYS[busiestIdx]} is your busiest day (${maxCount} order(s) recorded).`
          : "Not enough orders yet to identify a busiest shopping day.",
      facts: maxCount > 0 ? [`Orders on ${WEEKDAYS[busiestIdx]}: ${maxCount}`] : [],
      recommendations:
        maxCount > 0
          ? [`Prepare stock and delivery slots ahead of ${WEEKDAYS[busiestIdx]}.`]
          : ["Share your shop QR link on WhatsApp to gather initial orders."],
    };
  }

  if (/month|sale|revenue|earn/.test(q)) {
    return {
      question,
      measurementType: "measured",
      dataPeriod,
      answer: `This month (${monthPrefix}): ₹${Math.round(monthRevenue).toLocaleString("en-IN")} gross order value across ${monthOrders} non-cancelled order(s).`,
      facts: [
        "Gross order value excludes cancelled/rejected orders.",
        "This is NOT net profit — purchase costs, discounts & fees are separate.",
      ],
      recommendations: ["Export your CSV report on the Today tab for monthly bookkeeping."],
    };
  }

  if (/category|highest/.test(q)) {
    return {
      question,
      measurementType: "measured",
      dataPeriod,
      answer:
        topCats.length > 0
          ? `Highest-selling category: ${topCats[0][0].toUpperCase()} (₹${Math.round(topCats[0][1]).toLocaleString("en-IN")}).`
          : "No category sales recorded yet.",
      facts: topCats.slice(0, 4).map(([cat, rev]) => `${cat}: ₹${Math.round(rev).toLocaleString("en-IN")}`),
      recommendations: ["Highlight your strongest category in your Store Design hero banner."],
    };
  }

  // Default: top selling products summary
  return {
    question,
    measurementType: "measured",
    dataPeriod,
    answer:
      topProducts.length > 0
        ? `Top seller: ${topProducts[0].name} (₹${Math.round(topProducts[0].revenue).toLocaleString("en-IN")}, ${topProducts[0].count} order line(s)).`
        : "No completed product sales recorded yet.",
    facts: topProducts
      .slice(0, 5)
      .map((p) => `${p.name}: ₹${Math.round(p.revenue).toLocaleString("en-IN")} (${(p.grams / 1000).toFixed(1)} kg)`),
    recommendations:
      topProducts.length > 0
        ? ["Feature your top seller in your Shop Banner and check stock before weekends."]
        : ["Start by sharing your Shop QR Code & adding clear photos for every item."],
  };
}

export interface BilingualCopyDraft {
  requiresReviewNotice: string;
  headlineEn: string;
  headlineTa: string;
  descriptionEn: string;
  descriptionTa: string;
  whatsappText: string;
  seoTitle: string;
  seoMetaDescription: string;
}

/**
 * Generates truthful bilingual English + Tamil listing & promo drafts.
 * NEVER invents discounts, origins, certifications, or health claims.
 */
export function generateBilingualAdCopy(input: {
  shopName: string;
  productName: string;
  tamilName?: string;
  category?: string;
  pricePerKg?: number;
  cuts?: string[];
  occasion?: "daily" | "weekend" | "family" | "festival";
}): BilingualCopyDraft {
  const prod = input.productName.trim() || "Fresh Catch";
  const taName = (input.tamilName || prod).trim();
  const shop = input.shopName.trim() || "Our Local Shop";
  const cutsText =
    input.cuts && input.cuts.length > 0
      ? input.cuts.slice(0, 3).join(", ")
      : "your preferred cut";
  const priceSnippet =
    input.pricePerKg && input.pricePerKg > 0 ? ` • ₹${Math.round(input.pricePerKg)}/kg` : "";
  const occasionTag =
    input.occasion === "weekend"
      ? "Weekend Special"
      : input.occasion === "family"
      ? "Family Pack"
      : input.occasion === "festival"
      ? "Festive Selection"
      : "Fresh Order";

  return {
    requiresReviewNotice:
      "Draft generated from your real listing details — please review and approve before publishing. No discounts, origin claims, or certifications were invented.",
    headlineEn: `${occasionTag}: ${prod} at ${shop}`,
    headlineTa: `${taName} — ${shop} கடை சிறப்பு`,
    descriptionEn: `Order ${prod} from ${shop} on FissoFish${priceSnippet}. Choose your preferred weight and available cut options (${cutsText}).`,
    descriptionTa: `${shop} கடையில் ${taName} ஆர்டர் செய்யுங்கள்${priceSnippet}. தேவையான எடை மற்றும் வெட்டு வகைகளைத் தேர்வு செய்யலாம்.`,
    whatsappText: `Fresh from ${shop}: ${prod} (${taName})${priceSnippet}. Order online with your preferred cut (${cutsText}) on FissoFish.`,
    seoTitle: `${prod} (${taName}) — ${shop} | FissoFish`,
    seoMetaDescription: `Order ${prod} online from ${shop} on FissoFish. Select weight and available cut options (${cutsText}).`,
  };
}

/**
 * Zero-cost deterministic product recommendations using real availability,
 * genuine reviews (only when ratingCount > 0), and category diversity.
 */
export function rankSmartRecommendations(
  products: IntelProduct[],
  activeShopIds: Set<string>,
  opts?: { excludeIds?: Set<string>; preferredCategory?: string; limit?: number }
): IntelProduct[] {
  const limit = opts?.limit ?? 4;
  const exclude = opts?.excludeIds ?? new Set<string>();
  const eligible = products.filter(
    (p) => p.inStock && activeShopIds.has(p.shopId) && !exclude.has(p.id)
  );
  const scored = eligible
    .map((p) => {
      let score = 0;
      if (p.caughtToday) score += 20;
      if (opts?.preferredCategory && p.itemCategory === opts.preferredCategory) score += 15;
      if ((p.ratingCount || 0) > 0 && (p.rating || 0) > 0) {
        score += (p.rating || 0) * 3;
      }
      if (Number(p.stockGrams || 0) >= 2000) score += 5;
      return { p, score };
    })
    .sort((a, b) => b.score - a.score);

  // Encourage category diversity across picks
  const picked: IntelProduct[] = [];
  const usedCats = new Set<string>();
  for (const s of scored) {
    if (picked.length >= limit) break;
    const cat = s.p.itemCategory || "fish";
    if (!usedCats.has(cat)) {
      picked.push(s.p);
      usedCats.add(cat);
    }
  }
  for (const s of scored) {
    if (picked.length >= limit) break;
    if (!picked.some((x) => x.id === s.p.id)) picked.push(s.p);
  }
  return picked;
}
