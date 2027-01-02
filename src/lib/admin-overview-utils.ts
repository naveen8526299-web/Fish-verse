/**
 * Pure financial separation & marketplace analytics helpers for Super Admin.
 * Strictly separates Marketplace Sales (shop money) from Platform Revenue (FissoFish money).
 * NEVER labels GMV as FissoFish profit!
 */

export interface AdminFinancialSummaryInput {
  orders: Array<{
    shopId: string;
    shopName?: string;
    orderStatus: string;
    paymentStatus?: string;
    grandTotal: number;
    discountAmount?: number;
    platformFee?: number;
    couponFundingSource?: string;
    items?: Array<{
      productId: string;
      name: string;
      itemCategory?: string;
      lineTotal?: number;
      weightGrams?: number;
    }>;
  }>;
  subscriptionRevenueInr: number;
  paidAdRevenueInr: number;
  refundsInr: number;
}

export interface AdminFinancialSummary {
  definitionNote: string;
  marketplaceSales: {
    totalOrderValue: number;
    completedOrderValue: number;
    cancelledOrderValue: number;
    refundedOrderValue: number;
  };
  platformRevenue: {
    platformFees: number;
    subscriptionIncome: number;
    adIncome: number;
    totalPlatformIncome: number;
  };
  promotionalFunding: {
    platformFundedDiscounts: number;
    partnerFundedDiscounts: number;
  };
  categoryBreakdown: Array<{ category: string; revenue: number; orders: number }>;
  topShops: Array<{ shopId: string; shopName: string; revenue: number; orders: number }>;
  topProducts: Array<{ productId: string; name: string; revenue: number; orders: number }>;
  paymentStatusDistribution: Record<string, number>;
}

export function computeAdminFinancialSummary(input: AdminFinancialSummaryInput): AdminFinancialSummary {
  let totalOrderValue = 0;
  let completedOrderValue = 0;
  let cancelledOrderValue = 0;
  let platformFees = 0;
  let platformFundedDiscounts = 0;
  let partnerFundedDiscounts = 0;

  const catMap = new Map<string, { revenue: number; orders: number }>();
  const shopMap = new Map<string, { shopName: string; revenue: number; orders: number }>();
  const prodMap = new Map<string, { name: string; revenue: number; orders: number }>();
  const payDist: Record<string, number> = {};

  for (const o of input.orders) {
    const st = String(o.orderStatus || "").toLowerCase();
    const isCancelled = st === "cancelled" || st === "rejected";
    const isCompleted = st === "delivered" || st === "picked up";
    const amt = Math.max(0, Number(o.grandTotal || 0));
    const disc = Math.max(0, Number(o.discountAmount || 0));
    const pFee = Math.max(0, Number(o.platformFee || 0));
    const payKey = String(o.paymentStatus || "unknown").toLowerCase();
    payDist[payKey] = (payDist[payKey] || 0) + 1;

    if (isCancelled) {
      cancelledOrderValue += amt;
      continue;
    }

    totalOrderValue += amt;
    if (isCompleted) completedOrderValue += amt;
    platformFees += pFee;

    if (disc > 0) {
      if (o.couponFundingSource === "platform_funded") platformFundedDiscounts += disc;
      else partnerFundedDiscounts += disc;
    }

    const sPrev = shopMap.get(o.shopId) || { shopName: o.shopName || o.shopId, revenue: 0, orders: 0 };
    sPrev.revenue += amt;
    sPrev.orders += 1;
    shopMap.set(o.shopId, sPrev);

    const seenCats = new Set<string>();
    for (const item of o.items || []) {
      const cat = String(item.itemCategory || "fish").toLowerCase();
      const rev = Math.max(0, Number(item.lineTotal || 0));
      const cPrev = catMap.get(cat) || { revenue: 0, orders: 0 };
      cPrev.revenue += rev;
      if (!seenCats.has(cat)) {
        cPrev.orders += 1;
        seenCats.add(cat);
      }
      catMap.set(cat, cPrev);

      const pKey = item.productId || item.name;
      const pPrev = prodMap.get(pKey) || { name: item.name, revenue: 0, orders: 0 };
      pPrev.revenue += rev;
      pPrev.orders += 1;
      prodMap.set(pKey, pPrev);
    }
  }

  const subIncome = Math.max(0, Math.round(Number(input.subscriptionRevenueInr || 0)));
  const adIncome = Math.max(0, Math.round(Number(input.paidAdRevenueInr || 0)));
  const pFeesRounded = Math.round(platformFees);

  return {
    definitionNote:
      "Marketplace Sales (GMV) belong to partner shops and are NEVER FissoFish profit. Platform Revenue counts only verified platform fees, approved subscription payments, and paid ad fees.",
    marketplaceSales: {
      totalOrderValue: Math.round(totalOrderValue),
      completedOrderValue: Math.round(completedOrderValue),
      cancelledOrderValue: Math.round(cancelledOrderValue),
      refundedOrderValue: Math.max(0, Math.round(Number(input.refundsInr || 0))),
    },
    platformRevenue: {
      platformFees: pFeesRounded,
      subscriptionIncome: subIncome,
      adIncome,
      totalPlatformIncome: pFeesRounded + subIncome + adIncome,
    },
    promotionalFunding: {
      platformFundedDiscounts: Math.round(platformFundedDiscounts),
      partnerFundedDiscounts: Math.round(partnerFundedDiscounts),
    },
    categoryBreakdown: Array.from(catMap.entries())
      .map(([category, v]) => ({ category, revenue: Math.round(v.revenue), orders: v.orders }))
      .sort((a, b) => b.revenue - a.revenue),
    topShops: Array.from(shopMap.entries())
      .map(([shopId, v]) => ({ shopId, shopName: v.shopName, revenue: Math.round(v.revenue), orders: v.orders }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6),
    topProducts: Array.from(prodMap.entries())
      .map(([productId, v]) => ({ productId, name: v.name, revenue: Math.round(v.revenue), orders: v.orders }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6),
    paymentStatusDistribution: payDist,
  };
}

export function slugifyLocationPart(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}
