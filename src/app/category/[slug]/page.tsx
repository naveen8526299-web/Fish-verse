import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Store } from "lucide-react";
import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import {
  getShopCategoriesList,
  ITEM_CATEGORY_META,
  LIVE_SITE_URL,
} from "@/lib/marketplace-types";
import {
  buildBreadcrumbJsonLd,
  COIMBATORE_LOCALITIES,
  isShopPubliclyIndexable,
  SEO_CATEGORIES,
} from "@/lib/seo-config";
import { getProductDisplayPrice } from "@/lib/cart-utils";
import { SeoPageViewTracker } from "@/components/seo/SeoPageViewTracker";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = SEO_CATEGORIES.find((c) => c.slug === slug);
  if (!cat) return { title: "Category Not Found" };
  const canonical = `${LIVE_SITE_URL}/category/${cat.slug}`;
  return {
    title: cat.headline,
    description: cat.description,
    keywords: cat.keywords,
    alternates: { canonical },
    openGraph: {
      title: `${cat.headline} | FissoFish`,
      description: cat.description,
      url: canonical,
      type: "website",
    },
  };
}

export default async function CategorySeoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cat = SEO_CATEGORIES.find((c) => c.slug === slug);
  if (!cat) notFound();

  const state = await readCachedFullPublicMarketplace();
  const publicShops = state.shops.filter(isShopPubliclyIndexable);
  const publicShopIds = new Set(publicShops.map((s) => s.id));

  const matchingShops = publicShops.filter((s) =>
    getShopCategoriesList(s).includes(cat.itemCategory)
  );
  const matchingProducts = state.products.filter((p) => {
    if (!publicShopIds.has(p.shopId)) return false;
    const pCat = p.itemCategory || "fish";
    if (cat.slug === "seafood") {
      return (
        pCat === "fish" &&
        (p.waterType === "SEA FISH" ||
          /prawn|crab|squid|nandu|eraal|kanava/i.test(`${p.name} ${p.tamilName}`))
      );
    }
    return pCat === cat.itemCategory;
  });

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", url: `${LIVE_SITE_URL}/` },
    { name: cat.nameEn, url: `${LIVE_SITE_URL}/category/${cat.slug}` },
  ]);

  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#0F2942] pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <SeoPageViewTracker mode="category" categorySlug={cat.slug} />
      <header className="bg-[#031628] text-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-4">
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-sm font-bold text-white hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" /> Back to FissoFish
          </Link>
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/20 px-3 py-1 text-xs font-extrabold text-cyan-200">
              {cat.emoji} {cat.nameTa}
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold">{cat.headline}</h1>
            <p className="max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed">
              {cat.description}
            </p>
          </div>
          <nav aria-label="Other categories" className="flex flex-wrap gap-2 pt-1">
            {SEO_CATEGORIES.map((other) => (
              <Link
                key={other.slug}
                href={`/category/${other.slug}`}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                  other.slug === cat.slug
                    ? "bg-cyan-400 text-[#031628]"
                    : "bg-white/10 text-slate-200 hover:bg-white/20"
                }`}
              >
                {other.emoji} {other.nameEn}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 space-y-10">
        {/* Approved Partner Shops */}
        <section className="space-y-4">
          <h2 className="font-display text-xl font-extrabold text-[#031628] flex items-center gap-2">
            <Store className="h-5 w-5 text-[#FC8019]" />
            Verified Partner Shops ({matchingShops.length})
          </h2>
          {matchingShops.length === 0 ? (
            <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 text-sm text-slate-600">
              New approved {cat.nameEn.toLowerCase()} shops in Coimbatore are onboarding on FissoFish. Check back soon or{" "}
              <Link href="/partner/login" className="font-bold text-[#C2410C] underline">
                register your shop
              </Link>.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {matchingShops.map((shop) => (
                <Link
                  key={shop.id}
                  href={`/shop/${encodeURIComponent(shop.slug)}`}
                  className="rounded-3xl bg-white p-4 ring-1 ring-slate-200 hover:ring-[#FC8019] shadow-xs flex flex-col gap-3"
                >
                  <div className="relative h-40 w-full overflow-hidden rounded-2xl bg-slate-100">
                    <Image
                      src={shop.coverImage || "/images/seer-fish.webp"}
                      alt={shop.name}
                      fill
                      sizes="(max-width: 640px) 100vw, 360px"
                      className="object-cover"
                    />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-extrabold text-[#031628]">
                      {shop.name}
                    </h3>
                    <p className="text-xs font-semibold text-slate-600 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#0F766E]" />
                      {shop.area || shop.city || "Coimbatore"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {getShopCategoriesList(shop)
                        .map((c) => ITEM_CATEGORY_META[c].emoji)
                        .join(" ")}{" "}
                      • {shop.hours}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Published Products */}
        {matchingProducts.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-xl font-extrabold text-[#031628]">
              Available {cat.nameEn} Items ({matchingProducts.length})
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {matchingProducts.slice(0, 24).map((p) => {
                const display = getProductDisplayPrice(p);
                return (
                  <Link
                    key={p.id}
                    href={`/product/${encodeURIComponent(p.id)}`}
                    className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-200 hover:ring-[#0F2942] space-y-2"
                  >
                    <div className="relative h-36 w-full overflow-hidden rounded-xl bg-slate-100">
                      <Image
                        src={p.imageUrl || "/images/seer-fish.webp"}
                        alt={p.name}
                        fill
                        sizes="(max-width: 640px) 100vw, 260px"
                        className="object-cover"
                      />
                    </div>
                    <h3 className="font-display text-sm font-extrabold text-[#031628] truncate">
                      {p.name}
                    </h3>
                    <p className="text-xs font-semibold text-[#0F766E] truncate">{p.tamilName}</p>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-extrabold text-[#0F2942]">
                        ₹{display.price} / {display.unitEn}
                      </span>
                      <span
                        className={`font-bold ${p.inStock ? "text-emerald-700" : "text-rose-700"}`}
                      >
                        {p.inStock ? "In Stock" : "Sold Out"}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Internal Links to Coimbatore Localities */}
        <section className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 space-y-3">
          <h2 className="font-display text-lg font-extrabold text-[#031628]">
            Explore Coimbatore Localities
          </h2>
          <div className="flex flex-wrap gap-2">
            {COIMBATORE_LOCALITIES.map((loc) => (
              <Link
                key={loc.slug}
                href={`/coimbatore/${loc.slug}`}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#0F2942] hover:bg-cyan-50"
              >
                <MapPin className="h-3 w-3 text-[#0F766E]" /> {loc.name} ({loc.nameTa})
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
