import { NextResponse } from "next/server";
import { getAdminSql } from "@/lib/admin-db";
import { getAdminSession } from "@/lib/admin-auth";
import {
  ensureCategoriesAndAdsSchema,
  getShopStorefrontTheme,
  listShopEnabledCategorySlugs,
} from "@/lib/categories-db";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import {
  buildPartnerOnboardingChecklist,
  computePartnerFinancialBreakdown,
} from "@/lib/partner-dashboard-utils";

/**
 * Partner Business Overview API — Strictly real DB records (zero fake charts or estimates).
 * Scoped to owner.shopId (or AAL2 super admin with ?shopId=).
 */
export async function GET(request: Request) {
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

  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) {
    return NextResponse.json({ error: "Shop not found." }, { status: 404 });
  }

  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();

  const [theme, enabledCats, adAggRows, collRows] = await Promise.all([
    getShopStorefrontTheme(shopId),
    listShopEnabledCategorySlugs(shopId).catch(() => []),
    sql`
      SELECT
        COALESCE(SUM(m.impressions), 0)::bigint AS impressions,
        COALESCE(SUM(m.clicks), 0)::bigint AS clicks,
        COALESCE(SUM(m.product_views), 0)::bigint AS product_views,
        COALESCE(SUM(m.orders_attributed), 0)::bigint AS orders_attributed
      FROM shop_ad_metrics m
      INNER JOIN shop_advertisements a ON a.id = m.ad_id
      WHERE a.shop_id = ${shopId}
    `.catch(() => []),
    sql`SELECT COUNT(*)::int AS cnt FROM shop_collections WHERE shop_id = ${shopId} AND enabled = TRUE`.catch(
      () => []
    ),
  ]);

  const shopOrders = state.orders.filter((o) => o.shopId === shopId);
  const shopProducts = state.products.filter((p) => p.shopId === shopId);
  const financials = computePartnerFinancialBreakdown(shopOrders, new Date());

  const availableProducts = shopProducts.filter((p) => p.inStock).length;
  const outOfStockProducts = shopProducts.filter((p) => !p.inStock).length;
  const lowStockProducts = shopProducts.filter(
    (p) => p.inStock && Number(p.stockGrams ?? 0) > 0 && Number(p.stockGrams ?? 0) <= 2000
  ).length;

  // Mask phone numbers minimally for shop-level customer analytics table (full phone stays inside active Order fulfillment only)
  const custAgg = new Map<string, { name: string; phoneLast4: string; orders: number; totalSpent: number; lastOrderAt: string }>();
  for (const o of shopOrders) {
    const key = o.customerPhone || o.customerName || o.id;
    const digits = String(o.customerPhone || "").replace(/\D/g, "");
    const phoneLast4 = digits.length >= 4 ? digits.slice(-4) : "----";
    const prev = custAgg.get(key) || {
      name: o.customerName || "Customer",
      phoneLast4,
      orders: 0,
      totalSpent: 0,
      lastOrderAt: o.createdAt,
    };
    prev.orders += 1;
    if (o.orderStatus !== "Cancelled" && o.orderStatus !== "Rejected") {
      prev.totalSpent += Math.max(0, Number(o.grandTotal || 0));
    }
    if (o.createdAt > prev.lastOrderAt) prev.lastOrderAt = o.createdAt;
    custAgg.set(key, prev);
  }
  const recentCustomers = Array.from(custAgg.values())
    .sort((a, b) => (a.lastOrderAt < b.lastOrderAt ? 1 : -1))
    .slice(0, 12);

  const adRow = adAggRows[0] as
    | { impressions?: number; clicks?: number; product_views?: number; orders_attributed?: number }
    | undefined;

  const onboarding = buildPartnerOnboardingChecklist({
    hasProfile: Boolean(shop.name && shop.phone && (shop.area || shop.address)),
    hasLogoOrCover: Boolean(shop.coverImage || theme?.logo_url || theme?.hero_image_url),
    hasCategories: enabledCats.length > 0 || (Array.isArray(shop.shopCategories) && shop.shopCategories.length > 0),
    productCount: shopProducts.length,
    hasPricedProducts: shopProducts.some((p) => Number(p.pricePerKg || 0) > 0),
    hasFulfillmentConfigured: Boolean(
      shop.operatingHours || shop.deliveryEnabled !== undefined || shop.allowPickup !== undefined
    ),
    hasThemeCustomised: Boolean(theme && (theme.hero_headline || theme.theme_slug || theme.draft_config)),
    hasPublishedTheme: Boolean(theme?.is_published),
    isShopActive: shop.status === "active",
  });

  return NextResponse.json({
    shopId,
    shopName: shop.name,
    shopStatus: shop.status,
    inventory: {
      totalProducts: shopProducts.length,
      availableProducts,
      lowStockProducts,
      outOfStockProducts,
      collectionsCount: Number((collRows[0] as { cnt?: number } | undefined)?.cnt || 0),
    },
    campaignTraffic: {
      impressions: Number(adRow?.impressions || 0),
      clicks: Number(adRow?.clicks || 0),
      productViews: Number(adRow?.product_views || 0),
      ordersAttributed: Number(adRow?.orders_attributed || 0),
      note: "Measured campaign impressions/clicks from FissoFish Ads (not estimated web traffic).",
    },
    financials,
    recentCustomers,
    onboarding,
  });
}
