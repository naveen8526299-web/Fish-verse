import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";
import { readMarketplace, readPublicMarketplaceSnapshot } from "@/lib/marketplace";
import {
  getShopCategoriesList,
  ITEM_CATEGORY_META,
  LIVE_SITE_URL,
} from "@/lib/marketplace-types";
import {
  buildBreadcrumbJsonLd,
  buildCanonicalShopUrl,
  buildShopJsonLd,
  isShopPubliclyIndexable,
} from "@/lib/seo-config";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const state = await readMarketplace();
  const shop = state.shops.find((s) => s.slug === id || s.id === id);
  if (!shop || !isShopPubliclyIndexable(shop)) {
    return { title: "Shop Not Found", robots: { index: false, follow: false } };
  }
  const catNames = getShopCategoriesList(shop)
    .map((c) => ITEM_CATEGORY_META[c].labelEn)
    .join(", ");
  const canonical = buildCanonicalShopUrl(shop);
  const title =
    shop.seoTitle?.trim() ||
    `${shop.name} — ${catNames} in ${shop.area || "Coimbatore"} | FissoFish`;
  const description =
    shop.seoDescription?.trim() ||
    shop.tagline ||
    `Order fresh ${catNames.toLowerCase()} from ${shop.name} in ${shop.area || "Coimbatore"}. Check daily prices, opening hours, directions & delivery availability.`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      type: "website",
      images: shop.coverImage ? [{ url: shop.coverImage }] : undefined,
    },
  };
}

export default async function ShopByIdOrSlugPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [state, initialData] = await Promise.all([
    readMarketplace(),
    readPublicMarketplaceSnapshot(),
  ]);
  const shop = state.shops.find((s) => s.slug === id || s.id === id);
  if (!shop || !isShopPubliclyIndexable(shop)) notFound();

  const realReviews = state.reviews.filter((r) => r.shopId === shop.id);
  const shopLd = buildShopJsonLd(shop, realReviews);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", url: `${LIVE_SITE_URL}/` },
    { name: shop.area || "Coimbatore", url: `${LIVE_SITE_URL}/coimbatore/gandhipuram` },
    { name: shop.name, url: buildCanonicalShopUrl(shop) },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(shopLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <MarketplaceApp initialShopSlug={shop.slug} initialData={initialData} />
    </>
  );
}
