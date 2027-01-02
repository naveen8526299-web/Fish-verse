import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";

/**
 * Real-data Partner Success Health Indicators & Monthly Management Summary (Phase 22)
 * Never auto-suspends or penalises shops; surfaces transparent operational checklists only.
 */
export async function GET(request: Request) {
  const auth = await requireAdmin(request, "shops", "view");
  if (!auth.ok) return auth.response;

  const state = await readMarketplace();
  const nowMs = Date.now();
  const thirtyDaysAgoMs = nowMs - 30 * 86_400_000;

  const realShops = state.shops.filter((s) => !s.isDemo);
  const partners = realShops.map((shop) => {
    const prods = state.products.filter((p) => p.shopId === shop.id);
    const inStockProds = prods.filter((p) => p.inStock && Number(p.stockGrams ?? 0) > 0);
    const withPhotos = prods.filter((p) => Boolean(p.imageUrl && p.imageUrl.trim()));
    const orders30d = state.orders.filter(
      (o) => o.shopId === shop.id && new Date(o.createdAt).getTime() >= thirtyDaysAgoMs
    );
    const nonCancelled30d = orders30d.filter(
      (o) => !["cancelled", "rejected"].includes(String(o.orderStatus || "").toLowerCase())
    );
    const pendingOrders = state.orders.filter(
      (o) => o.shopId === shop.id && o.orderStatus === "Order Received"
    );
    const gmv30d = Math.round(
      nonCancelled30d.reduce((sum, o) => sum + Number(o.grandTotal || 0), 0)
    );

    const tips: string[] = [];
    if (prods.length === 0) tips.push("Add products to start receiving orders");
    else if (prods.length < 5) tips.push("Add more products for better discovery");
    if (prods.length > 0 && withPhotos.length < prods.length) tips.push("Add real photos to all products");
    if (prods.length > 0 && inStockProds.length === 0) tips.push("Update stock availability");
    if (pendingOrders.length > 0) tips.push(`Respond to ${pendingOrders.length} pending order(s)`);
    if (shop.allowDelivery === false && shop.allowPickup === false) tips.push("Enable Delivery or Self-Pickup");
    if (nonCancelled30d.length === 0 && shop.status === "active") tips.push("Share shop QR code locally");

    const hasLegacyWaterTypeOnNonFish = prods.some(
      (p) => String(p.itemCategory || "fish") !== "fish" && String(p.waterType || "").trim().length > 0
    );
    if (hasLegacyWaterTypeOnNonFish) tips.push("Review waterType tag on non-fish products");

    return {
      shopId: shop.id,
      shopName: shop.name,
      slug: shop.slug,
      area: shop.area || "Coimbatore",
      status: shop.status,
      productCount: prods.length,
      inStockCount: inStockProds.length,
      withPhotoCount: withPhotos.length,
      orders30d: nonCancelled30d.length,
      pendingOrders: pendingOrders.length,
      gmv30dInr: gmv30d,
      fulfillmentReady: shop.allowDelivery !== false || shop.allowPickup !== false,
      recommendations: tips,
    };
  });

  // Monthly Management Summary (Real data only — zero invented CAC or profit)
  const activeShopIds = new Set(realShops.filter((s) => s.status === "active").map((s) => s.id));
  const recentOrders = state.orders.filter(
    (o) =>
      activeShopIds.has(o.shopId) &&
      new Date(o.createdAt).getTime() >= thirtyDaysAgoMs &&
      !["cancelled", "rejected"].includes(String(o.orderStatus || "").toLowerCase())
  );
  const categorySales: Record<string, number> = {};
  const productCounts: Record<string, { name: string; count: number; sales: number }> = {};
  const customerPhones = new Map<string, number>();

  for (const o of recentOrders) {
    const phoneKey = String(o.customerPhone || "").replace(/\D/g, "").slice(-10);
    if (phoneKey.length === 10) {
      customerPhones.set(phoneKey, (customerPhones.get(phoneKey) || 0) + 1);
    }
    for (const it of o.items || []) {
      const cat = String(it.itemCategory || "fish");
      categorySales[cat] = (categorySales[cat] || 0) + Number(it.lineTotal || 0);
      const prev = productCounts[it.productId] || { name: it.name, count: 0, sales: 0 };
      productCounts[it.productId] = {
        name: it.name,
        count: prev.count + 1,
        sales: prev.sales + Number(it.lineTotal || 0),
      };
    }
  }

  const totalCust = customerPhones.size;
  const repeatCust = Array.from(customerPhones.values()).filter((c) => c >= 2).length;
  const topCategory = Object.entries(categorySales).sort((a, b) => b[1] - a[1])[0] || null;
  const topProducts = Object.values(productCounts)
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 5);

  return NextResponse.json(
    {
      generatedAt: new Date().toISOString(),
      windowDays: 30,
      partners,
      managementSummary: {
        topCategory: topCategory ? { category: topCategory[0], gmvInr: Math.round(topCategory[1]) } : null,
        activeShopsWithOrders: partners.filter((p) => p.orders30d > 0).length,
        inactiveActiveShops: partners.filter((p) => p.status === "active" && p.orders30d === 0).length,
        repeatPurchaseRatePct: totalCust > 0 ? Math.round((repeatCust / totalCust) * 100) : null,
        uniqueOrderingCustomers30d: totalCust,
        topProducts,
        note: "Metrics reflect verified non-cancelled orders from the last 30 days. GMV is NOT platform revenue or profit.",
      },
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
