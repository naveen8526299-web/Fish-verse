import { NextResponse } from "next/server";
import { ensureCategoriesAndAdsSchema, listShopAdsWithMetrics } from "@/lib/categories-db";
import { getAdminSql } from "@/lib/admin-db";
import { getAdminSession } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { computeCtrPct } from "@/lib/ads-templates";

/**
 * Campaign Analytics API — Strictly measured SQL records (zero fabricated/estimated stats).
 * - Super Admin (AAL2): sees platform-wide + funding-source split + shop & category breakdowns.
 * - Shop Partner: sees ONLY their own shop's campaigns & events.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawDays = Number(url.searchParams.get("days") || 30);
  const days = rawDays === 7 ? 7 : rawDays === 90 ? 90 : 30;
  const scope = url.searchParams.get("scope") || "owner";

  const [state, adminSess] = await Promise.all([
    readMarketplace(),
    getAdminSession().catch(() => null),
  ]);
  const owner = await getAuthenticatedOwner(state);
  const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");

  if (scope === "admin" && !isAdmin) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  if (!isAdmin && !owner) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const effectiveShopId = isAdmin && scope === "admin" ? undefined : owner?.shopId;

  const [ads, windowEvents] = await Promise.all([
    listShopAdsWithMetrics({ shopId: effectiveShopId }),
    effectiveShopId
      ? sql`
          SELECT ad_id, shop_id, target_category, metric, COUNT(*)::int AS cnt, COALESCE(SUM(revenue_inr), 0)::float8 AS rev
          FROM shop_ad_events
          WHERE shop_id = ${effectiveShopId} AND created_at >= NOW() - (${days} || ' days')::interval
          GROUP BY ad_id, shop_id, target_category, metric
        `
      : sql`
          SELECT ad_id, shop_id, target_category, metric, COUNT(*)::int AS cnt, COALESCE(SUM(revenue_inr), 0)::float8 AS rev
          FROM shop_ad_events
          WHERE created_at >= NOW() - (${days} || ' days')::interval
          GROUP BY ad_id, shop_id, target_category, metric
        `,
  ]);

  let impressions = 0;
  let clicks = 0;
  let productViews = 0;
  let cartAdds = 0;
  let ordersAttributed = 0;
  let revenueAttributedInr = 0;

  const byCategory: Record<string, { impressions: number; clicks: number; orders: number; revenueInr: number }> = {};
  const byShop: Record<string, { shopName: string; impressions: number; clicks: number; orders: number; revenueInr: number }> = {};
  const byFunding = {
    partner_funded: { count: 0, impressions: 0, clicks: 0, orders: 0, revenueInr: 0, budgetInr: 0 },
    platform_funded: { count: 0, impressions: 0, clicks: 0, orders: 0, revenueInr: 0, budgetInr: 0 },
  };
  const adMap = new Map(ads.map((a) => [a.id, a]));

  for (const ad of ads) {
    const bucket = ad.funding_source === "platform_funded" ? byFunding.platform_funded : byFunding.partner_funded;
    bucket.count += 1;
    bucket.budgetInr += Number(ad.budget_inr || 0);
  }

  for (const row of windowEvents as Array<Record<string, unknown>>) {
    const adId = String(row.ad_id);
    const ad = adMap.get(adId);
    const metric = String(row.metric);
    const cnt = Number(row.cnt || 0);
    const rev = Number(row.rev || 0);
    const cat = String(row.target_category || ad?.target_category || "all");
    const sId = String(row.shop_id || ad?.shop_id || "unknown");

    if (!byCategory[cat]) byCategory[cat] = { impressions: 0, clicks: 0, orders: 0, revenueInr: 0 };
    if (!byShop[sId]) byShop[sId] = { shopName: ad?.shop_name || sId, impressions: 0, clicks: 0, orders: 0, revenueInr: 0 };

    const fKey = ad?.funding_source === "platform_funded" ? "platform_funded" : "partner_funded";

    if (metric === "impression") {
      impressions += cnt;
      byCategory[cat].impressions += cnt;
      byShop[sId].impressions += cnt;
      byFunding[fKey].impressions += cnt;
    } else if (metric === "click") {
      clicks += cnt;
      byCategory[cat].clicks += cnt;
      byShop[sId].clicks += cnt;
      byFunding[fKey].clicks += cnt;
    } else if (metric === "product_view") {
      productViews += cnt;
    } else if (metric === "cart_add") {
      cartAdds += cnt;
    } else if (metric === "order_attributed") {
      ordersAttributed += cnt;
      revenueAttributedInr += rev;
      byCategory[cat].orders += cnt;
      byCategory[cat].revenueInr += rev;
      byShop[sId].orders += cnt;
      byShop[sId].revenueInr += rev;
      byFunding[fKey].orders += cnt;
      byFunding[fKey].revenueInr += rev;
    }
  }

  return NextResponse.json({
    measurementType: "measured",
    days,
    scope: effectiveShopId ? "owner" : "admin",
    totals: {
      campaignsCount: ads.length,
      activeCount: ads.filter((a) => a.status === "active" && a.is_active !== false).length,
      pendingCount: ads.filter((a) => a.status === "pending").length,
      impressions,
      clicks,
      ctrPct: computeCtrPct(impressions, clicks),
      productViews,
      cartAdds,
      ordersAttributed,
      revenueAttributedInr: Math.round(revenueAttributedInr),
    },
    byFunding,
    byCategory: Object.entries(byCategory).map(([category, v]) => ({
      category,
      ...v,
      ctrPct: computeCtrPct(v.impressions, v.clicks),
    })),
    byShop: Object.entries(byShop).map(([shopId, v]) => ({
      shopId,
      ...v,
      ctrPct: computeCtrPct(v.impressions, v.clicks),
    })),
    campaigns: ads,
  });
}
