"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Megaphone, Sparkles, Store } from "lucide-react";
import type { AppLang } from "@/lib/i18n";
import {
  getShopCategoriesList,
  type ItemCategory,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import type { MarketplaceCategoryRow, ShopAdRow } from "@/lib/categories-db";

export function CategoryHubSection({
  lang,
  shops,
  products,
  initialCategories,
  initialAds,
  onSelectCategory,
}: {
  lang: AppLang;
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
  initialCategories?: MarketplaceCategoryRow[];
  initialAds?: ShopAdRow[];
  onSelectCategory?: (cat: ItemCategory) => void;
}) {
  const [categories, setCategories] = useState<MarketplaceCategoryRow[]>(
    () => initialCategories ?? []
  );
  const [ads, setAds] = useState<ShopAdRow[]>(() => initialAds ?? []);

  useEffect(() => {
    if (!initialCategories || initialCategories.length === 0) {
      fetch("/api/categories?city=coimbatore", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.categories)) setCategories(d.categories);
        })
        .catch(() => {});
    }
    if (!initialAds) {
      fetch("/api/ads?placement=homepage_banner", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.ads)) setAds(d.ads);
        })
        .catch(() => {});
    }
  }, [initialCategories, initialAds]);

  if (categories.length === 0) return null;

  return (
    <section aria-label="Choose a Shopping Category" className="space-y-5">
      {/* Main Hero Heading */}
      <div className="rounded-3xl bg-gradient-to-br from-[#031628] via-[#0B2742] to-[#0F3D5E] p-5 sm:p-7 text-white shadow-lg ring-1 ring-sky-400/20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-400/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-sky-200 ring-1 ring-sky-400/30">
              <Sparkles className="h-3.5 w-3.5 text-[#FC8019]" />
              {lang === "ta"
                ? "உங்கள் உணவு • உங்கள் கடை • உங்கள் பிராண்ட்"
                : "Your Fresh Food • Your Shop • Your Brand"}
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              {lang === "ta"
                ? "இன்று என்ன வாங்க விரும்புகிறீர்கள்?"
                : "WHAT WOULD YOU LIKE TO BUY TODAY?"}
            </h1>
            <p className="text-sm sm:text-base text-slate-200 max-w-2xl">
              {lang === "ta"
                ? "நம்பகமான உள்ளூர் கடைகளிலிருந்து புதிய மீன், சிக்கன், மட்டன் & முட்டை — உங்கள் வீட்டிற்கே."
                : "Fresh products from trusted local shops, delivered to your doorstep."}
            </p>
          </div>
          <Link
            href="/partner"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#FC8019] px-4 text-xs font-extrabold text-white hover:bg-[#e56d0b] shrink-0"
          >
            <Store className="h-4 w-4" />
            {lang === "ta" ? "கடை பதிவு செய்யவும்" : "List Your Shop"}
          </Link>
        </div>

        {/* Photographic Category Grid */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {categories.map((cat, idx) => {
            const matchingShops = shops.filter(
              (s) =>
                s.status === "active" &&
                !s.isDemo &&
                getShopCategoriesList(s).includes(cat.item_category)
            );
            const matchingItems = products.filter(
              (p) => (p.itemCategory || "fish") === cat.item_category && p.inStock
            );
            return (
              <Link
                key={cat.slug}
                href={`/category/${encodeURIComponent(cat.slug)}`}
                onClick={() => onSelectCategory?.(cat.item_category)}
                className="group relative overflow-hidden rounded-2xl sm:rounded-3xl bg-[#061E35] ring-1 ring-white/15 hover:ring-sky-300/70 shadow-md transition-all hover:-translate-y-0.5 flex flex-col"
              >
                <div className="relative h-28 sm:h-36 w-full overflow-hidden">
                  <Image
                    src={cat.image_url}
                    alt={`${cat.name_en} (${cat.name_ta})`}
                    fill
                    priority={idx < 2}
                    loading={idx < 4 ? "eager" : "lazy"}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#031628] via-[#031628]/25 to-transparent" />
                  <span
                    className="absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow"
                    style={{ backgroundColor: cat.accent_color }}
                  >
                    {cat.emoji} {lang === "ta" ? cat.name_ta.split(" ")[0] : cat.name_en.split(" ")[0]}
                  </span>
                </div>
                <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-1.5">
                  <div>
                    <h2 className="font-display text-sm sm:text-base font-extrabold text-white leading-tight">
                      {lang === "ta" ? cat.name_ta : cat.name_en}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-300 line-clamp-1">
                      {lang === "ta" ? cat.tagline_ta : cat.tagline_en}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-[11px] font-bold">
                    <span className="text-sky-200">
                      {matchingShops.length > 0
                        ? lang === "ta"
                          ? `${matchingShops.length} கடை${matchingShops.length > 1 ? "கள்" : ""}${
                              matchingItems.length > 0 ? ` • ${matchingItems.length} கையிருப்பில்` : ""
                            }`
                          : `${matchingShops.length} shop${matchingShops.length > 1 ? "s" : ""}${
                              matchingItems.length > 0 ? ` • ${matchingItems.length} in stock` : ""
                            }`
                        : lang === "ta"
                        ? "விரைவில் உங்கள் பகுதியில்"
                        : "Coming soon nearby"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#FC8019] transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Clearly Labeled Sponsored Promotions (Admin-Approved Only) */}
      {ads.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {ads.slice(0, 2).map((ad) => {
            const targetShop = shops.find((s) => s.id === ad.shop_id);
            const href = targetShop
              ? `/shop/${encodeURIComponent(targetShop.slug)}`
              : ad.target_category
              ? `/category/${encodeURIComponent(ad.target_category)}`
              : "/";
            return (
              <Link
                key={ad.id}
                href={href}
                className="relative overflow-hidden rounded-2xl bg-[#0B2742] p-4 text-white ring-1 ring-amber-400/40 hover:ring-amber-300 flex items-center gap-4"
              >
                {ad.banner_image && (
                  <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                    <Image
                      src={ad.banner_image}
                      alt={ad.title}
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-[#031628] uppercase">
                    <Megaphone className="h-3 w-3" /> Sponsored • {ad.shop_name}
                  </span>
                  <h3 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                    {ad.title}
                  </h3>
                  {ad.subtitle && (
                    <p className="text-xs text-slate-200 line-clamp-1">{ad.subtitle}</p>
                  )}
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#FC8019]">
                    {ad.cta_label}
                    {ad.coupon_code ? ` (${ad.coupon_code})` : ""} →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
