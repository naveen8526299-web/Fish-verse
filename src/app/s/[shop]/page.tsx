import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";
import { readMarketplace, readPublicMarketplaceSnapshot } from "@/lib/marketplace";
import { buildCanonicalShopUrl, isShopPubliclyIndexable } from "@/lib/seo-config";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ shop: string }>;
}): Promise<Metadata> {
  const { shop: slug } = await params;
  const state = await readMarketplace();
  const shop = state.shops.find((s) => s.slug === slug || s.id === slug);
  if (!shop || !isShopPubliclyIndexable(shop)) {
    return { title: "Shop Not Found", robots: { index: false, follow: false } };
  }
  // Canonical points to primary Channel B URL /shop/{slug} to prevent duplicate indexing
  return {
    title: `${shop.name} — Fresh Storefront | FissoFish`,
    description:
      shop.tagline ||
      `Visit ${shop.name} in ${shop.area || "Coimbatore"} for fresh daily catch rates and orders.`,
    alternates: { canonical: buildCanonicalShopUrl(shop) },
  };
}

export default async function ShopStorefrontPage({
  params,
}: {
  params: Promise<{ shop: string }>;
}) {
  const { shop: slug } = await params;
  const [state, initialData] = await Promise.all([
    readMarketplace(),
    readPublicMarketplaceSnapshot(),
  ]);
  const shop = state.shops.find((s) => s.slug === slug || s.id === slug);
  if (!shop || !isShopPubliclyIndexable(shop)) notFound();
  return <MarketplaceApp initialShopSlug={shop.slug} initialData={initialData} />;
}
