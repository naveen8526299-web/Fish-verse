import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Store, CheckCircle2 } from "lucide-react";
import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import { isApiMediaUrl, ITEM_CATEGORY_META, LIVE_SITE_URL } from "@/lib/marketplace-types";
import {
  buildBreadcrumbJsonLd,
  buildCanonicalProductUrl,
  buildCanonicalShopUrl,
  buildProductJsonLd,
  isShopPubliclyIndexable,
} from "@/lib/seo-config";
import { getProductDisplayPrice, getProductEnabledPacks } from "@/lib/cart-utils";
import { calculateEarnPoints, getLoyaltyRules } from "@/lib/loyalty-db";
import { ensureCommerceV3Schema } from "@/lib/commerce-v3-db";
import { getAdminSql } from "@/lib/admin-db";
import { SeoPageViewTracker } from "@/components/seo/SeoPageViewTracker";
import { ProductActionsClient } from "@/components/seo/ProductActionsClient";
import { ProductGalleryClient } from "@/components/seo/ProductGalleryClient";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";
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
  const [state, loyaltyRules] = await Promise.all([
    readCachedFullPublicMarketplace(),
    getLoyaltyRules(),
  ]);
  const product = state.products.find((p) => p.id === id);
  const shop = product ? state.shops.find((s) => s.id === product.shopId) : undefined;
  if (!product || !shop || !isShopPubliclyIndexable(shop)) notFound();

  const catMeta = ITEM_CATEGORY_META[product.itemCategory || "fish"];
  const display = getProductDisplayPrice(product);
  const basePacks = getProductEnabledPacks(product);

  // Pull real relational media, variants & customisation options if saved by Partner
  let extraImages: Array<{ url: string; alt: string }> = [];
  let dbVariants: Array<{ grams: number; label: string; price: number; inStock: boolean }> = [];
  let dbCustomOptions: Array<{
    id: string;
    groupName: string;
    optionLabel: string;
    extraChargeInr: number;
    isDefault: boolean;
    inStock: boolean;
  }> = [];
  try {
    await ensureCommerceV3Schema();
    const sql = getAdminSql();
    const [mediaRows, varRows, optRows] = await Promise.all([
      sql`SELECT image_url, alt_text FROM product_media WHERE product_id = ${product.id} ORDER BY is_primary DESC, sort_order ASC LIMIT 8`,
      sql`SELECT label, weight_grams, price_inr, in_stock FROM product_variants WHERE product_id = ${product.id} ORDER BY sort_order ASC LIMIT 12`,
      sql`SELECT id, group_name, option_label, extra_charge_inr, is_default, in_stock FROM product_customisation_options WHERE product_id = ${product.id} ORDER BY group_name ASC, sort_order ASC LIMIT 24`,
    ]);
    extraImages = (mediaRows as Array<{ image_url: string; alt_text?: string }>).map((m) => ({
      url: String(m.image_url),
      alt: String(m.alt_text || product.name),
    }));
    dbVariants = (varRows as Array<{ label: string; weight_grams?: number; price_inr: number; in_stock?: boolean }>)
      .filter((v) => Number(v.price_inr) > 0)
      .map((v) => ({
        grams: Number(v.weight_grams || 500),
        label: String(v.label),
        price: Math.round(Number(v.price_inr)),
        inStock: v.in_stock !== false,
      }));
    dbCustomOptions = (
      optRows as Array<{
        id: string;
        group_name: string;
        option_label: string;
        extra_charge_inr: number;
        is_default?: boolean;
        in_stock?: boolean;
      }>
    ).map((o) => ({
      id: String(o.id),
      groupName: String(o.group_name),
      optionLabel: String(o.option_label),
      extraChargeInr: Math.max(0, Math.round(Number(o.extra_charge_inr || 0))),
      isDefault: Boolean(o.is_default),
      inStock: o.in_stock !== false,
    }));
  } catch {
    // Gracefully fall back to product.imageUrl & basePacks
  }

  const galleryImages = [
    ...(product.imageUrl ? [{ url: product.imageUrl, alt: `${product.name} (${product.tamilName})` }] : []),
    ...extraImages.filter((e) => e.url !== product.imageUrl),
  ];
  const packs = dbVariants.length > 0 ? dbVariants : basePacks;

  const shopReviews = state.reviews.filter((r) => r.shopId === shop.id);
  const moreFromShop = state.products
    .filter((p) => p.id !== product.id && p.shopId === shop.id && p.inStock)
    .slice(0, 4);
  const relatedProducts = state.products
    .filter(
      (p) =>
        p.id !== product.id &&
        p.shopId !== shop.id &&
        (p.itemCategory || "fish") === (product.itemCategory || "fish") &&
        p.inStock
    )
    .slice(0, 4);
  const fallbackRelated =
    relatedProducts.length > 0
      ? relatedProducts
      : state.products
          .filter(
            (p) =>
              p.id !== product.id &&
              (p.itemCategory || "fish") === (product.itemCategory || "fish") &&
              p.inStock
          )
          .slice(0, 4);
  const productLd = buildProductJsonLd(product, shop);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", url: `${LIVE_SITE_URL}/` },
    { name: catMeta.labelEn, url: `${LIVE_SITE_URL}/category/${catMeta.slug}` },
    { name: shop.name, url: buildCanonicalShopUrl(shop) },
    { name: product.name, url: buildCanonicalProductUrl(product) },
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <StorefrontHeader activePath={`/category/${catMeta.slug}`} />
      <main className="flex-1 pb-12">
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

        <article className="grid gap-6 md:grid-cols-2 rounded-3xl bg-white p-5 sm:p-7 ring-1 ring-[#DCE3DD] shadow-sm">
          <ProductGalleryClient images={galleryImages} />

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
              {loyaltyRules.enabled && (
                <Link
                  href="/rewards"
                  className="inline-flex min-h-[44px] items-center rounded-full bg-[#E7EFE9] px-3.5 py-1 text-xs font-bold text-[#205651] hover:underline"
                >
                  Earn ~{calculateEarnPoints({ orderSubtotal: display.price, rules: loyaltyRules })} Rewards pts
                </Link>
              )}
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

            <ProductActionsClient
              product={product}
              productId={product.id}
              productName={product.name}
              category={product.itemCategory || "fish"}
              shopId={shop.id}
              shopSlug={shop.slug}
              shopName={shop.name}
              inStock={product.inStock}
              packs={packs}
              cutOptions={product.cutOptions}
              customisationOptions={dbCustomOptions}
            />

            <div className="rounded-2xl bg-sky-50/80 p-3.5 ring-1 ring-sky-200 text-xs text-sky-950 space-y-1">
              <p className="font-extrabold">Storage &amp; Seller Handling Notes</p>
              {product.caughtTimeNote && (
                <p className="font-semibold text-[#102B2E]">
                  Seller note: {product.caughtTimeNote}
                  {product.catchOrigin ? ` • Source: ${product.catchOrigin}` : ""}
                </p>
              )}
              <p>
                Refrigerate at 0–4°C upon arrival and cook promptly for best quality. Ask the seller directly for batch catch timing if needed.
              </p>
            </div>

            <div className="rounded-2xl bg-[#F8F7F2] p-3.5 ring-1 ring-[#DCE3DD] text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-extrabold text-[#102B2E] flex items-center gap-2">
                  {shop.coverImage && (
                    <Image
                      src={shop.coverImage}
                      alt={shop.name}
                      width={28}
                      height={28}
                      unoptimized={isApiMediaUrl(shop.coverImage)}
                      className="h-7 w-7 rounded-lg object-cover ring-1 ring-[#DCE3DD]"
                    />
                  )}
                  <Store className="h-4 w-4 text-[#205651]" /> {shop.name}
                  {shop.isVerified && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                </p>
                {shopReviews.length > 0 && shop.rating > 0 && (
                  <span className="rounded-full bg-[#205651] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-white">
                    ★ {shop.rating.toFixed(1)} ({shopReviews.length})
                  </span>
                )}
              </div>
              <p className="text-slate-600 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#0F766E]" />
                {shop.address || shop.area || "Coimbatore"}
              </p>
              <p className="text-slate-600 pt-1 border-t border-slate-200/80">
                {shop.deliveryEnabled !== false
                  ? `Local delivery from ₹${Math.max(0, Number(shop.deliveryBaseFee || 0))} (same-day / pre-order slot) • Self-pickup available`
                  : "Shop self-pickup available"}
                {" • "}
                <Link href="/refund-policy" className="inline-flex min-h-[44px] items-center font-bold text-[#031628] underline">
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
        {/* More From This Shop */}
        {moreFromShop.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-[#102B2E]">
                More from {shop.name}
              </h2>
              <Link
                href={`/shop/${encodeURIComponent(shop.slug)}`}
                className="text-xs font-extrabold text-[#205651] hover:underline"
              >
                Visit Storefront →
              </Link>
            </div>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
              {moreFromShop.map((rp) => {
                const rd = getProductDisplayPrice(rp);
                return (
                  <Link
                    key={`shop-${rp.id}`}
                    href={`/product/${encodeURIComponent(rp.id)}`}
                    className="rounded-2xl bg-white overflow-hidden ring-1 ring-[#DCE3DD] hover:ring-[#205651] transition flex flex-col"
                  >
                    <div className="relative h-28 w-full bg-[#E7EFE9]/50">
                      <Image
                        src={rp.imageUrl || catMeta.imageUrl}
                        alt={rp.name}
                        fill
                        sizes="200px"
                        unoptimized={isApiMediaUrl(rp.imageUrl || catMeta.imageUrl)}
                        className="object-cover"
                      />
                    </div>
                    <div className="p-3">
                      <p className="font-display text-sm font-extrabold line-clamp-1">{rp.name}</p>
                      <p className="font-mono text-xs font-bold text-[#205651]">
                        ₹{rd.price}/{rd.unitEn}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Similar Products in Category (Real DB Items Only) */}
        {fallbackRelated.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-[#102B2E]">
                Similar {catMeta.labelEn}
              </h2>
              <Link
                href={`/category/${catMeta.slug}`}
                className="text-xs font-extrabold text-[#205651] hover:underline"
              >
                View All →
              </Link>
            </div>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
              {fallbackRelated.map((rp) => {
                const rd = getProductDisplayPrice(rp);
                return (
                  <Link
                    key={rp.id}
                    href={`/product/${encodeURIComponent(rp.id)}`}
                    className="rounded-2xl bg-white overflow-hidden ring-1 ring-[#DCE3DD] hover:ring-[#205651] transition flex flex-col"
                  >
                    <div className="relative h-28 w-full bg-[#E7EFE9]/50">
                      <Image
                        src={rp.imageUrl || catMeta.imageUrl}
                        alt={rp.name}
                        fill
                        sizes="200px"
                        unoptimized={isApiMediaUrl(rp.imageUrl || catMeta.imageUrl)}
                        className="object-cover"
                      />
                    </div>
                    <div className="p-3">
                      <p className="font-display text-sm font-extrabold line-clamp-1">{rp.name}</p>
                      <p className="font-mono text-xs font-bold text-[#205651]">
                        ₹{rd.price}/{rd.unitEn}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Related Collections */}
        <section className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] space-y-2.5">
          <h2 className="font-display text-sm font-extrabold text-[#102B2E]">
            Related Fresh Collections
          </h2>
          <div className="flex flex-wrap gap-2">
            {[
              { href: "/category/fish", label: "Fish & Seafood" },
              { href: "/category/chicken", label: "Chicken & Naatu Kozhi" },
              { href: "/category/mutton", label: "Goat & Mutton" },
              { href: "/category/eggs", label: "Farm & Country Eggs" },
            ].map((col) => (
              <Link
                key={col.href}
                href={col.href}
                className="inline-flex min-h-[40px] items-center rounded-full bg-[#E7EFE9] px-4 text-xs font-extrabold text-[#102B2E] hover:bg-[#d8e5dc]"
              >
                {col.label} →
              </Link>
            ))}
          </div>
        </section>
      </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
