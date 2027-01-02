"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import QRCode from "qrcode";
import {
  CheckCircle2,
  Copy,
  Download,
  MapPin,
  QrCode,
  Share2,
  Star,
  Store,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getShopCategoriesList,
  isApiMediaUrl,
  ITEM_CATEGORY_META,
  LIVE_SITE_URL,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import { getProductDisplayPrice } from "@/lib/cart-utils";
import { resolveStoreTheme } from "@/lib/storefront-themes";
import type { ShopAdRow, ShopStorefrontThemeRow } from "@/lib/categories-db";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { PromotionalBannerGrid } from "@/components/ads/PromotionalBannerGrid";

export function ShopBrandBannerAndShare({
  shop,
  theme,
  products,
  reviewCount,
  avgRating,
  ads = [],
  collections = [],
  hideHeader = false,
}: {
  shop: MarketplaceShop;
  theme: ShopStorefrontThemeRow | null;
  products: MarketplaceProduct[];
  reviewCount: number;
  avgRating: number;
  ads?: ShopAdRow[];
  collections?: Array<{ id: string; title: string; description?: string | null; productIds: string[] }>;
  hideHeader?: boolean;
}) {
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const categories = getShopCategoriesList(shop);
  const published = theme?.is_published ? theme : null;
  const preset = resolveStoreTheme(published?.theme_slug, categories);

  const heroImage = published?.hero_image_url || shop.coverImage || preset.fallbackBanner;
  const logoImage = published?.logo_url || shop.coverImage || null;
  const headline = published?.hero_headline || preset.defaultHeadline;
  const subtitle = published?.hero_subtitle || shop.tagline || preset.defaultSubtitle;
  const shopUrl = `${LIVE_SITE_URL}/shop/${encodeURIComponent(shop.slug)}`;

  const featuredIds = published?.featured_product_ids || [];
  const featuredProducts =
    featuredIds.length > 0
      ? featuredIds
          .map((id) => products.find((p) => p.id === id && p.inStock))
          .filter((x): x is MarketplaceProduct => Boolean(x))
          .slice(0, 4)
      : products.filter((p) => p.inStock).slice(0, 4);

  const openQr = async () => {
    setQrOpen(true);
    if (!qrDataUrl) {
      try {
        const url = await QRCode.toDataURL(shopUrl, { width: 320, margin: 2 });
        setQrDataUrl(url);
      } catch {
        toast.error("Could not generate QR code.");
      }
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shopUrl);
      toast.success("Shop URL copied!");
    } catch {
      toast.info(shopUrl);
    }
  };

  const downloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `${shop.slug}-fissofish-qr.png`;
    a.click();
  };

  const waShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Order fresh from ${shop.name} on FissoFish: ${shopUrl}`
  )}`;

  return (
    <div className="w-full max-w-full overflow-x-hidden">
      {!hideHeader && <StorefrontHeader />}

      {published?.announcement_text && (
        <div
          className="text-center px-4 py-2 text-xs font-extrabold text-white"
          style={{ backgroundColor: preset.accentColor }}
        >
          {published.announcement_text}
        </div>
      )}

      {/* Branded Independent Shop Hero */}
      <section
        className="w-full text-white"
        style={{ background: preset.heroGradient }}
      >
        <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 space-y-5">
          <div className="grid gap-6 md:grid-cols-[1.2fr_1fr] items-center">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {logoImage ? (
                  <Image
                    src={logoImage}
                    alt={`${shop.name} logo`}
                    width={56}
                    height={56}
                    unoptimized={isApiMediaUrl(logoImage)}
                    className="h-14 w-14 rounded-2xl object-cover ring-2 ring-white/50 bg-white"
                  />
                ) : (
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30">
                    <Store className="h-7 w-7" />
                  </span>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight">
                      {shop.name}
                    </h1>
                    {shop.isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/25 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-100 ring-1 ring-emerald-300/40">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/85 flex flex-wrap items-center gap-2 mt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {shop.area || shop.city || "Coimbatore"}
                    </span>
                    {reviewCount > 0 && avgRating > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 font-mono font-bold">
                        <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                        {avgRating.toFixed(1)} ({reviewCount})
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <p className="font-display text-xl sm:text-2xl font-extrabold leading-snug text-white">
                {headline}
              </p>
              <p className="text-sm text-white/85 max-w-xl leading-relaxed">{subtitle}</p>

              {/* Enabled Categories Only */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {categories.map((cat) => (
                  <Link
                    key={cat}
                    href={`/category/${ITEM_CATEGORY_META[cat].slug}`}
                    className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/25 hover:bg-white/25"
                  >
                    {ITEM_CATEGORY_META[cat].emoji} {ITEM_CATEGORY_META[cat].labelEn}
                  </Link>
                ))}
              </div>

              {/* Direct Share & QR Controls */}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void openQr()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white px-4 text-xs font-extrabold text-[#102B2E] shadow cursor-pointer"
                >
                  <QrCode className="h-4 w-4" /> Shop QR Code
                </button>
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white/15 px-4 text-xs font-extrabold text-white ring-1 ring-white/30 hover:bg-white/25 cursor-pointer"
                >
                  <Copy className="h-4 w-4" /> Copy URL
                </button>
                <a
                  href={waShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 text-xs font-extrabold text-white hover:bg-emerald-500"
                >
                  <Share2 className="h-4 w-4" /> Share WhatsApp
                </a>
              </div>
            </div>

            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl shadow-2xl ring-2 ring-white/25">
              <Image
                src={heroImage}
                alt={shop.name}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 480px"
                unoptimized={isApiMediaUrl(heroImage)}
                className="object-cover"
              />
            </div>
          </div>

          {/* Shop Featured Highlights */}
          {featuredProducts.length > 0 && (
            <div className="pt-2 border-t border-white/15 space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/80">
                Featured from {shop.name}
              </p>
              <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
                {featuredProducts.map((fp) => {
                  const d = getProductDisplayPrice(fp);
                  return (
                    <Link
                      key={fp.id}
                      href={`/product/${encodeURIComponent(fp.id)}`}
                      className="rounded-2xl bg-white/12 p-2.5 ring-1 ring-white/20 hover:bg-white/20 transition flex items-center gap-2.5"
                    >
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white">
                        <Image
                          src={fp.imageUrl || preset.fallbackBanner}
                          alt={fp.name}
                          fill
                          sizes="48px"
                          unoptimized={isApiMediaUrl(fp.imageUrl || preset.fallbackBanner)}
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-white truncate">{fp.name}</p>
                        <p className="font-mono text-[11px] text-white/85">₹{d.price}/{d.unitEn}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Shop-Specific Active Promotional Banners */}
      {ads.length > 0 && (
        <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
          <PromotionalBannerGrid ads={ads} variant="shop" maxItems={2} />
        </div>
      )}

      {/* Partner-Curated Public Shop Collections */}
      {collections.length > 0 && (
        <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 space-y-4">
          {collections.map((col) => {
            const items = col.productIds
              .map((pid) => products.find((p) => p.id === pid && p.inStock))
              .filter((x): x is MarketplaceProduct => Boolean(x))
              .slice(0, 4);
            if (items.length === 0) return null;
            return (
              <section key={col.id} className="space-y-2.5">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#102B2E]">{col.title}</h2>
                  {col.description && <p className="text-xs text-[#2E4649]">{col.description}</p>}
                </div>
                <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
                  {items.map((item) => {
                    const d = getProductDisplayPrice(item);
                    return (
                      <Link
                        key={`${col.id}-${item.id}`}
                        href={`/product/${encodeURIComponent(item.id)}`}
                        className="rounded-2xl bg-white p-3 ring-1 ring-[#DCE3DD] hover:ring-[#205651] flex items-center gap-2.5"
                      >
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#F8F7F2]">
                          <Image src={item.imageUrl || preset.fallbackBanner} alt={item.name} fill sizes="48px" unoptimized={isApiMediaUrl(item.imageUrl)} className="object-cover" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#102B2E] truncate">{item.name}</p>
                          <p className="font-mono text-[11px] text-[#205651]">₹{d.price}/{d.unitEn}</p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* QR Code Modal */}
      {qrOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${shop.name} QR Code`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center text-[#102B2E] shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold">{shop.name}</h2>
              <button
                type="button"
                aria-label="Close QR dialog"
                onClick={() => setQrOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for ${shop.name}`}
                className="mx-auto h-56 w-56 rounded-2xl ring-1 ring-[#DCE3DD]"
              />
            ) : (
              <div className="mx-auto h-56 w-56 rounded-2xl bg-slate-100 flex items-center justify-center text-xs text-slate-500">
                Generating QR...
              </div>
            )}
            <p className="font-mono text-[11px] text-slate-600 break-all">{shopUrl}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={downloadQr}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#205651] text-xs font-extrabold text-white cursor-pointer"
              >
                <Download className="h-4 w-4" /> Download PNG
              </button>
              <a
                href={waShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-extrabold text-white"
              >
                <Share2 className="h-4 w-4" /> WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
