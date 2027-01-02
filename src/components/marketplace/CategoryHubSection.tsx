"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Heart,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import type { AppLang } from "@/lib/i18n";
import {
  getShopCategoriesList,
  isApiMediaUrl,
  ITEM_CATEGORY_META,
  type ItemCategory,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import type { MarketplaceCategoryRow, ShopAdRow } from "@/lib/categories-db";

// Priority ordering for the 5 primary cards shown right on the front screen.
// Remaining enabled categories are cleanly grouped inside Slot #6 ("Another / More").
const PRIMARY_SLUGS = ["fish", "chicken", "mutton", "eggs", "pork"];

const CARD_ACCENTS: Record<string, { chipBg: string; chipText: string; tint: string }> = {
  fish: { chipBg: "#E0F2FE", chipText: "#0369A1", tint: "#F0F9FF" },
  chicken: { chipBg: "#FFEDD5", chipText: "#C2410C", tint: "#FFF7ED" },
  mutton: { chipBg: "#FFE4E6", chipText: "#BE123C", tint: "#FFF1F2" },
  eggs: { chipBg: "#DCFCE7", chipText: "#15803D", tint: "#F0FDF4" },
  pork: { chipBg: "#FCE7F3", chipText: "#9D174D", tint: "#FDF2F8" },
  duck: { chipBg: "#CCFBF1", chipText: "#0F766E", tint: "#F0FDFA" },
  quail: { chipBg: "#EDE9FE", chipText: "#6D28D9", tint: "#F5F3FF" },
  turkey: { chipBg: "#FEF3C7", chipText: "#B45309", tint: "#FFFBEB" },
  pigeon: { chipBg: "#E2E8F0", chipText: "#334155", tint: "#F8FAFC" },
};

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
    // Fill up to 5 if any primary was disabled by admin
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
        (getShopCategoriesList(s) as string[]).includes(String(cat.item_category))
    ).length;
    const itemCnt = products.filter(
      (p) => String(p.itemCategory || "fish") === String(cat.item_category) && p.inStock
    ).length;
    return { shopCnt, itemCnt };
  };

  const renderCategoryCard = (cat: MarketplaceCategoryRow, idx: number, eager: boolean) => {
    const { shopCnt, itemCnt } = getCounts(cat);
    const accent = CARD_ACCENTS[cat.slug] || CARD_ACCENTS.fish;
    return (
      <Link
        key={cat.slug}
        href={`/category/${encodeURIComponent(cat.slug)}`}
        onClick={() => {
          if (cat.item_category in ITEM_CATEGORY_META) {
            onSelectCategory?.(cat.item_category as ItemCategory);
          }
        }}
        className="group overflow-hidden rounded-3xl bg-white ring-1 ring-[#EAE4DC] shadow-[0_6px_24px_rgba(28,25,23,0.06)] hover:shadow-[0_14px_34px_rgba(209,18,67,0.12)] hover:ring-[#D11243]/35 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.985] flex flex-col"
      >
        <div
          className="relative aspect-[16/10] w-full overflow-hidden"
          style={{ backgroundColor: accent.tint }}
        >
          <Image
            src={cat.image_url}
            alt={`${cat.name_en} (${cat.name_ta})`}
            fill
            priority={idx < 2 && eager}
            loading={eager ? "eager" : "lazy"}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 380px"
            unoptimized={isApiMediaUrl(cat.image_url)}
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <span
            className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold shadow-sm"
            style={{ backgroundColor: accent.chipBg, color: accent.chipText }}
          >
            {cat.emoji} {lang === "ta" ? cat.name_ta.split(" ")[0] : cat.name_en.split(" ")[0]}
          </span>
        </div>

        <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2">
          <div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1C1917] leading-tight">
              {lang === "ta" ? cat.name_ta : cat.name_en}
            </h2>
            <p className="mt-1 text-xs text-[#57534E] line-clamp-2 leading-snug">
              {lang === "ta" ? cat.tagline_ta : cat.tagline_en}
            </p>
          </div>

          <div className="flex items-center justify-between pt-1.5 border-t border-[#F4EFE8]">
            <span
              className="text-xs font-extrabold"
              style={{ color: shopCnt > 0 ? "#047857" : "#57534E" }}
            >
              {shopCnt > 0
                ? lang === "ta"
                  ? `${shopCnt} கடை${shopCnt > 1 ? "கள்" : ""}${itemCnt > 0 ? ` • ${itemCnt} வகைகள்` : ""}`
                  : `${shopCnt} shop${shopCnt > 1 ? "s" : ""}${itemCnt > 0 ? ` • ${itemCnt} fresh` : ""}`
                : lang === "ta"
                ? "விரைவில்"
                : "Opening soon"}
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF1F2] text-[#D11243] transition-colors group-hover:bg-[#D11243] group-hover:text-white">
              <ArrowRight className="h-4 w-4" />
            </span>
          </div>
        </div>
      </Link>
    );
  };

  return (
    <section aria-label="Choose a Shopping Category" className="space-y-7">
      {/* Daylight Warm Appetizing Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F2] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#D11243] ring-1 ring-[#D11243]/20">
            <Sparkles className="h-3.5 w-3.5" />
            {lang === "ta"
              ? "உங்கள் உணவு • உங்கள் கடை • உங்கள் பிராண்ட்"
              : "Fresh Cut • Local Shops • Doorstep Delivery"}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1C1917]">
            {lang === "ta"
              ? "இன்று என்ன வாங்க விரும்புகிறீர்கள்?"
              : "Shop by Fresh Category"}
          </h2>
          <p className="text-sm sm:text-base text-[#57534E] max-w-2xl">
            {lang === "ta"
              ? "ஒரு பிரிவைத் தேர்ந்தெடுத்து, உங்கள் அருகிலுள்ள நம்பகமான கடைகளைப் பாருங்கள்."
              : "Pick a category to explore trusted local shops, daily fresh rates & custom cuts."}
          </p>
        </div>

        <Link
          href="/wishlist"
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#E7EFE9] px-5 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#d8e5dc] transition shrink-0"
        >
          <Heart className="h-4 w-4 text-[#205651]" />
          {lang === "ta" ? "விருப்பப்பட்டியல்" : "Saved Wishlist"}
        </Link>
      </div>

      {/* EXACTLY 6 FRONT TILES: 5 Primary Categories + 1 "Another / More" Card */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
        {primaryCats.map((cat, idx) => renderCategoryCard(cat, idx, idx < 4))}

        {extraCats.length > 0 && (
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            aria-expanded={showMore}
            className={`group text-left overflow-hidden rounded-3xl bg-white ring-2 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.985] flex flex-col cursor-pointer ${
              showMore
                ? "ring-[#D11243] shadow-[0_14px_34px_rgba(209,18,67,0.16)]"
                : "ring-[#EAE4DC] shadow-[0_6px_24px_rgba(28,25,23,0.06)] hover:ring-[#D11243]/40"
            }`}
          >
            {/* Clean mini-collage preview of the extra categories */}
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#FFF8F3] grid grid-cols-3 gap-0.5 p-0.5">
              {extraCats.slice(0, 3).map((ex) => (
                <div key={ex.slug} className="relative h-full w-full overflow-hidden rounded-xl">
                  <Image
                    src={ex.image_url}
                    alt={ex.name_en}
                    fill
                    loading="eager"
                    sizes="(max-width: 640px) 20vw, 130px"
                    unoptimized={isApiMediaUrl(ex.image_url)}
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              ))}
              <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/65 via-transparent to-transparent flex items-end justify-between p-3">
                <span className="rounded-full bg-[#D11243] px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow">
                  +{extraCats.length} {lang === "ta" ? "மேலும்" : "More"}
                </span>
              </div>
            </div>

            <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2">
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1C1917] leading-tight">
                  {lang === "ta" ? "பிற பிரிவுகள்" : "Another / More"}
                </h2>
                <p className="mt-1 text-xs text-[#57534E] line-clamp-2 leading-snug">
                  {extraCats.map((e) => (lang === "ta" ? e.name_ta.split(" ")[0] : e.name_en)).join(", ")}
                </p>
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-[#F4EFE8]">
                <span className="text-xs font-extrabold text-[#D11243]">
                  {showMore
                    ? lang === "ta"
                      ? "மறைக்கவும்"
                      : "Hide extras"
                    : lang === "ta"
                    ? "காண கிளிக் செய்க"
                    : "Tap to explore"}
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF1F2] text-[#D11243] group-hover:bg-[#D11243] group-hover:text-white transition-colors">
                  {showMore ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </span>
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Expandable Extra Categories Tray (Revealed ONLY after clicking "Another / More") */}
      {showMore && extraCats.length > 0 && (
        <div
          id="more-categories-tray"
          className="rounded-3xl bg-[#FFF8F4] p-4 sm:p-6 ring-1 ring-[#F3DFD6] space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#1C1917]">
                {lang === "ta" ? "கூடுதல் பிரிவுகள்" : "More Fresh Categories"}
              </h3>
              <p className="text-xs text-[#57534E]">
                {lang === "ta"
                  ? "அந்தப் பிரிவு பக்கத்திற்குச் செல்ல ஏதேனும் ஒன்றைத் தேர்ந்தெடுக்கவும்."
                  : "Tap any category to open its dedicated marketplace page."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMore(false)}
              className="min-h-[40px] rounded-full bg-white px-4 text-xs font-extrabold text-[#1C1917] ring-1 ring-[#EAE4DC] cursor-pointer hover:bg-[#FFF1F2]"
            >
              {lang === "ta" ? "மூடு" : "Close"}
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
            {extraCats.map((cat, idx) => renderCategoryCard(cat, idx, true))}
          </div>
        </div>
      )}

      {/* Clearly Labeled Sponsored Promotions (Only when Admin approved) */}
      {ads.length > 0 && (
        <div className="grid gap-3.5 sm:grid-cols-2">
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
                onClick={() => {
                  fetch("/api/ads/track", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ adId: ad.id, metric: "click" }),
                    keepalive: true,
                  }).catch(() => {});
                }}
                className="overflow-hidden rounded-3xl bg-white p-4 ring-1 ring-amber-300/80 shadow-sm hover:shadow-md flex items-center gap-4 transition"
              >
                {ad.banner_image && (
                  <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-2xl bg-[#FFF7ED]">
                    <Image
                      src={ad.banner_image}
                      alt={ad.title}
                      fill
                      sizes="96px"
                      unoptimized={isApiMediaUrl(ad.banner_image)}
                      className="object-cover"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-950 uppercase">
                    <Megaphone className="h-3 w-3" /> Sponsored • {ad.shop_name}
                  </span>
                  <h3 className="font-display text-sm sm:text-base font-extrabold text-[#1C1917] truncate">
                    {ad.title}
                  </h3>
                  {ad.subtitle && (
                    <p className="text-xs text-[#57534E] line-clamp-1">{ad.subtitle}</p>
                  )}
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#D11243]">
                    {ad.cta_label}
                    {ad.coupon_code ? ` (${ad.coupon_code})` : ""} →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Clean Licious-Style Trust Bar */}
      <div className="grid gap-3 sm:grid-cols-3 pt-2">
        {[
          {
            icon: CheckCircle2,
            color: "#047857",
            bg: "#ECFDF5",
            titleEn: "Cut Fresh After Order",
            titleTa: "ஆர்டர் செய்த பின் வெட்டப்படும்",
            subEn: "Zero pre-packed stale trays — transparent gross to net weights.",
            subTa: "துல்லியமான எடை மற்றும் சுத்தமான பேக்கிங்.",
          },
          {
            icon: ShieldCheck,
            color: "#0369A1",
            bg: "#E0F2FE",
            titleEn: "Verified Local Shops",
            titleTa: "சரிபார்க்கப்பட்ட உள்ளூர் கடைகள்",
            subEn: "Every store gets its own branded page & direct WhatsApp care.",
            subTa: "உங்கள் பகுதி கடைகளில் நேரடியாக ஆர்டர் செய்யலாம்.",
          },
          {
            icon: Truck,
            color: "#D11243",
            bg: "#FFF1F2",
            titleEn: "Slot Delivery & Self-Pickup",
            titleTa: "டெலிவரி & நேரடி சேகரிப்பு",
            subEn: "Same-day or tomorrow early-morning catch slots with live tracking.",
            subTa: "விரைவான டெலிவரி அல்லது நேரடியாக கடையில் பெறலாம்.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.titleEn}
              className="rounded-2xl bg-white p-4 ring-1 ring-[#EAE4DC] flex items-start gap-3"
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: item.bg, color: item.color }}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="space-y-0.5">
                <p className="font-display text-sm font-extrabold text-[#1C1917]">
                  {lang === "ta" ? item.titleTa : item.titleEn}
                </p>
                <p className="text-xs text-[#57534E] leading-snug">
                  {lang === "ta" ? item.subTa : item.subEn}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
