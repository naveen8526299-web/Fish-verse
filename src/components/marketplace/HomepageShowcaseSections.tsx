"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CheckCircle2, ShieldCheck, Truck } from "lucide-react";
import { getProductDisplayPrice } from "@/lib/cart-utils";
import type { AppLang } from "@/lib/i18n";
import {
  isApiMediaUrl,
  type MarketplaceOffer,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import type { ShopAdRow } from "@/lib/categories-db";
import { PromotionalBannerGrid } from "@/components/ads/PromotionalBannerGrid";
import { rankSmartRecommendations } from "@/lib/intelligence-engine";

interface CategoryBandConfig {
  slug: string;
  itemCategory: string;
  titleEn: string;
  titleTa: string;
  subEn: string;
  subTa: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
  fallbackImg: string;
}

const BANDS: CategoryBandConfig[] = [
  {
    slug: "fish",
    itemCategory: "fish",
    titleEn: "Featured Fish & Seafood",
    titleTa: "சிறப்பு மீன் & கடல் உணவுகள்",
    subEn: "Cleaned dam & sea catch cut fresh to order.",
    subTa: "சுத்தம் செய்யப்பட்ட ஆற்று & கடல் மீன்கள்.",
    accent: "#0C4A6E",
    badgeBg: "#E0F2FE",
    badgeText: "#0C4A6E",
    fallbackImg: "/images/seer-fish.webp",
  },
  {
    slug: "chicken",
    itemCategory: "chicken",
    titleEn: "Featured Chicken",
    titleTa: "சிறப்பு சிக்கன் & நாட்டுக்கோழி",
    subEn: "Curry cuts, boneless, breast & biryani specials.",
    subTa: "குழம்பு கட், போன்லெஸ் & நாட்டுக்கோழி.",
    accent: "#9A3412",
    badgeBg: "#FFEDD5",
    badgeText: "#9A3412",
    fallbackImg: "/images/cat-chicken.webp",
  },
  {
    slug: "mutton",
    itemCategory: "mutton",
    titleEn: "Featured Goat & Mutton",
    titleTa: "சிறப்பு ஆட்டுக்கறி / மட்டன்",
    subEn: "Tender curry cuts, chops, keema & soup bones.",
    subTa: "குழம்பு கட், சாப்ஸ் & சூப் எலும்பு.",
    accent: "#881337",
    badgeBg: "#FFE4E6",
    badgeText: "#881337",
    fallbackImg: "/images/cat-mutton.webp",
  },
  {
    slug: "eggs",
    itemCategory: "eggs_marinades",
    titleEn: "Featured Eggs & More",
    titleTa: "முட்டை & மசாலா வகைகள்",
    subEn: "Country eggs, farm packs & ready-to-cook essentials.",
    subTa: "நாட்டுக்கோழி முட்டை & மசாலா பேக்குகள்.",
    accent: "#166534",
    badgeBg: "#DCFCE7",
    badgeText: "#166534",
    fallbackImg: "/images/cat-eggs.webp",
  },
];

export function HomepageShowcaseSections({
  lang,
  shops,
  products,
  ads = [],
  offers = [],
}: {
  lang: AppLang;
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
  ads?: ShopAdRow[];
  offers?: MarketplaceOffer[];
}) {
  const activeShopMap = new Map(
    shops.filter((s) => s.status === "active" && !s.isDemo).map((s) => [s.id, s])
  );
  const liveProducts = products.filter((p) => activeShopMap.has(p.shopId));

  const popularProducts = liveProducts
    .filter((p) => p.inStock)
    .slice(0, 4);

  const popularIds = new Set(popularProducts.map((p) => p.id));
  const activeIdSet = new Set(activeShopMap.keys());
  const recRanked = rankSmartRecommendations(liveProducts, activeIdSet, {
    excludeIds: popularIds,
    limit: 4,
  });
  const freshlyListed = recRanked
    .map((r) => liveProducts.find((lp) => lp.id === r.id))
    .filter((x): x is MarketplaceProduct => Boolean(x));

  const homepageStripAds = ads.filter(
    (a) => a.placement === "offer_strip" || a.placement === "featured_shop" || a.placement === "sponsored_product"
  );
  const activeOfferCount = offers.filter((o) => o.active).length;

  return (
    <div className="space-y-10">
      {/* Live Campaigns & Category Promotions (real DB only, uncluttered) */}
      {homepageStripAds.length > 0 && (
        <PromotionalBannerGrid
          ads={homepageStripAds}
          title={lang === "ta" ? "சிறப்பு பிரச்சாரங்கள் & சலுகைகள்" : "Featured Campaigns & Weekend Specials"}
          subtitle={
            activeOfferCount > 0
              ? `Approved platform & local shop campaigns • ${activeOfferCount} active bill offer${activeOfferCount === 1 ? "" : "s"}`
              : "Approved campaigns from FissoFish & local Coimbatore shops."
          }
          variant="featured"
          maxItems={3}
        />
      )}
      {/* Category-by-Category Curated Previews (max 4 per band + View All → dedicated page) */}
      {BANDS.map((band) => {
        const items = liveProducts
          .filter((p) => String(p.itemCategory || "fish") === band.itemCategory)
          .sort((a, b) => Number(b.inStock) - Number(a.inStock))
          .slice(0, 4);

        return (
          <section key={band.slug} className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <span
                  className="inline-block rounded-full px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider"
                  style={{ backgroundColor: band.badgeBg, color: band.badgeText }}
                >
                  {band.slug === "eggs" ? "Daily Pantry" : band.slug}
                </span>
                <h2 className="mt-1.5 font-display text-xl sm:text-2xl font-extrabold text-[#102B2E]">
                  {lang === "ta" ? band.titleTa : band.titleEn}
                </h2>
                <p className="text-xs sm:text-sm text-[#2E4649]">
                  {lang === "ta" ? band.subTa : band.subEn}
                </p>
              </div>
              <Link
                href={`/category/${band.slug}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-extrabold text-white shadow-xs transition hover:opacity-90"
                style={{ backgroundColor: band.accent }}
              >
                {lang === "ta" ? "அனைத்தும் பார்க்க" : "View All"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {items.length === 0 ? (
              <Link
                href={`/category/${band.slug}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] hover:ring-[#205651] transition"
              >
                <div className="flex items-center gap-4">
                  <div className="relative h-16 w-20 overflow-hidden rounded-2xl bg-[#F8F7F2] shrink-0">
                    <Image
                      src={band.fallbackImg}
                      alt={band.titleEn}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <p className="font-display text-base font-extrabold text-[#102B2E]">
                      {lang === "ta"
                        ? `${band.titleTa} — புதிய கடைகள் இணைகின்றன`
                        : `Explore ${band.titleEn}`}
                    </p>
                    <p className="text-xs text-[#2E4649]">
                      {lang === "ta"
                        ? "விரிவான பிரிவுப் பக்கத்தைத் திறக்க தட்டவும்."
                        : "Visit the dedicated category page to browse shops & upcoming stock."}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-extrabold" style={{ color: band.accent }}>
                  Open Page →
                </span>
              </Link>
            ) : (
              <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
                {items.map((product) => {
                  const shop = activeShopMap.get(product.shopId);
                  const display = getProductDisplayPrice(product);
                  return (
                    <Link
                      key={product.id}
                      href={`/product/${encodeURIComponent(product.id)}`}
                      className="group overflow-hidden rounded-3xl bg-white ring-1 ring-[#DCE3DD] shadow-xs hover:shadow-md hover:-translate-y-0.5 transition flex flex-col"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F8F7F2]">
                        <Image
                          src={product.imageUrl || band.fallbackImg}
                          alt={`${product.name} (${product.tamilName || ""})`}
                          fill
                          sizes="(max-width: 640px) 50vw, 280px"
                          unoptimized={isApiMediaUrl(product.imageUrl || band.fallbackImg)}
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        {!product.inStock && (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-[11px] font-extrabold text-white">
                            SOLD OUT
                          </span>
                        )}
                      </div>
                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <h3 className="font-display text-sm sm:text-base font-extrabold text-[#102B2E] line-clamp-1">
                            {product.name}
                          </h3>
                          <p className="text-xs font-semibold line-clamp-1" style={{ color: band.accent }}>
                            {product.tamilName}
                          </p>
                          <p className="text-[11px] text-[#2E4649] line-clamp-1 mt-0.5">
                            {shop?.name || "Verified Partner"}
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#E7EFE9]">
                          <span className="font-mono text-sm font-extrabold text-[#102B2E]">
                            ₹{display.price}
                            <span className="text-[11px] font-normal text-[#2E4649]">
                              /{display.unitEn}
                            </span>
                          </span>
                          <span
                            className="text-[11px] font-extrabold"
                            style={{ color: band.accent }}
                          >
                            View →
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}

      {/* Popular Right Now (Limited Real In-Stock Preview) */}
      {popularProducts.length > 0 && (
        <section className="rounded-3xl bg-[#E7EFE9]/60 p-5 sm:p-7 ring-1 ring-[#DCE3DD] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#102B2E]">
                {lang === "ta" ? "இன்று கிடைக்கும் பிரபலமானவை" : "Popular & Available Now"}
              </h2>
              <p className="text-xs text-[#2E4649]">
                {lang === "ta"
                  ? "நேரடி கையிருப்பில் உள்ள பொருட்கள் — தட்டி விவரம் காண்க."
                  : "Live in-stock picks from Coimbatore partner shops."}
              </p>
            </div>
            <Link
              href="/category/fish"
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#102B2E] px-4 text-xs font-extrabold text-white"
            >
              Browse All →
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {popularProducts.map((p) => {
              const display = getProductDisplayPrice(p);
              const shop = activeShopMap.get(p.shopId);
              return (
                <Link
                  key={`pop-${p.id}`}
                  href={`/product/${encodeURIComponent(p.id)}`}
                  className="rounded-2xl bg-white p-3 ring-1 ring-[#DCE3DD] flex items-center gap-3 hover:ring-[#205651] transition"
                >
                  <div className="relative h-14 w-14 overflow-hidden rounded-xl bg-[#F8F7F2] shrink-0">
                    <Image
                      src={p.imageUrl || "/images/seer-fish.webp"}
                      alt={p.name}
                      fill
                      sizes="56px"
                      unoptimized={isApiMediaUrl(p.imageUrl)}
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-extrabold text-[#102B2E] truncate">
                      {p.name}
                    </p>
                    <p className="text-[11px] text-[#2E4649] truncate">{shop?.name}</p>
                    <p className="font-mono text-xs font-extrabold text-[#205651]">
                      ₹{display.price} / {display.unitEn}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* More Real In-Stock Products (no duplicate cards with Popular) */}
      {freshlyListed.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#102B2E]">
              {lang === "ta" ? "உங்களுக்கான பரிந்துரைகள்" : "Recommended for You"}
            </h2>
            <p className="text-xs text-[#2E4649]">
              {lang === "ta"
                ? "நேரடி கையிருப்பு மற்றும் பல பிரிவுகளில் இருந்து தேர்வு."
                : "Category-diverse live in-stock picks from active Coimbatore shops."}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {freshlyListed.map((p) => {
              const display = getProductDisplayPrice(p);
              const shop = activeShopMap.get(p.shopId);
              return (
                <Link
                  key={`new-${p.id}`}
                  href={`/product/${encodeURIComponent(p.id)}`}
                  className="rounded-2xl bg-white p-3 ring-1 ring-[#DCE3DD] flex items-center gap-3 hover:ring-[#205651] transition"
                >
                  <div className="relative h-14 w-14 overflow-hidden rounded-xl bg-[#F8F7F2] shrink-0">
                    <Image
                      src={p.imageUrl || "/images/seer-fish.webp"}
                      alt={p.name}
                      fill
                      sizes="56px"
                      unoptimized={isApiMediaUrl(p.imageUrl)}
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-extrabold text-[#102B2E] truncate">
                      {p.name}
                    </p>
                    <p className="text-[11px] text-[#2E4649] truncate">{shop?.name}</p>
                    <p className="font-mono text-xs font-extrabold text-[#205651]">
                      ₹{display.price} / {display.unitEn}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Why Choose FissoFish */}
      <section className="space-y-4">
        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#102B2E]">
          {lang === "ta" ? "ஏன் FissoFish?" : "Why Choose FissoFish"}
        </h2>
        <div className="grid gap-3.5 sm:grid-cols-3">
          {[
            {
              icon: CheckCircle2,
              title: lang === "ta" ? "ஆர்டருக்கு பின் சுத்தம்" : "Cut Fresh After You Order",
              desc:
                lang === "ta"
                  ? "உங்கள் விருப்பமான கட் & சுத்தமான எடை கணக்கு."
                  : "Custom cuts, transparent gross-to-net weights, and server-verified pricing.",
            },
            {
              icon: ShieldCheck,
              title: lang === "ta" ? "நம்பகமான உள்ளூர் கடைகள்" : "Direct From Local Shops",
              desc:
                lang === "ta"
                  ? "ஒவ்வொரு கடைக்கும் தனி இணையதளம் மற்றும் நேரடி தொடர்பு."
                  : "Every shop has its own storefront page, hours, and WhatsApp support.",
            },
            {
              icon: Truck,
              title: lang === "ta" ? "நேரடி சேகரிப்பு & டெலிவரி" : "Flexible Slots & Tracking",
              desc:
                lang === "ta"
                  ? "இன்று அல்லது நாளை காலை ஸ்லாட், நேரடி டிராக்கிங்."
                  : "Same-day delivery, self-pickup, or tomorrow pre-orders with live invoice tracking.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] space-y-2"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E7EFE9] text-[#205651]">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="font-display text-base font-extrabold text-[#102B2E]">
                  {item.title}
                </h3>
                <p className="text-xs text-[#2E4649] leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
