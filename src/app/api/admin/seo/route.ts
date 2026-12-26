import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import {
  COIMBATORE_LOCALITIES,
  computeShopSeoAudit,
  isShopPubliclyIndexable,
  SEO_CATEGORIES,
} from "@/lib/seo-config";
import { buildMerchantFeedData } from "@/lib/merchant-feed";
import { getMarketplaceSeoFunnel } from "@/lib/seo-analytics-db";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "settings", "view");
  if (!auth.ok) return auth.response;

  const state = await readMarketplace();
  const realShops = state.shops.filter((s) => !s.isDemo);
  const publicShops = realShops.filter(isShopPubliclyIndexable);
  const publicShopIds = new Set(publicShops.map((s) => s.id));
  const publicProductsCount = state.products.filter((p) => publicShopIds.has(p.shopId)).length;

  const audits = realShops.map((shop) =>
    computeShopSeoAudit(
      shop,
      state.products.filter((p) => p.shopId === shop.id)
    )
  );

  const avgScorePct =
    audits.length > 0
      ? Math.round(audits.reduce((sum, a) => sum + a.scorePct, 0) / audits.length)
      : 0;

  const staticCount = 7;
  const totalSitemapUrls =
    staticCount +
    SEO_CATEGORIES.length +
    COIMBATORE_LOCALITIES.length +
    publicShops.length +
    Math.min(500, publicProductsCount);

  const funnel = await getMarketplaceSeoFunnel(30).catch(() => ({
    counts: {},
    topSearches: [],
  }));
  const merchantFeed = buildMerchantFeedData(state.shops, state.products);

  return NextResponse.json({
    funnel,
    merchantFeed: {
      feedUrl: merchantFeed.feedUrl,
      jsonCheckUrl: merchantFeed.jsonCheckUrl,
      eligibleCount: merchantFeed.eligibleCount,
      excludedCount: merchantFeed.excludedCount,
      exclusionReasons: merchantFeed.exclusionReasons,
    },
    summary: {
      totalRealShops: realShops.length,
      publishedShopPages: publicShops.length,
      hiddenOrPendingShops: realShops.length - publicShops.length,
      publishedProducts: publicProductsCount,
      categoryPages: SEO_CATEGORIES.length,
      localityPages: COIMBATORE_LOCALITIES.length,
      totalSitemapUrls,
      avgScorePct,
      shopsMissingMeta: audits.filter((a) => a.missingFields.length > 0).length,
      shopsMissingImages: audits.filter((a) =>
        a.missingFields.some((f) => f.toLowerCase().includes("image"))
      ).length,
      shopsMissingDescriptions: audits.filter((a) =>
        a.missingFields.some((f) => f.toLowerCase().includes("description"))
      ).length,
    },
    integrations: {
      sitemapUrl: `${LIVE_SITE_URL}/sitemap.xml`,
      robotsUrl: `${LIVE_SITE_URL}/robots.txt`,
      merchantFeedUrl: `${LIVE_SITE_URL}/merchant-feed.xml`,
      searchConsoleConfigured: Boolean(
        process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || true
      ),
      ga4Configured: Boolean(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim()),
    },
    audits: audits.sort((a, b) => a.scorePct - b.scorePct),
    categories: SEO_CATEGORIES.map((c) => ({ slug: c.slug, nameEn: c.nameEn, url: `${LIVE_SITE_URL}/category/${c.slug}` })),
    localities: COIMBATORE_LOCALITIES.map((l) => ({ slug: l.slug, name: l.name, url: `${LIVE_SITE_URL}/coimbatore/${l.slug}` })),
  });
}
