export type OnboardingStepStatus = {
  id: string;
  label: string;
  description: string;
  done: boolean;
  actionTab: "today" | "items" | "orders" | "bills" | "shop";
  actionSub?: string;
};

export interface OnboardingChecklistResult {
  steps: OnboardingStepStatus[];
  completedCount: number;
  totalCount: number;
  progressPct: number;
  allCoreComplete: boolean;
}

export function buildPartnerOnboardingChecklist(input: {
  hasProfile: boolean;
  hasLogoOrCover: boolean;
  hasCategories: boolean;
  productCount: number;
  hasPricedProducts: boolean;
  hasFulfillmentConfigured: boolean;
  hasThemeCustomised: boolean;
  hasPublishedTheme: boolean;
  isShopActive: boolean;
}): OnboardingChecklistResult {
  const steps: OnboardingStepStatus[] = [
    {
      id: "profile",
      label: "Complete shop profile",
      description: "Add shop name, phone, area & address so customers trust your stall.",
      done: input.hasProfile,
      actionTab: "shop",
      actionSub: "location",
    },
    {
      id: "logo",
      label: "Upload shop logo or cover",
      description: "Add a clear photo of your shopfront or fresh counter.",
      done: input.hasLogoOrCover,
      actionTab: "shop",
      actionSub: "seo",
    },
    {
      id: "categories",
      label: "Select selling categories",
      description: "Pick Fish, Chicken, Mutton, Eggs, or other approved categories.",
      done: input.hasCategories,
      actionTab: "shop",
      actionSub: "seo",
    },
    {
      id: "products",
      label: "Add products",
      description: "Add at least one item customers can order today.",
      done: input.productCount > 0,
      actionTab: "items",
    },
    {
      id: "pricing",
      label: "Configure product pricing",
      description: "Set 1 kg, 500 g, 250 g or custom pack prices accurately.",
      done: input.hasPricedProducts,
      actionTab: "today",
    },
    {
      id: "fulfillment",
      label: "Set delivery & pickup hours",
      description: "Confirm open/close timings and delivery or self-pickup slots.",
      done: input.hasFulfillmentConfigured,
      actionTab: "shop",
      actionSub: "hours",
    },
    {
      id: "theme",
      label: "Customise shop website",
      description: "Pick a storefront preset, headline & featured items.",
      done: input.hasThemeCustomised,
      actionTab: "shop",
      actionSub: "seo",
    },
    {
      id: "preview",
      label: "Preview storefront",
      description: "Review how your shop looks on mobile & desktop before sharing.",
      done: input.hasThemeCustomised || input.hasPublishedTheme,
      actionTab: "shop",
      actionSub: "seo",
    },
    {
      id: "publish",
      label: "Publish shop online",
      description: "Shop approved & live with QR code ready for customers.",
      done: input.isShopActive && input.productCount > 0,
      actionTab: "shop",
      actionSub: "ads",
    },
  ];
  const completedCount = steps.filter((s) => s.done).length;
  const totalCount = steps.length;
  return {
    steps,
    completedCount,
    totalCount,
    progressPct: Math.round((completedCount / totalCount) * 100),
    allCoreComplete: completedCount >= 7 && input.isShopActive,
  };
}

export interface OrderShapeForMetrics {
  id: string;
  orderStatus: string;
  createdAt: string;
  grandTotal: number;
  discountAmount?: number;
  deliveryFee?: number;
  customerName?: string;
  customerPhone?: string;
  items?: Array<{
    productId: string;
    name: string;
    itemCategory?: string;
    weightGrams?: number;
    lineTotal?: number;
  }>;
}

export interface PartnerFinancialBreakdown {
  definitionNote: string;
  todayOrders: number;
  todayRevenue: number;
  monthlyRevenue: number;
  totalOrders: number;
  totalGrossSales: number;
  totalDiscounts: number;
  totalDeliveryFees: number;
  cancelledValue: number;
  netOrderValue: number;
  avgOrderValue: number;
  completionRatePct: number;
  cancellationRatePct: number;
  statusCounts: {
    new: number;
    processing: number;
    ready: number;
    outForDelivery: number;
    delivered: number;
    cancelled: number;
  };
  dailySeries: Array<{ date: string; label: string; orders: number; revenue: number }>;
  categorySales: Array<{ category: string; revenue: number; orders: number; kgSold: number }>;
  topProducts: Array<{ productId: string; name: string; revenue: number; kgSold: number; count: number }>;
}

function toIstDateStr(d: Date): string {
  // Format YYYY-MM-DD in Asia/Kolkata (+05:30)
  const ist = new Date(d.getTime() + 5.5 * 3600_000);
  return ist.toISOString().slice(0, 10);
}

