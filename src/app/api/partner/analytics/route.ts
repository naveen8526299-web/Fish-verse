import { NextResponse } from "next/server";
import { ensureCommerceV3Schema } from "@/lib/commerce-v3-db";
import { getAdminSql } from "@/lib/admin-db";
import { getAdminSession } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";

export async function GET(request: Request) {
  try {
    await ensureCommerceV3Schema();
    const [state, adminSess] = await Promise.all([
      readMarketplace(),
      getAdminSession().catch(() => null),
    ]);
    const owner = await getAuthenticatedOwner(state);
    const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");
    if (!owner && !isAdmin) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const url = new URL(request.url);
    const shopId = isAdmin && url.searchParams.get("shopId")
      ? url.searchParams.get("shopId")!
      : owner!.shopId;
    const range = url.searchParams.get("range") || "7d";
    const fromParam = url.searchParams.get("from");
    const toParam = url.searchParams.get("to");

    const now = new Date();
    let startMs = now.getTime() - 7 * 86_400_000;
    let endMs = now.getTime();
    if (range === "today") {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      startMs = start.getTime();
    } else if (range === "month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      startMs = start.getTime();
    } else if (range === "30d") {
      startMs = now.getTime() - 30 * 86_400_000;
    } else if (range === "custom" && fromParam) {
      startMs = new Date(`${fromParam}T00:00:00+05:30`).getTime();
      if (toParam) endMs = new Date(`${toParam}T23:59:59+05:30`).getTime();
    }

    const sql = getAdminSql();
    const costRows = await sql`
      SELECT product_id, cost_price_per_kg, stock_status, available_stock_grams, low_stock_threshold_grams
      FROM product_commerce_settings
      WHERE shop_id = ${shopId}
    `;
    const costMap = new Map<string, number>();
    const metaMap = new Map<string, { stockStatus: string; grams: number | null; threshold: number }>();
    for (const r of costRows) {
      if (r.cost_price_per_kg !== null && r.cost_price_per_kg !== undefined) {
        costMap.set(String(r.product_id), Number(r.cost_price_per_kg));
      }
      metaMap.set(String(r.product_id), {
        stockStatus: String(r.stock_status || "available"),
        grams: r.available_stock_grams !== null ? Number(r.available_stock_grams) : null,
        threshold: Number(r.low_stock_threshold_grams || 2000),
      });
    }

    const shopOrders = state.orders.filter((o) => {
      if (o.shopId !== shopId) return false;
      const t = new Date(o.createdAt).getTime();
      return t >= startMs && t <= endMs;
    });

    const isCompleted = (s: string) => s === "Delivered" || s === "Picked Up";
    const completedOrders = shopOrders.filter((o) => isCompleted(o.orderStatus));
    const pendingOrders = shopOrders.filter((o) => !isCompleted(o.orderStatus));

    const completedRevenue = completedOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    const pendingRevenue = pendingOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    const avgOrderValue =
      completedOrders.length > 0 ? Math.round(completedRevenue / completedOrders.length) : 0;

    let totalWeightGrams = 0;
    let grossProfitRevenueCovered = 0;
    let grossProfitCostCovered = 0;
    let hasCostData = false;

    const fishAgg = new Map<string, { name: string; revenue: number; grams: number; count: number }>();
    const dailyAgg = new Map<string, { day: string; revenue: number; orders: number }>();
    const custAgg = new Map<string, { name: string; phone: string; orders: number; spent: number; lastDate: string }>();

    let deliveryCount = 0;
    let pickupCount = 0;

    for (const o of shopOrders) {
      if (o.fulfillmentType === "pickup" || o.orderType === "Walk-In") pickupCount += 1;
      else deliveryCount += 1;

      const dayKey = o.createdAt.slice(0, 10);
      const dPrev = dailyAgg.get(dayKey) || { day: dayKey, revenue: 0, orders: 0 };
      dPrev.orders += 1;
      if (isCompleted(o.orderStatus)) dPrev.revenue += Number(o.grandTotal || 0);
      dailyAgg.set(dayKey, dPrev);

      const cKey = o.customerPhone || o.customerName;
      const cPrev = custAgg.get(cKey) || {
        name: o.customerName,
        phone: o.customerPhone,
        orders: 0,
        spent: 0,
        lastDate: o.createdAt,
      };
      cPrev.orders += 1;
      if (isCompleted(o.orderStatus)) cPrev.spent += Number(o.grandTotal || 0);
      if (o.createdAt > cPrev.lastDate) cPrev.lastDate = o.createdAt;
      custAgg.set(cKey, cPrev);

      for (const item of o.items || []) {
        const g = Number(item.weightGrams || 0);
        const rev = Number(item.lineTotal || 0);
        if (isCompleted(o.orderStatus)) {
          totalWeightGrams += g;
          const unitCost = costMap.get(item.productId);
          if (unitCost !== undefined) {
            hasCostData = true;
            grossProfitRevenueCovered += rev;
            grossProfitCostCovered += (g / 1000) * unitCost;
          }
        }
        const fPrev = fishAgg.get(item.productId) || { name: item.name, revenue: 0, grams: 0, count: 0 };
        fPrev.count += 1;
        fPrev.grams += g;
        if (isCompleted(o.orderStatus)) fPrev.revenue += rev;
        fishAgg.set(item.productId, fPrev);
      }
    }

    const totalCustomers = custAgg.size;
    const repeatCustomers = Array.from(custAgg.values()).filter((c) => c.orders >= 2).length;
    const repeatRatePct = totalCustomers > 0 ? Math.round((repeatCustomers / totalCustomers) * 100) : 0;

    const topFish = Array.from(fishAgg.values())
      .sort((a, b) => b.revenue - a.revenue || b.grams - a.grams)
      .slice(0, 5)
      .map((f) => ({
        name: f.name,
        revenue: Math.round(f.revenue),
        kgSold: Math.round((f.grams / 1000) * 10) / 10,
        orders: f.count,
      }));

    const shopProducts = state.products.filter((p) => p.shopId === shopId);
    const lowStockItems = shopProducts
      .filter((p) => {
        const m = metaMap.get(p.id);
        return !p.inStock || m?.stockStatus === "limited" || m?.stockStatus === "sold_out";
      })
      .slice(0, 8)
      .map((p) => ({ id: p.id, name: p.name, status: !p.inStock ? "sold_out" : metaMap.get(p.id)?.stockStatus || "limited" }));

    const slowMovers = shopProducts
      .filter((p) => !fishAgg.has(p.id) && p.inStock)
      .slice(0, 6)
      .map((p) => ({ id: p.id, name: p.name, pricePerKg: p.pricePerKg }));

    const topCustomers = Array.from(custAgg.values())
      .sort((a, b) => b.spent - a.spent || b.orders - a.orders)
      .slice(0, 10);

    return NextResponse.json({
      range,
      kpis: {
        completedRevenue: Math.round(completedRevenue),
        pendingRevenue: Math.round(pendingRevenue),
        totalOrders: shopOrders.length,
        completedOrders: completedOrders.length,
        pendingOrders: pendingOrders.length,
        totalKgSold: Math.round((totalWeightGrams / 1000) * 10) / 10,
        avgOrderValue,
        hasCostData,
        estimatedGrossProfit: hasCostData
          ? Math.round(grossProfitRevenueCovered - grossProfitCostCovered)
          : null,
        totalCustomers,
        repeatCustomers,
        repeatRatePct,
        deliveryCount,
        pickupCount,
      },
      dailyTrend: Array.from(dailyAgg.values()).sort((a, b) => a.day.localeCompare(b.day)),
      topFish,
      topCustomers,
      lowStockItems,
      slowMovers,
    });
  } catch {
    return NextResponse.json({ error: "Could not compute shop analytics." }, { status: 500 });
  }
}
