import { NextResponse } from "next/server";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { readMarketplace } from "@/lib/marketplace";
import { getSellerTiers, resolveSellerTier } from "@/lib/loyalty-db";
import { extractIndian10Digits } from "@/lib/marketplace-types";

export async function GET() {
  try {
    const state = await readMarketplace();
    const owner = await getAuthenticatedOwner(state);
    if (!owner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const shop = state.shops.find((s) => s.id === owner.shopId);
    if (!shop) {
      return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    }

    // Strict single-shop scoping — NEVER expose another shop's orders or private phone numbers.
    const shopOrders = state.orders.filter((o) => o.shopId === shop.id);
    const completedOrders = shopOrders.filter(
      (o) => o.orderStatus === "Delivered" || o.orderStatus === "Picked Up"
    );

    const byCustomer = new Map<string, number>();
    const byProduct = new Map<string, { name: string; orders: number; revenue: number; grams: number }>();

    for (const o of completedOrders) {
      const p10 = extractIndian10Digits(o.customerPhone || "") || o.id;
      byCustomer.set(p10, (byCustomer.get(p10) || 0) + 1);
      for (const line of o.items || []) {
        const cur = byProduct.get(line.productId) || {
          name: line.name,
          orders: 0,
          revenue: 0,
          grams: 0,
        };
        cur.orders += 1;
        cur.revenue += Number(line.lineTotal || 0);
        cur.grams += Number(line.weightGrams || 0);
        byProduct.set(line.productId, cur);
      }
    }

    const totalCustomers = byCustomer.size;
    const returningCustomers = Array.from(byCustomer.values()).filter((c) => c >= 2).length;
    const newCustomers = Math.max(0, totalCustomers - returningCustomers);
    const retentionRatePct =
      totalCustomers > 0 ? Math.round((returningCustomers / totalCustomers) * 100) : 0;

    const topProducts = Array.from(byProduct.values())
      .sort((a, b) => b.orders - a.orders || b.revenue - a.revenue)
      .slice(0, 6);

    const shopReviews = state.reviews.filter((r) => r.shopId === shop.id);
    const avgRating =
      shopReviews.length > 0
        ? Math.round(
            (shopReviews.reduce((s, r) => s + Number(r.rating || 0), 0) / shopReviews.length) * 10
          ) / 10
        : Number(shop.rating || 0);

    const tiers = await getSellerTiers();
    const resolved = resolveSellerTier(completedOrders.length, avgRating, tiers);

    return NextResponse.json({
      shopName: shop.name,
      completedOrders: completedOrders.length,
      totalOrders: shopOrders.length,
      avgRating,
      reviewCount: shopReviews.length,
      tierProgress: resolved,
      tiers,
      repeatAnalytics: {
        totalCustomers,
        returningCustomers,
        newCustomers,
        retentionRatePct,
        completedRevenueInr: Math.round(
          completedOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0)
        ),
        topProducts,
      },
      activeOffersCount: state.offers.filter((o) => o.shopId === shop.id && o.active).length,
    });
  } catch {
    return NextResponse.json({ error: "Could not load partner growth data." }, { status: 500 });
  }
}
