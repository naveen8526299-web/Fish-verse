import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import { listMarketplaceCategories, listSubcategories } from "@/lib/categories-db";
import { getProductDisplayPrice } from "@/lib/cart-utils";
import { isApiMediaUrl, LIVE_SITE_URL } from "@/lib/marketplace-types";
import { buildBreadcrumbJsonLd, isShopPubliclyIndexable } from "@/lib/seo-config";
import { safeJsonLd } from "@/lib/security";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; sub: string }>;
}): Promise<Metadata> {
  const { slug, sub } = await params;
  const subs = await listSubcategories({ categorySlug: slug, includeDisabled: false }).catch(() => []);
  const match = subs.find((s) => s.slug === sub);
  if (!match) return { title: "Subcategory Not Found", robots: { index: false, follow: false } };
  const canonical = `${LIVE_SITE_URL}/category/${encodeURIComponent(slug)}/${encodeURIComponent(sub)}`;
  return {
    title: `${match.name_en} in Coimbatore | FissoFish`,
    description: match.description || `Browse fresh ${match.name_en.toLowerCase()} from local Coimbatore shops.`,
    alternates: { canonical },
  };
}

export default async function SubcategorySeoPage({
  params,
}: {
  params: Promise<{ slug: string; sub: string }>;
}) {
  const { slug, sub } = await params;
  const [cats, subs, state] = await Promise.all([
    listMarketplaceCategories({ includeDisabled: false, city: "coimbatore" }).catch(() => []),
    listSubcategories({ categorySlug: slug, includeDisabled: false }).catch(() => []),
    readCachedFullPublicMarketplace(),
  ]);
  const cat = cats.find((c) => c.slug === slug);
  const subRow = subs.find((s) => s.slug === sub);
  if (!cat || !subRow) notFound();

  const publicShops = state.shops.filter(isShopPubliclyIndexable);
  const shopMap = new Map(publicShops.map((s) => [s.id, s]));
  const tokens = `${subRow.name_en} ${subRow.slug}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !["and", "the", "with", "meat", "fresh", "pack"].includes(t));

  const products = state.products.filter((p) => {
    if (!shopMap.has(p.shopId)) return false;
    if (String(p.itemCategory || "fish") !== String(cat.item_category)) return false;
    if (tokens.length === 0) return true;
    const hay = `${p.name} ${p.tamilName || ""} ${p.description || ""} ${(p.cutOptions || []).join(" ")} ${p.waterType || ""}`.toLowerCase();
    return tokens.some((tok) => hay.includes(tok));
  });

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", url: `${LIVE_SITE_URL}/` },
    { name: cat.name_en, url: `${LIVE_SITE_URL}/category/${cat.slug}` },
    { name: subRow.name_en, url: `${LIVE_SITE_URL}/category/${cat.slug}/${subRow.slug}` },
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }} />
      <StorefrontHeader activePath={`/category/${cat.slug}`} />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#205651]">
          <Link href="/" className="hover:underline">Home</Link>
          <span>/</span>
          <Link href={`/category/${cat.slug}`} className="hover:underline">{cat.name_en}</Link>
          <span>/</span>
          <span className="text-[#102B2E]">{subRow.name_en}</span>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">{subRow.name_en}</h1>
            <p className="text-sm text-[#2E4649] mt-1">{subRow.description || cat.tagline_en}</p>
          </div>
          <Link
            href={`/category/${cat.slug}`}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white px-4 text-xs font-extrabold ring-1 ring-[#DCE3DD]"
          >
            <ArrowLeft className="h-4 w-4" /> All {cat.name_en}
          </Link>
        </div>

        {products.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#DCE3DD] space-y-3">
            <p className="text-sm font-bold">No items currently tagged under {subRow.name_en}.</p>
            <Link href={`/category/${cat.slug}`} className="inline-flex min-h-[42px] items-center rounded-xl bg-[#205651] px-4 text-xs font-extrabold text-white">
              Browse all {cat.name_en}
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => {
              const d = getProductDisplayPrice(p);
              return (
                <Link
                  key={p.id}
                  href={`/product/${encodeURIComponent(p.id)}`}
                  className="overflow-hidden rounded-3xl bg-white ring-1 ring-[#DCE3DD] hover:shadow-md flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-[#F8F7F2]">
                    <Image src={p.imageUrl || cat.image_url} alt={p.name} fill sizes="280px" unoptimized={isApiMediaUrl(p.imageUrl)} className="object-cover" />
                  </div>
                  <div className="p-3.5 space-y-1">
                    <p className="font-display text-sm font-extrabold line-clamp-1">{p.name}</p>
                    <p className="text-[11px] text-[#2E4649] truncate">{shopMap.get(p.shopId)?.name}</p>
                    <p className="font-mono text-sm font-extrabold text-[#205651]">₹{d.price}/{d.unitEn}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
      <StorefrontFooter />
    </div>
  );
}
