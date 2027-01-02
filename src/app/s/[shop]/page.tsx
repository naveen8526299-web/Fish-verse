import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";
import {
  DEFAULT_MARKETPLACE_PAGE_SIZE,
  readCachedFullPublicMarketplace,
} from "@/lib/marketplace";
import { buildCanonicalShopUrl, isShopPubliclyIndexable } from "@/lib/seo-config";

export const revalidate = 30;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ shop: string }>;
}): Promise<Metadata> {
  const { shop: slug } = await params;
  if (slug === "marina-fresh-catch") {
    return { title: "Fish & Seafood — FissoFish" };
  }
  const state = await readCachedFullPublicMarketplace();
  const shop = state.shops.find((s) => s.slug === slug || s.id === slug);
  if (!shop || !isShopPubliclyIndexable(shop)) {
    return { title: "Shop Not Found", robots: { index: false, follow: false } };
  }
  // Canonical points to primary Channel B URL /shop/{slug} to prevent duplicate indexing
  return {
    title: `${shop.name} — Fresh Storefront`,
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
  if (slug === "marina-fresh-catch") redirect("/category/fish");
  const state = await readCachedFullPublicMarketplace();
  const shop = state.shops.find((s) => s.slug === slug || s.id === slug);
  if (!shop || !isShopPubliclyIndexable(shop)) notFound();

  const initialData = {
    shops: state.shops,
    products: state.products,
    offers: state.offers,
    orders: [],
    reviews: state.reviews,
    addresses: [],
    deliverySettings: state.deliverySettings,
    subscriptions: [],
    shopsTotal: state.shops.length,
    productsTotal: state.products.length,
    pageLimit: DEFAULT_MARKETPLACE_PAGE_SIZE,
    shopsHasMore: false,
    productsHasMore: false,
    isPublicCachedSnapshot: true,
  };
  return <MarketplaceApp initialShopSlug={shop.slug} initialData={initialData} />;
}
