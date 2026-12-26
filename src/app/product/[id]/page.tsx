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
import { SeoPageViewTracker } from "@/components/seo/SeoPageViewTracker";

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
  const productLd = buildProductJsonLd(product, shop);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", url: `${LIVE_SITE_URL}/` },
    { name: shop.name, url: buildCanonicalShopUrl(shop) },
    { name: product.name, url: buildCanonicalProductUrl(product) },
  ]);

  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#0F2942] pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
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
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/shop/${encodeURIComponent(shop.slug)}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white px-4 text-sm font-extrabold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> Back to {shop.name}
          </Link>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-extrabold text-[#0F2942]">
            {catMeta.emoji} {catMeta.labelEn}
          </span>
        </div>

        <article className="grid gap-6 md:grid-cols-2 rounded-3xl bg-white p-5 sm:p-7 ring-1 ring-slate-200 shadow-sm">
          <div className="relative h-64 sm:h-80 w-full overflow-hidden rounded-2xl bg-slate-100">
            <Image
              src={product.imageUrl || "/images/seer-fish.webp"}
              alt={`${product.name} (${product.tamilName})`}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 420px"
              className="object-cover"
            />
          </div>

          <div className="space-y-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#031628]">
                {product.name}
              </h1>
              <p className="text-lg font-bold text-[#0F766E]">{product.tamilName}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-2xl font-extrabold text-[#0F2942]">
                ₹{display.price} / {display.unitEn}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                  product.inStock
                    ? "bg-emerald-100 text-emerald-900"
                    : "bg-rose-100 text-rose-900"
                }`}
              >
                {product.inStock ? "In Stock" : "Sold Out"}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {packs.map((pk) => (
                <span
                  key={pk.grams}
                  className="rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-xs font-extrabold text-[#0F2942]"
                >
                  {pk.label}: ₹{pk.price}
                </span>
              ))}
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {product.description || "Freshly cleaned and custom-cut to order."}
            </p>

            <div className="space-y-1">
              <p className="text-xs font-extrabold uppercase text-slate-500">Available Cuts</p>
              <div className="flex flex-wrap gap-1.5">
                {product.cutOptions.map((c) => (
                  <span
                    key={c}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-[#0F2942]"
                  >
                    {c}
                  </span>
                ))}
              </div>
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

            <Link
              href={`/shop/${encodeURIComponent(shop.slug)}`}
              className="inline-flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[#FC8019] px-5 text-base font-extrabold text-white shadow-md hover:bg-[#e56d0b]"
            >
              Order from {shop.name} →
            </Link>
          </div>
        </article>
      </div>
    </main>
  );
}
