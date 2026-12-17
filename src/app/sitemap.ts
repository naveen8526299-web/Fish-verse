import type { MetadataRoute } from "next";
import { readMarketplace } from "@/lib/marketplace";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${LIVE_SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${LIVE_SITE_URL}/platform`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${LIVE_SITE_URL}/solutions`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${LIVE_SITE_URL}/pricing`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    {
      url: `${LIVE_SITE_URL}/seafood-intelligence`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.75,
    },
    {
      url: `${LIVE_SITE_URL}/ai-advertising`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    { url: `${LIVE_SITE_URL}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${LIVE_SITE_URL}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
  ];

  try {
    const state = await readMarketplace();
    const shopRoutes: MetadataRoute.Sitemap = state.shops.map((shop) => ({
      url: `${LIVE_SITE_URL}/s/${encodeURIComponent(shop.slug)}`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    }));
    return [...staticRoutes, ...shopRoutes];
  } catch {
    return staticRoutes;
  }
}
