import type { MetadataRoute } from "next";
import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import { listMarketplaceCategories } from "@/lib/categories-db";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import {
  COIMBATORE_LOCALITIES,
  isShopPubliclyIndexable,
  SEO_CATEGORIES,
} from "@/lib/seo-config";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${LIVE_SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${LIVE_SITE_URL}/platform`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${LIVE_SITE_URL}/solutions`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${LIVE_SITE_URL}/pricing`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${LIVE_SITE_URL}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${LIVE_SITE_URL}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${LIVE_SITE_URL}/get-apps`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
  ];

  // Channel A: Enabled Category SEO pages only (excludes restricted/disabled categories like pigeon)
  const enabledCats = await listMarketplaceCategories({
    includeDisabled: false,
    city: "coimbatore",
  }).catch(() => []);
  const enabledSlugs = new Set(enabledCats.map((c) => c.slug));
  const staticCatSlugs = new Set(SEO_CATEGORIES.map((c) => c.slug));
  const categoryRoutes: MetadataRoute.Sitemap = [
    ...SEO_CATEGORIES.filter((c) =>
      enabledSlugs.size === 0
        ? c.slug !== "pigeon"
        : c.slug === "seafood"
        ? enabledSlugs.has("fish")
        : enabledSlugs.has(c.slug)
    ).map((c) => ({
      url: `${LIVE_SITE_URL}/category/${c.slug}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.9,
    })),
    ...enabledCats
      .filter((c) => !staticCatSlugs.has(c.slug))
      .map((c) => ({
        url: `${LIVE_SITE_URL}/category/${encodeURIComponent(c.slug)}`,
        lastModified: now,
        changeFrequency: "daily" as const,
        priority: 0.85,
      })),
  ];

  // Channel A: Coimbatore Locality SEO pages
  const localityRoutes: MetadataRoute.Sitemap = COIMBATORE_LOCALITIES.map((l) => ({
    url: `${LIVE_SITE_URL}/coimbatore/${l.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.85,
  }));

  try {
    const state = await readCachedFullPublicMarketplace();
    // STRICT: Only approved, active, non-demo shops & their products enter sitemap!
    const publicShops = state.shops.filter(isShopPubliclyIndexable);
    const publicShopIds = new Set(publicShops.map((s) => s.id));

    // Channel B: Canonical Shop SEO URLs (/shop/{slug})
    const shopRoutes: MetadataRoute.Sitemap = publicShops.map((shop) => ({
      url: `${LIVE_SITE_URL}/shop/${encodeURIComponent(shop.slug)}`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.95,
    }));

    // Channel A & B: Public Product SEO pages (/product/{id})
    const productRoutes: MetadataRoute.Sitemap = state.products
      .filter((p) => publicShopIds.has(p.shopId))
      .slice(0, 500)
      .map((p) => ({
        url: `${LIVE_SITE_URL}/product/${encodeURIComponent(p.id)}`,
        lastModified: now,
        changeFrequency: "daily",
        priority: 0.8,
      }));

    return [
      ...staticRoutes,
      ...categoryRoutes,
      ...localityRoutes,
      ...shopRoutes,
      ...productRoutes,
    ];
  } catch {
    return [...staticRoutes, ...categoryRoutes, ...localityRoutes];
  }
}
