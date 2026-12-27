import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Store, CheckCircle2 } from "lucide-react";
import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import { ITEM_CATEGORY_META, LIVE_SITE_URL } from "@/lib/marketplace-types";
import {
  buildBreadcrumbJsonLd,
  buildCanonicalProductUrl,
  buildCanonicalShopUrl,
  buildProductJsonLd,
  isShopPubliclyIndexable,
} from "@/lib/seo-config";
import { getProductDisplayPrice, getProductEnabledPacks } from "@/lib/cart-utils";
import { computeShopAvailability } from "@/lib/shop-availability";
import { SeoPageViewTracker } from "@/components/seo/SeoPageViewTracker";
import { ProductActionsClient } from "@/components/seo/ProductActionsClient";
import { safeJsonLd } from "@/lib/security";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const state = await readCachedFullPublicMarketplace();
  const product = state.products.find((p) => p.id === id);
  const shop = product ? state.shops.find((s) => s.id === product.shopId) : undefined;
  if (!product || !shop || !isShopPubliclyIndexable(shop)) {
    return { title: "Product Not Found" };
  }
  const display = getProductDisplayPrice(product);
  const canonical = buildCanonicalProductUrl(product);
  return {
    title: `${product.name} (${product.tamilName}) — ₹${display.price}/${display.unitEn} at ${shop.name}`,
    description: `${product.description || `Fresh ${product.name}`} Sold by ${shop.name} in ${shop.area || "Coimbatore"}. Live availability, custom cuts & pack sizes.`,
    alternates: { canonical },
    openGraph: {
      title: `${product.name} — ₹${display.price}/${display.unitEn} | ${shop.name}`,
      description: product.description,
      url: canonical,
      images: product.imageUrl ? [{ url: product.imageUrl }] : undefined,
    },
  };
}

