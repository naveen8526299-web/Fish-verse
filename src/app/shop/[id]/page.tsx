import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketplaceApp } from "@/components/marketplace/MarketplaceApp";
import {
  DEFAULT_MARKETPLACE_PAGE_SIZE,
  readCachedFullPublicMarketplace,
} from "@/lib/marketplace";
import {
  getShopCategoriesList,
  ITEM_CATEGORY_META,
  LIVE_SITE_URL,
} from "@/lib/marketplace-types";
import {
  buildBreadcrumbJsonLd,
  buildCanonicalShopUrl,
  buildShopJsonLd,
  COIMBATORE_LOCALITIES,
  isShopPubliclyIndexable,
  slugifyText,
} from "@/lib/seo-config";
import { safeJsonLd } from "@/lib/security";
import { ensureCategoriesAndAdsSchema, getShopStorefrontTheme, listShopAds } from "@/lib/categories-db";
import { getAdminSql } from "@/lib/admin-db";
import { ShopBrandBannerAndShare } from "@/components/shop/ShopBrandBannerAndShare";

export const revalidate = 30;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const state = await readCachedFullPublicMarketplace();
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
    `${shop.name} — ${catNames} in ${shop.area || "Coimbatore"}`;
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
  const state = await readCachedFullPublicMarketplace();
  const shop = state.shops.find((s) => s.slug === id || s.id === id);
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

  const realReviews = state.reviews.filter((r) => r.shopId === shop.id);
  const [theme, shopAds, collectionRows] = await Promise.all([
    getShopStorefrontTheme(shop.id),
    listShopAds({ activeOnly: true, shopId: shop.id }).catch(() => []),
    (async () => {
      try {
        await ensureCategoriesAndAdsSchema();
        const sql = getAdminSql();
        return (await sql`
          SELECT id, title, description, product_ids_json
          FROM shop_collections
          WHERE shop_id = ${shop.id} AND enabled = TRUE
          ORDER BY sort_order ASC, created_at DESC
          LIMIT 4
        `) as Array<{ id: string; title: string; description: string | null; product_ids_json: string[] }>;
      } catch {
        return [];
      }
    })(),
  ]);
  const shopCollections = collectionRows.map((c) => ({
    id: String(c.id),
    title: String(c.title),
    description: c.description ? String(c.description) : null,
    productIds: Array.isArray(c.product_ids_json) ? c.product_ids_json.map(String) : [],
  }));
  const shopProducts = state.products.filter((p) => p.shopId === shop.id);
  const avgRating =
    realReviews.length > 0
      ? realReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / realReviews.length
      : 0;
  const shopLd = buildShopJsonLd(shop, realReviews);
  const matchedLoc = COIMBATORE_LOCALITIES.find((l) =>
    slugifyText(shop.area || "").includes(l.slug)
  );
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", url: `${LIVE_SITE_URL}/` },
    ...(matchedLoc
      ? [{ name: matchedLoc.name, url: `${LIVE_SITE_URL}/coimbatore/${matchedLoc.slug}` }]
      : []),
    { name: shop.name, url: buildCanonicalShopUrl(shop) },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(shopLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }}
      />
      <MarketplaceApp
        initialShopSlug={shop.slug}
        initialData={initialData}
        topBannerSlot={
          <ShopBrandBannerAndShare
            shop={shop}
            theme={theme}
            products={shopProducts}
            reviewCount={realReviews.length}
            avgRating={avgRating}
            ads={shopAds}
            collections={shopCollections}
            hideHeader
          />
        }
      />
    </>
  );
}
