"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronDown, ChevronUp, Megaphone } from "lucide-react";
import type { AppLang } from "@/lib/i18n";
import {
  getShopCategoriesList,
  type ItemCategory,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import type { MarketplaceCategoryRow, ShopAdRow } from "@/lib/categories-db";

// 5 primary categories shown on Screen 1; remaining enabled categories sit inside Card #6 ("More / Another").
const PRIMARY_SLUGS = ["fish", "chicken", "mutton", "eggs", "pork"];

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
  const [showMore, setShowMore] = useState(false);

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

  const { primaryCats, extraCats } = useMemo(() => {
    const bySlug = new Map(categories.map((c) => [c.slug, c]));
    const primary: MarketplaceCategoryRow[] = [];
    for (const s of PRIMARY_SLUGS) {
      const found = bySlug.get(s);
      if (found) primary.push(found);
    }
    for (const c of categories) {
      if (primary.length >= 5) break;
      if (!primary.some((p) => p.slug === c.slug)) primary.push(c);
    }
    const primarySet = new Set(primary.map((p) => p.slug));
    const extras = categories.filter((c) => !primarySet.has(c.slug));
    return { primaryCats: primary, extraCats: extras };
  }, [categories]);

  if (categories.length === 0) return null;

  const getCounts = (cat: MarketplaceCategoryRow) => {
    const shopCnt = shops.filter(
      (s) =>
        s.status === "active" &&
        !s.isDemo &&
        getShopCategoriesList(s).includes(cat.item_category)
    ).length;
    const itemCnt = products.filter(
      (p) => (p.itemCategory || "fish") === cat.item_category && p.inStock
    ).length;
    return { shopCnt, itemCnt };
  };

  const renderCard = (cat: MarketplaceCategoryRow, idx: number, eager: boolean) => {
    const { shopCnt, itemCnt } = getCounts(cat);
    const isLive = shopCnt > 0;
    return (
      <Link
        key={cat.slug}
        href={`/category/${encodeURIComponent(cat.slug)}`}
        onClick={() => onSelectCategory?.(cat.item_category)}
        className="group overflow-hidden rounded-2xl bg-white ring-1 ring-[#EAE4DC] shadow-xs hover:shadow-md hover:ring-[#F36A21]/45 transition-all flex flex-col"
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#FAF8F5]">
          <Image
            src={cat.image_url}
            alt={`${cat.name_en} (${cat.name_ta})`}
            fill
            priority={idx < 3 && eager}
            loading={eager ? "eager" : "lazy"}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 380px"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <span
            className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold shadow-xs ${
              isLive ? "bg-[#16865B] text-white" : "bg-[#14283F]/80 text-white"
            }`}
          >
            {isLive
              ? lang === "ta"
                ? `${shopCnt} கடை • ${itemCnt} வகை`
                : `${shopCnt} shop${shopCnt > 1 ? "s" : ""} • ${itemCnt} items`
              : lang === "ta"
              ? "விரைவில்"
              : "Coming soon"}
          </span>
        </div>

        <div className="px-3 py-2.5 sm:px-3.5 sm:py-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[#14283F] truncate group-hover:text-[#F36A21] transition-colors">
              {cat.emoji} {lang === "ta" ? cat.name_ta : cat.name_en}
            </h2>
            <p className="text-[11px] font-semibold text-slate-500 truncate">
              {lang === "ta" ? cat.name_en : cat.name_ta}
            </p>
          </div>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-50 text-[#F36A21] group-hover:bg-[#F36A21] group-hover:text-white transition-colors">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </Link>
    );
  };

  return (
    <section aria-label="Choose a category first" className="space-y-4">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#14283F]">
            {lang === "ta"
              ? "இன்று என்ன வாங்க விரும்புகிறீர்கள்?"
              : "What would you like to buy today?"}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            {lang === "ta"
              ? "முதலில் ஒரு பிரிவைத் தேர்வு செய்து, அந்தக் கடைகளைப் பாருங்கள்."
              : "Select a category first to browse trusted local shops & fresh cuts."}
          </p>
        </div>
      </div>

      {/* 6-Tile First-Screen Category Selector: 5 Primary + 1 "More / Another" */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
        {primaryCats.map((cat, idx) => renderCard(cat, idx, idx < 4))}

        {extraCats.length > 0 && (
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            aria-expanded={showMore}
            className={`group text-left overflow-hidden rounded-2xl bg-white ring-1 transition-all flex flex-col cursor-pointer ${
              showMore
                ? "ring-2 ring-[#F36A21] shadow-md"
                : "ring-[#EAE4DC] shadow-xs hover:shadow-md hover:ring-[#F36A21]/45"
            }`}
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#FAF8F5] grid grid-cols-3 gap-0.5 p-0.5">
              {extraCats.slice(0, 3).map((ex) => (
                <div key={ex.slug} className="relative h-full w-full overflow-hidden rounded-lg">
                  <Image
                    src={ex.image_url}
                    alt={ex.name_en}
                    fill
                    loading="eager"
                    sizes="(max-width: 640px) 20vw, 130px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              ))}
              <div className="absolute inset-0 bg-gradient-to-t from-[#14283F]/70 via-transparent to-transparent flex items-end p-2.5">
                <span className="rounded-full bg-[#F36A21] px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow">
                  +{extraCats.length} {lang === "ta" ? "மேலும்" : "More"}
                </span>
              </div>
            </div>

            <div className="px-3 py-2.5 sm:px-3.5 sm:py-3 flex items-center justify-between gap-2 w-full">
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#14283F] truncate group-hover:text-[#F36A21]">
                  {lang === "ta" ? "பிற பிரிவுகள்" : "More Categories"}
                </h2>
                <p className="text-[11px] font-semibold text-slate-500 truncate">
                  {extraCats
                    .map((e) => (lang === "ta" ? e.name_ta.split(" ")[0] : e.name_en.split(" ")[0]))
                    .join(", ")}
                </p>
              </div>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-50 text-[#F36A21] group-hover:bg-[#F36A21] group-hover:text-white transition-colors">
                {showMore ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </span>
            </div>
          </button>
        )}
      </div>

      {/* Expandable Extra Categories Tray (Duck, Quail, Turkey) */}
      {showMore && extraCats.length > 0 && (
        <div
          id="more-categories-tray"
          className="rounded-2xl bg-white p-4 ring-1 ring-[#F36A21]/30 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-extrabold text-[#14283F]">
              {lang === "ta" ? "கூடுதல் பிரிவுகள்" : "More Fresh Categories"}
            </h3>
            <button
              type="button"
              onClick={() => setShowMore(false)}
              className="min-h-[36px] rounded-full bg-[#FAF8F5] px-3.5 text-xs font-extrabold text-[#14283F] ring-1 ring-slate-200 hover:bg-orange-50 cursor-pointer"
            >
              {lang === "ta" ? "மூடு" : "Close"}
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
            {extraCats.map((cat, idx) => renderCard(cat, idx, true))}
          </div>
        </div>
      )}

      {/* Clearly Labeled Sponsored Promotions (only when admin approved) */}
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
                className="overflow-hidden rounded-2xl bg-white p-3.5 ring-1 ring-amber-300/80 shadow-xs hover:shadow-sm flex items-center gap-3 transition"
              >
                {ad.banner_image && (
                  <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-orange-50">
                    <Image
                      src={ad.banner_image}
                      alt={ad.title}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-950 uppercase">
                    <Megaphone className="h-3 w-3" /> Sponsored • {ad.shop_name}
                  </span>
                  <h3 className="font-display text-sm font-extrabold text-[#14283F] truncate">
                    {ad.title}
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#F36A21]">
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
