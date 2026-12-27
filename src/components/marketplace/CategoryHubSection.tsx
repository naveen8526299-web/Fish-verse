"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Megaphone } from "lucide-react";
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

  const activeCategories = useMemo(() => {
    return categories.filter((cat) => {
      const hasShop = shops.some(
        (s) =>
          s.status === "active" &&
          !s.isDemo &&
          getShopCategoriesList(s).includes(cat.item_category)
      );
      const hasProd = products.some((p) => (p.itemCategory || "fish") === cat.item_category);
      return hasShop || hasProd;
    });
  }, [categories, shops, products]);

  // If shops haven't loaded yet, fall back to fish first so Screen 1 is never blank or full of "Opening soon".
  const chipCategories =
    activeCategories.length > 0 ? activeCategories : categories.slice(0, 3);

  if (chipCategories.length === 0) return null;

  return (
    <section aria-label="Browse fresh categories" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-[#14283F]">
            {lang === "ta"
              ? "இன்றைய புதிய மீன் & இறைச்சி"
              : "Fresh Fish & Meat Near You"}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            {lang === "ta"
              ? "நறுக்கி சுத்தப்படுத்தி உங்கள் வீடு தேடி வரும்."
              : "Custom cuts, honest cleaned weights & local slot delivery."}
          </p>
        </div>
        <Link
          href="/category/fish"
          className="hidden sm:inline-flex items-center gap-1 text-xs font-extrabold text-[#F36A21] hover:underline shrink-0"
        >
          {lang === "ta" ? "அனைத்தும்" : "See all"} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Swiggy-Style Horizontal Category Photo Chips (Active Categories Only) */}
      <div className="flex gap-3 sm:gap-5 overflow-x-auto pb-1 no-scrollbar">
        {chipCategories.map((cat, idx) => (
          <Link
            key={cat.slug}
            href={`/category/${encodeURIComponent(cat.slug)}`}
            onClick={() => onSelectCategory?.(cat.item_category)}
            className="group shrink-0 flex flex-col items-center gap-1.5 w-[78px] sm:w-[92px] text-center"
          >
            <div className="relative h-16 w-16 sm:h-20 sm:w-20 overflow-hidden rounded-full bg-white ring-2 ring-[#EAE4DC] shadow-xs transition-all group-hover:ring-[#F36A21] group-hover:scale-105">
              <Image
                src={cat.image_url}
                alt={`${cat.name_en} (${cat.name_ta})`}
                fill
                priority={idx < 3}
                sizes="80px"
                className="object-cover"
              />
            </div>
            <span className="text-[11px] sm:text-xs font-extrabold text-[#14283F] leading-tight line-clamp-2 group-hover:text-[#F36A21]">
              {lang === "ta" ? cat.name_ta.split(" ")[0] : cat.name_en.split(" ")[0].replace(/[,&]+$/, "")}
            </span>
          </Link>
        ))}
      </div>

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

/** Understated below-the-fold strip for categories with no live shops yet. */
export function ComingSoonCategoriesStrip({
  lang,
  categories,
  shops,
  products,
}: {
  lang: AppLang;
  categories?: MarketplaceCategoryRow[];
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
}) {
  const comingSoon = useMemo(() => {
    if (!categories || categories.length === 0) return [];
    return categories.filter((cat) => {
      const hasShop = shops.some(
        (s) =>
          s.status === "active" &&
          !s.isDemo &&
          getShopCategoriesList(s).includes(cat.item_category)
      );
      const hasProd = products.some((p) => (p.itemCategory || "fish") === cat.item_category);
      return !hasShop && !hasProd;
    });
  }, [categories, shops, products]);

  if (comingSoon.length === 0) return null;

  return (
    <section
      aria-label="Coming soon categories"
      className="rounded-2xl bg-white/70 p-4 ring-1 ring-[#EAE4DC] space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
          {lang === "ta" ? "விரைவில் வரும் பிரிவுகள்" : "Coming Soon to Your Area"}
        </p>
        <span className="text-[11px] text-slate-500">
          {lang === "ta"
            ? "புதிய உள்ளூர் கடைகள் இணைகின்றன"
            : "Onboarding verified local shops"}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {comingSoon.map((cat) => (
          <Link
            key={cat.slug}
            href={`/category/${encodeURIComponent(cat.slug)}`}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#FAF8F5] px-3 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:ring-[#F36A21]/40"
          >
            <span>{cat.emoji}</span>
            <span>{lang === "ta" ? cat.name_ta : cat.name_en}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
