import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import { listMarketplaceCategories, listShopAds, listSubcategories } from "@/lib/categories-db";
import { getShopCategoriesList, LIVE_SITE_URL } from "@/lib/marketplace-types";
import {
  buildBreadcrumbJsonLd,
  COIMBATORE_LOCALITIES,
  isShopPubliclyIndexable,
  SEO_CATEGORIES,
  type SeoCategoryDef,
} from "@/lib/seo-config";
import type { MarketplaceCategoryRow } from "@/lib/categories-db";
import { SeoPageViewTracker } from "@/components/seo/SeoPageViewTracker";
import { CategoryMarketplaceClient } from "@/components/marketplace/CategoryMarketplaceClient";
import { safeJsonLd } from "@/lib/security";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";

function rowToSeoCat(row: MarketplaceCategoryRow): SeoCategoryDef {
  return {
    slug: row.slug,
    itemCategory: row.item_category,
    nameEn: row.name_en,
    nameTa: row.name_ta,
    emoji: row.emoji,
    imageUrl: row.image_url,
    accentColor: row.accent_color,
    headline: row.seo_title || `Fresh ${row.name_en} Delivery in Coimbatore`,
    description:
      row.seo_description ||
      row.description_en ||
      row.tagline_en ||
      `Browse fresh ${row.name_en.toLowerCase()} from verified local Coimbatore shops.`,
    keywords: [
      `${row.name_en} Coimbatore`,
      `fresh ${row.name_en.toLowerCase()} near me`,
      ...row.subcategories.slice(0, 4).map((s) => `${s} Coimbatore`),
    ],
  };
}

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const allCats = await listMarketplaceCategories({ includeDisabled: true, city: "coimbatore" }).catch(
    () => []
  );
  const dbMatch = allCats.find((c) => c.slug === slug);
  const cat = SEO_CATEGORIES.find((c) => c.slug === slug) || (dbMatch ? rowToSeoCat(dbMatch) : undefined);
  if (!cat) return { title: "Category Not Found", robots: { index: false, follow: false } };
  const isEnabled =
    cat.slug === "seafood"
      ? allCats.some((c) => c.slug === "fish" && c.enabled_global)
      : dbMatch
      ? dbMatch.enabled_global
      : false;
  const canonical = `${LIVE_SITE_URL}/category/${cat.slug}`;
  return {
    title: cat.headline,
    description: cat.description,
    keywords: cat.keywords,
    alternates: { canonical },
    robots: { index: isEnabled, follow: true },
    openGraph: {
      title: `${cat.headline} | FissoFish`,
      description: cat.description,
      url: canonical,
      type: "website",
      images: [{ url: cat.imageUrl }],
    },
  };
}

export default async function CategorySeoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [state, allDbCats, ads, subcategories] = await Promise.all([
    readCachedFullPublicMarketplace(),
    listMarketplaceCategories({ includeDisabled: true, city: "coimbatore" }).catch(() => []),
    listShopAds({ activeOnly: true, placement: "category_banner", category: slug }).catch(() => []),
    listSubcategories({ categorySlug: slug === "seafood" ? "fish" : slug, includeDisabled: false }).catch(
      () => []
    ),
  ]);

  const dbMatch = allDbCats.find((c) => c.slug === slug);
  const cat = SEO_CATEGORIES.find((c) => c.slug === slug) || (dbMatch ? rowToSeoCat(dbMatch) : undefined);
  if (!cat) notFound();

  const enabledCats = allDbCats.filter((c) => c.enabled_global);
  const enabledSlugs = new Set(enabledCats.map((c) => c.slug));
  const staticSlugs = new Set(SEO_CATEGORIES.map((c) => c.slug));
  const customEnabledDefs = enabledCats
    .filter((c) => !staticSlugs.has(c.slug))
    .map(rowToSeoCat);
  // Show only admin-enabled categories in the switcher (keep seafood if fish is enabled, plus unlimited custom categories)
  const visibleSwitcherCats = [
    ...SEO_CATEGORIES.filter((c) =>
      c.slug === "seafood" ? enabledSlugs.has("fish") : enabledSlugs.has(c.slug)
    ),
    ...customEnabledDefs,
  ];
  const isCategoryEnabled =
    cat.slug === "seafood" ? enabledSlugs.has("fish") : enabledSlugs.has(cat.slug);

  const publicShops = state.shops.filter(isShopPubliclyIndexable);
  const publicShopIds = new Set(publicShops.map((s) => s.id));

  const matchingShops = isCategoryEnabled
    ? publicShops.filter((s) =>
        (getShopCategoriesList(s) as string[]).includes(String(cat.itemCategory))
      )
    : [];
  const matchingProducts = isCategoryEnabled
    ? state.products.filter((p) => {
        if (!publicShopIds.has(p.shopId)) return false;
        const pCat = String(p.itemCategory || "fish");
        if (cat.slug === "seafood") {
          return (
            pCat === "fish" &&
            (p.waterType === "SEA FISH" ||
              /prawn|crab|squid|lobster|nandu|eraal|kanava/i.test(`${p.name} ${p.tamilName}`))
          );
        }
        return pCat === String(cat.itemCategory);
      })
    : [];

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", url: `${LIVE_SITE_URL}/` },
    { name: cat.nameEn, url: `${LIVE_SITE_URL}/category/${cat.slug}` },
  ]);

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#FFFDF9] text-[#1C1917] pb-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }}
      />
      <SeoPageViewTracker mode="category" categorySlug={cat.slug} />

      <CategoryMarketplaceClient
        category={cat}
        allCategories={visibleSwitcherCats.length > 0 ? visibleSwitcherCats : SEO_CATEGORIES}
        subcategories={subcategories}
        shops={matchingShops}
        products={matchingProducts}
        ads={ads}
      />

      {/* Restricted / Disabled Category Notice */}
      {!isCategoryEnabled && (
        <div className="mx-auto max-w-4xl px-4 pb-8">
          <div className="rounded-3xl bg-amber-50 p-5 text-sm text-amber-950 ring-1 ring-amber-300">
            <strong>{cat.nameEn}</strong> is currently disabled in Coimbatore pending administrator compliance verification.
          </div>
        </div>
      )}

      {/* Local SEO Links */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-4">
        <section className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 space-y-3">
          <h2 className="font-display text-lg font-extrabold text-[#031628]">
            Explore Fresh Food by Coimbatore Locality
          </h2>
          <div className="flex flex-wrap gap-2">
            {COIMBATORE_LOCALITIES.map((loc) => (
              <Link
                key={loc.slug}
                href={`/coimbatore/${loc.slug}`}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#0F2942] hover:bg-cyan-50"
              >
                <MapPin className="h-3 w-3 text-[#0F766E]" /> {loc.name}
              </Link>
            ))}
          </div>
        </section>
      </div>
      <StorefrontFooter />
    </main>
  );
}