export function computePartnerFinancialBreakdown(
  orders: OrderShapeForMetrics[],
  now = new Date()
): PartnerFinancialBreakdown {
  const todayIst = toIstDateStr(now);
  const monthPrefix = todayIst.slice(0, 7);

  let todayOrders = 0;
  let todayRevenue = 0;
  let monthlyRevenue = 0;
  let totalGrossSales = 0;
  let totalDiscounts = 0;
  let totalDeliveryFees = 0;
  let cancelledValue = 0;

  const statusCounts = {
    new: 0,
    processing: 0,
    ready: 0,
    outForDelivery: 0,
    delivered: 0,
    cancelled: 0,
  };

  // Pre-seed 7-day IST series (no missing days)
  const dailyMap = new Map<string, { date: string; label: string; orders: number; revenue: number }>();
  for (let i = 6; i >= 0; i -= 1) {
    const day = new Date(now.getTime() - i * 86_400_000);
    const key = toIstDateStr(day);
    const label = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(day);
    dailyMap.set(key, { date: key, label, orders: 0, revenue: 0 });
  }

  const catMap = new Map<string, { revenue: number; orders: number; grams: number }>();
  const prodMap = new Map<string, { productId: string; name: string; revenue: number; grams: number; count: number }>();

  for (const o of orders) {
    const st = String(o.orderStatus || "");
    const amount = Math.max(0, Number(o.grandTotal || 0));
    const disc = Math.max(0, Number(o.discountAmount || 0));
    const fee = Math.max(0, Number(o.deliveryFee || 0));
    const isCancelled = st === "Cancelled" || st === "Rejected";
    const isDone = st === "Delivered" || st === "Picked Up";

    if (st === "Order Received") statusCounts.new += 1;
    else if (st === "Confirmed" || st === "Cleaning & Cutting" || st === "Preparing") statusCounts.processing += 1;
    else if (st === "Ready for Pickup" || st === "Packed") statusCounts.ready += 1;
    else if (st === "Out for Delivery") statusCounts.outForDelivery += 1;
    else if (isDone) statusCounts.delivered += 1;
    else if (isCancelled) statusCounts.cancelled += 1;
    else statusCounts.processing += 1;

    const orderDate = new Date(o.createdAt);
    const dayKey = Number.isFinite(orderDate.getTime()) ? toIstDateStr(orderDate) : "";

    if (isCancelled) {
      cancelledValue += amount;
      continue;
    }

    totalGrossSales += amount;
    totalDiscounts += disc;
    totalDeliveryFees += fee;

    if (dayKey === todayIst) {
      todayOrders += 1;
      todayRevenue += amount;
    }
    if (dayKey.startsWith(monthPrefix)) {
      monthlyRevenue += amount;
    }
    const dayBucket = dailyMap.get(dayKey);
    if (dayBucket) {
      dayBucket.orders += 1;
      dayBucket.revenue += amount;
    }

    const seenCats = new Set<string>();
    for (const item of o.items || []) {
      const cat = String(item.itemCategory || "fish").toLowerCase();
      const rev = Math.max(0, Number(item.lineTotal || 0));
      const grams = Math.max(0, Number(item.weightGrams || 0));
      const prevCat = catMap.get(cat) || { revenue: 0, orders: 0, grams: 0 };
      prevCat.revenue += rev;
      prevCat.grams += grams;
      if (!seenCats.has(cat)) {
        prevCat.orders += 1;
        seenCats.add(cat);
      }
      catMap.set(cat, prevCat);

      const pKey = item.productId || item.name;
      const prevP = prodMap.get(pKey) || { productId: pKey, name: item.name, revenue: 0, grams: 0, count: 0 };
      prevP.revenue += rev;
      prevP.grams += grams;
      prevP.count += 1;
      prodMap.set(pKey, prevP);
    }
  }

  const nonCancelledCount = orders.length - statusCounts.cancelled;
  const avgOrderValue = nonCancelledCount > 0 ? Math.round(totalGrossSales / nonCancelledCount) : 0;
  const completionRatePct = orders.length > 0 ? Math.round((statusCounts.delivered / orders.length) * 100) : 0;
  const cancellationRatePct = orders.length > 0 ? Math.round((statusCounts.cancelled / orders.length) * 100) : 0;

  return {
    definitionNote:
      "Gross order value (IST) excludes cancelled/rejected orders. This is NOT partner profit — discounts, refunds, fish/meat cost & platform fees are tracked separately.",
    todayOrders,
    todayRevenue: Math.round(todayRevenue),
    monthlyRevenue: Math.round(monthlyRevenue),
    totalOrders: orders.length,
    totalGrossSales: Math.round(totalGrossSales),
    totalDiscounts: Math.round(totalDiscounts),
    totalDeliveryFees: Math.round(totalDeliveryFees),
    cancelledValue: Math.round(cancelledValue),
    netOrderValue: Math.max(0, Math.round(totalGrossSales - totalDiscounts)),
    avgOrderValue,
    completionRatePct,
    cancellationRatePct,
    statusCounts,
    dailySeries: Array.from(dailyMap.values()).map((d) => ({ ...d, revenue: Math.round(d.revenue) })),
    categorySales: Array.from(catMap.entries())
      .map(([category, v]) => ({
        category,
        revenue: Math.round(v.revenue),
        orders: v.orders,
        kgSold: Math.round((v.grams / 1000) * 10) / 10,
      }))
      .sort((a, b) => b.revenue - a.revenue),
    topProducts: Array.from(prodMap.values())
      .sort((a, b) => b.revenue - a.revenue || b.grams - a.grams)
      .slice(0, 5)
      .map((p) => ({
        productId: p.productId,
        name: p.name,
        revenue: Math.round(p.revenue),
        kgSold: Math.round((p.grams / 1000) * 10) / 10,
        count: p.count,
      })),
  };
}

export function slugifyCollectionTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/**
 * Formula-injection-safe CSV cell serializer (neutralizes =, +, -, @ prefixes).
 */
export function escapeCsvCell(value: unknown): string {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}
