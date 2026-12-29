import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Store } from "lucide-react";
import { SeoPageViewTracker } from "@/components/seo/SeoPageViewTracker";
import { safeJsonLd } from "@/lib/security";
import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import {
  getShopCategoriesList,
  isApiMediaUrl,
  ITEM_CATEGORY_META,
  LIVE_SITE_URL,
} from "@/lib/marketplace-types";
import {
  buildBreadcrumbJsonLd,
  COIMBATORE_LOCALITIES,
  isShopPubliclyIndexable,
  SEO_CATEGORIES,
  slugifyText,
} from "@/lib/seo-config";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locality: string }>;
}): Promise<Metadata> {
  const { locality } = await params;
  const loc = COIMBATORE_LOCALITIES.find((l) => l.slug === locality);
  if (!loc) return { title: "Locality Not Found", robots: { index: false, follow: false } };
  const state = await readCachedFullPublicMarketplace();
  const hasDirectShops = state.shops
    .filter(isShopPubliclyIndexable)
    .some(
      (s) =>
        slugifyText(s.area || "").includes(loc.slug) ||
        (s.address || "").toLowerCase().includes(loc.name.toLowerCase())
    );
  const canonical = `${LIVE_SITE_URL}/coimbatore/${loc.slug}`;
  return {
    title: `Fish, Seafood, Chicken & Mutton Shops in ${loc.name}, Coimbatore`,
    description: `${loc.summary} Browse real local partner shops, daily prices, custom cuts & opening hours in ${loc.name} (${loc.nameTa}).`,
    alternates: { canonical },
    // Prevent thin empty locality pages from diluting Google crawl budget
    robots: {
      index: hasDirectShops || loc.slug === "gandhipuram",
      follow: true,
    },
    openGraph: {
      title: `Fresh Fish, Chicken & Mutton in ${loc.name}, Coimbatore | FissoFish`,
      description: loc.summary,
      url: canonical,
      type: "website",
    },
  };
}

export default async function CoimbatoreLocalityPage({
  params,
}: {
  params: Promise<{ locality: string }>;
}) {
  const { locality } = await params;
  const loc = COIMBATORE_LOCALITIES.find((l) => l.slug === locality);
  if (!loc) notFound();

  const state = await readCachedFullPublicMarketplace();
  const publicShops = state.shops.filter(isShopPubliclyIndexable);
  const directShops = publicShops.filter(
    (s) =>
      slugifyText(s.area || "").includes(loc.slug) ||
      (s.address || "").toLowerCase().includes(loc.name.toLowerCase())
  );
  const nearbyShops = directShops.length > 0 ? directShops : publicShops;

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", url: `${LIVE_SITE_URL}/` },
    { name: "Coimbatore", url: `${LIVE_SITE_URL}/coimbatore/gandhipuram` },
    { name: loc.name, url: `${LIVE_SITE_URL}/coimbatore/${loc.slug}` },
  ]);

  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#0F2942] pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }}
      />
      <SeoPageViewTracker mode="locality" categorySlug={loc.slug} />
      <header className="bg-[#031628] text-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-4">
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-sm font-bold text-white hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" /> Back to FissoFish
          </Link>
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-extrabold text-emerald-200">
              <MapPin className="h-3.5 w-3.5" /> Coimbatore • {loc.nameTa}
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold">
              Fresh Fish, Chicken &amp; Mutton Shops in {loc.name}
            </h1>
            <p className="max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed">
              {loc.summary}
            </p>
          </div>
          <nav aria-label="Categories" className="flex flex-wrap gap-2">
            {SEO_CATEGORIES.map((c) => (
              <Link
                key={c.slug}
                href={`/category/${c.slug}`}
                className="rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/20"
              >
                {c.emoji} {c.nameEn}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 space-y-10">
        <section className="space-y-4">
          <h2 className="font-display text-xl font-extrabold text-[#031628] flex items-center gap-2">
            <Store className="h-5 w-5 text-[#FC8019]" />
            {directShops.length > 0
              ? `Partner Shops in ${loc.name} (${directShops.length})`
              : `Approved FissoFish Shops Serving Coimbatore (${publicShops.length})`}
          </h2>
          {directShops.length === 0 && (
            <p className="text-xs font-semibold text-slate-600">
              No shop is pinned directly inside {loc.name} yet — showing verified Coimbatore partner shops below. We never list fake local addresses.
            </p>
          )}
          {nearbyShops.length === 0 ? (
            <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 text-sm text-slate-600">
              Be the first verified shop in {loc.name} to list on FissoFish!{" "}
              <Link href="/partner/login" className="font-bold text-[#C2410C] underline">
                Register your shop →
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {nearbyShops.map((shop) => (
                <Link
                  key={shop.id}
                  href={`/shop/${encodeURIComponent(shop.slug)}`}
                  className="rounded-3xl bg-white p-4 ring-1 ring-slate-200 hover:ring-[#FC8019] shadow-xs space-y-3"
                >
                  <div className="relative h-40 w-full overflow-hidden rounded-2xl bg-slate-100">
                    <Image
                      src={shop.coverImage || "/images/seer-fish.webp"}
                      alt={shop.name}
                      fill
                      sizes="(max-width: 640px) 100vw, 360px"
                      unoptimized={isApiMediaUrl(shop.coverImage)}
                      className="object-cover"
                    />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-extrabold text-[#031628]">
                      {shop.name}
                    </h3>
                    <p className="text-xs font-semibold text-[#0F766E]">
                      {shop.area || shop.city || "Coimbatore"}
                    </p>
                    <p className="text-xs text-slate-600 line-clamp-2">{shop.tagline}</p>
                    <p className="text-[11px] font-bold text-slate-500">
                      {getShopCategoriesList(shop)
                        .map((c) => `${ITEM_CATEGORY_META[c].emoji} ${ITEM_CATEGORY_META[c].labelEn}`)
                        .join(" • ")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 space-y-3">
          <h2 className="font-display text-lg font-extrabold text-[#031628]">
            Other Coimbatore Areas
          </h2>
          <div className="flex flex-wrap gap-2">
            {COIMBATORE_LOCALITIES.filter((l) => l.slug !== loc.slug).map((other) => (
              <Link
                key={other.slug}
                href={`/coimbatore/${other.slug}`}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#0F2942] hover:bg-cyan-50"
              >
                <MapPin className="h-3 w-3 text-[#0F766E]" /> {other.name}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