export default async function ProductSeoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const state = await readCachedFullPublicMarketplace();
  const product = state.products.find((p) => p.id === id);
  const shop = product ? state.shops.find((s) => s.id === product.shopId) : undefined;
  if (!product || !shop || !isShopPubliclyIndexable(shop)) notFound();

  const catMeta = ITEM_CATEGORY_META[product.itemCategory || "fish"];
  const display = getProductDisplayPrice(product);
  const packs = getProductEnabledPacks(product);
  const shopReviews = state.reviews.filter((r) => r.shopId === shop.id);
  const shopAvail = computeShopAvailability(shop, new Date());
  const allowClosedPreorder =
    shop.allowTomorrowPreorder !== false && shop.allowPreorderWhenClosed !== false;
  const openAlt = !shopAvail.isOpen
    ? state.shops.find(
        (s) =>
          s.id !== shop.id &&
          isShopPubliclyIndexable(s) &&
          computeShopAvailability(s, new Date()).isOpen
      )
    : undefined;
  const productLd = buildProductJsonLd(product, shop);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", url: `${LIVE_SITE_URL}/` },
    { name: shop.name, url: buildCanonicalShopUrl(shop) },
    { name: product.name, url: buildCanonicalProductUrl(product) },
  ]);

  return (
    <main className="min-h-screen bg-[#FAF8F5] text-[#14283F] pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(productLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }}
      />
      <SeoPageViewTracker
        mode="product"
        shopId={shop.id}
        productId={product.id}
        productName={product.name}
        productCategory={product.itemCategory || "fish"}
        price={display.price}
        shopName={shop.name}
      />
      <div className="mx-auto max-w-4xl px-4 py-4 sm:py-6 sm:px-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/shop/${encodeURIComponent(shop.slug)}`}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-white px-4 text-sm font-extrabold text-[#14283F] ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> {shop.name}
          </Link>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#14283F] ring-1 ring-slate-200">
            {catMeta.emoji} {catMeta.labelEn}
          </span>
        </div>

        <article className="grid gap-4 sm:gap-6 md:grid-cols-[290px_1fr] rounded-3xl bg-white p-4 sm:p-6 ring-1 ring-[#EAE4DC] shadow-sm">
          <div className="relative h-48 sm:h-64 md:h-[270px] w-full overflow-hidden rounded-2xl bg-[#FAF8F5]">
            <Image
              src={product.imageUrl || "/images/seer-fish.webp"}
              alt={`${product.name} (${product.tamilName})`}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 290px"
              className={`object-cover ${!product.inStock || !shopAvail.isOpen ? "grayscale opacity-75" : ""}`}
            />
          </div>

          <div className="space-y-3">
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#14283F] leading-tight">
                {product.name}
              </h1>
              <p className="text-base font-bold text-[#16865B]">{product.tamilName}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-2xl font-extrabold text-[#14283F]">
                ₹{display.price} / {display.unitEn}
              </span>
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-extrabold ${
                  !product.inStock
                    ? "bg-rose-100 text-rose-900"
                    : !shopAvail.isOpen
                    ? "bg-amber-100 text-amber-950"
                    : "bg-emerald-100 text-[#16865B]"
                }`}
              >
                {!product.inStock
                  ? "Sold Out"
                  : !shopAvail.isOpen
                  ? "Currently Closed"
                  : "Open • In Stock"}
              </span>
            </div>

            <ProductActionsClient
              productId={product.id}
              productName={product.name}
              category={product.itemCategory || "fish"}
              shopId={shop.id}
              shopSlug={shop.slug}
              shopName={shop.name}
              inStock={product.inStock}
              shopIsOpen={shopAvail.isOpen}
              nextOpenLabel={shopAvail.nextOpenLabel}
              allowClosedPreorder={allowClosedPreorder}
              openAlternativeShop={openAlt ? { slug: openAlt.slug, name: openAlt.name } : null}
              cleanedYieldPct={product.cleanedYieldPct}
              packs={packs}
              cutOptions={product.cutOptions}
            />

            <p className="text-xs text-slate-600 leading-relaxed pt-1">
              {product.description || "Freshly cleaned and custom-cut to order."}
            </p>

            <div className="rounded-2xl bg-sky-50/80 p-3.5 ring-1 ring-sky-200 text-xs text-sky-950 space-y-1">
              <p className="font-extrabold">Freshness, Storage &amp; Handling</p>
              <p>
                Chilled hygienic packing prepared after order confirmation. Refrigerate at 0–4°C upon arrival and cook within 24 hours for best freshness.
              </p>
            </div>

            <div className="rounded-2xl bg-[#F8FAFC] p-3.5 ring-1 ring-slate-200 text-xs space-y-1">
              <p className="font-extrabold text-[#031628] flex items-center gap-1.5">
                <Store className="h-4 w-4 text-[#FC8019]" /> {shop.name}
                {shop.isVerified && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
              </p>
              <p className="text-slate-600 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#0F766E]" />
                {shop.address || shop.area || "Coimbatore"}
              </p>
              <p className="text-slate-600 pt-1 border-t border-slate-200/80">
                {shop.deliveryEnabled !== false
                  ? `Local delivery from ₹${Math.max(0, Number(shop.deliveryBaseFee || 0))} (same-day / pre-order slot) • Self-pickup available`
                  : "Shop self-pickup available"}
                {" • "}
                <Link href="/refund-policy" className="font-bold text-[#031628] underline">
                  Perishable refund policy
                </Link>
              </p>
            </div>
          </div>
        </article>

        {/* Real Customer Reviews Only (Zero Fake Reviews) */}
        <section className="rounded-3xl bg-white p-5 sm:p-6 ring-1 ring-slate-200 space-y-3">
          <h2 className="font-display text-lg font-extrabold text-[#031628]">
            Verified Customer Reviews for {shop.name} ({shopReviews.length})
          </h2>
          {shopReviews.length === 0 ? (
            <p className="text-sm text-slate-600">
              No customer reviews submitted yet. Be the first to review after placing an order.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {shopReviews.slice(0, 6).map((rev) => (
                <div key={rev.id} className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[#031628]">{rev.customerName}</span>
                    <span className="font-mono font-bold text-emerald-700">★ {rev.rating}/5</span>
                  </div>
                  <p className="text-slate-700">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
