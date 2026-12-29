"use client";

import Image from "next/image";
import {
  ArrowRight,
  Clock,
  Fish,
  Scissors,
  Snowflake,
  Star,
  Tag,
  X,
} from "lucide-react";
import { getProductDisplayPrice } from "@/lib/cart-utils";
import type { AppLang } from "@/lib/i18n";
import {
  isApiMediaUrl,
  type MarketplaceOffer,
  type MarketplaceProduct,
  type MarketplaceReview,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import { computeShopAvailability } from "@/lib/shop-availability";

export type EditorialCategoryKey = "ALL" | "DAM" | "SEA" | "SHELLFISH" | "CUTS";

const EDITORIAL_CATEGORIES: Array<{
  key: Exclude<EditorialCategoryKey, "ALL">;
  titleEn: string;
  titleTa: string;
  subEn: string;
  image: string;
}> = [
  {
    key: "DAM",
    titleEn: "Dam Fish",
    titleTa: "அணை மீன்",
    subEn: "Rohu, Catla, Murrel",
    image: "/images/dam-fish-rohu.webp",
  },
  {
    key: "SEA",
    titleEn: "Sea Fish",
    titleTa: "கடல் மீன்",
    subEn: "Vanjaram, Sankara, Ayala",
    image: "/images/seer-fish.webp",
  },
  {
    key: "SHELLFISH",
    titleEn: "Shellfish",
    titleTa: "இறால் & நண்டு",
    subEn: "Tiger prawns & blue crab",
    image: "/images/prawns-snapper.webp",
  },
  {
    key: "CUTS",
    titleEn: "Popular Cuts",
    titleTa: "பிரபல வெட்டுகள்",
    subEn: "Curry cut & fry slices",
    image: "/images/cat-curry-cut.webp",
  },
];

export function matchesEditorialCategory(
  product: MarketplaceProduct,
  key: EditorialCategoryKey
): boolean {
  if (key === "ALL") return true;
  if (key === "DAM") return product.waterType === "DAM FISH";
  if (key === "SEA") {
    const text = `${product.name} ${product.tamilName || ""}`.toLowerCase();
    const isShell = /prawn|shrimp|crab|squid|lobster|இறால்|நண்டு/.test(text);
    return product.waterType === "SEA FISH" && !isShell;
  }
  if (key === "SHELLFISH") {
    const text = `${product.name} ${product.tamilName || ""} ${(product.categoryTags || []).join(" ")}`.toLowerCase();
    return /prawn|shrimp|crab|shellfish|squid|lobster|இறால்|நண்டு/.test(text);
  }
  if (key === "CUTS") {
    const cuts = `${(product.cutOptions || []).join(" ")} ${(product.categoryTags || []).join(" ")}`.toLowerCase();
    return /curry|fry|slice|steak|fillet|kulambu/.test(cuts);
  }
  return true;
}

export function EditorialStorefrontHome({
  lang,
  search,
  activeCat,
  onSelectCat,
  onResetFilters,
  showAllCatch,
  onToggleShowAllCatch,
  shops,
  products,
  offers,
  reviews,
  loading,
  nowMs,
  onChooseCut,
  onViewShop,
  onApplyOffer,
  onWriteReview,
}: {
  lang: AppLang;
  search: string;
  activeCat: EditorialCategoryKey;
  onSelectCat: (key: EditorialCategoryKey) => void;
  onResetFilters: () => void;
  showAllCatch: boolean;
  onToggleShowAllCatch: () => void;
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
  offers: MarketplaceOffer[];
  reviews: MarketplaceReview[];
  loading: boolean;
  nowMs: number;
  onChooseCut: (product: MarketplaceProduct) => void;
  onViewShop: (shopId: string) => void;
  onApplyOffer: (couponCode: string) => void;
  onWriteReview: () => void;
}) {
  const shopMap = new Map(shops.map((s) => [s.id, s]));
  const earlyOffer = offers.find((o) => o.active);
  const q = search.trim().toLowerCase();

  // Filter & sort fresh catch: open shops + in-stock items first
  const matchingProducts = products
    .filter((p) => {
      if (!matchesEditorialCategory(p, activeCat)) return false;
      if (q) {
        const shop = shopMap.get(p.shopId);
        const hay = `${p.name} ${p.tamilName || ""} ${p.waterType} ${(p.cutOptions || []).join(" ")} ${shop?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const sA = shopMap.get(a.shopId);
      const sB = shopMap.get(b.shopId);
      const openA = sA ? Number(computeShopAvailability(sA, new Date(nowMs)).isOpen) : 0;
      const openB = sB ? Number(computeShopAvailability(sB, new Date(nowMs)).isOpen) : 0;
      if (openA !== openB) return openB - openA;
      return Number(b.inStock) - Number(a.inStock);
    });

  // Premium curated list: show only 6 cards by default unless expanded or actively searching/filtering.
  const hasActiveFilter = activeCat !== "ALL" || q.length > 0;
  const displayedProducts =
    showAllCatch || hasActiveFilter
      ? matchingProducts
      : matchingProducts.slice(0, 6);

  const visibleShops = shops
    .map((shop) => ({
      shop,
      avail: computeShopAvailability(shop, new Date(nowMs)),
    }))
    .filter(({ shop }) => {
      if (!q) return true;
      const shopMatch = `${shop.name} ${shop.area || ""} ${shop.specialty || ""}`.toLowerCase().includes(q);
      const prodMatch = products.some(
        (p) =>
          p.shopId === shop.id &&
          `${p.name} ${p.tamilName || ""} ${(p.cutOptions || []).join(" ")}`.toLowerCase().includes(q)
      );
      return shopMatch || prodMatch;
    })
    .sort((a, b) => {
      if (a.avail.isOpen !== b.avail.isOpen) return a.avail.isOpen ? -1 : 1;
      return (b.shop.rating || 0) - (a.shop.rating || 0);
    });

  const activeCatLabel = EDITORIAL_CATEGORIES.find((c) => c.key === activeCat);

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* 1. WIDE EDITORIAL HERO (Seer fish on right, calm marine shadow on left) */}
      <section
        aria-label="Fresh catch hero"
        className="relative overflow-hidden rounded-[28px] border border-[#102B2E]/10 bg-[#102B2E] min-h-[340px] sm:min-h-[410px] flex items-center"
      >
        <Image
          src="/images/hero-seer-editorial.webp"
          alt="Fresh silver-pink seer fish (Vanjaram) steaks arranged on crushed ice with curry leaves and lime"
          fill
          priority
          sizes="(max-width: 768px) 100vw, 1280px"
          className="object-cover object-right"
        />
        {/* Subtle left marine scrim so headline reads cleanly even on narrow phones */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0D2427]/95 via-[#0D2427]/78 to-[#0D2427]/15 sm:via-[#0D2427]/60 sm:to-transparent"
        />

        <div className="relative z-10 max-w-xl px-6 py-10 sm:px-12 sm:py-14 space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E7EFE9]/90">
            {lang === "ta" ? "கோயம்புத்தூர் • உள்ளூர் மீன் சந்தை" : "Coimbatore • Neighborhood Fishmonger"}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl lg:text-[56px] font-medium tracking-tight text-[#F8F7F2] leading-[1.06]">
            {lang === "ta" ? "புதிய பிடிப்பு.\nஉங்கள் வெட்டு." : "Fresh catch. Your cut."}
          </h1>
          <p className="text-sm sm:text-base text-[#E7EFE9]/90 max-w-md leading-relaxed">
            {lang === "ta"
              ? "நம்பகமான உள்ளூர் கடைகளிலிருந்து தினசரி புதிய மீன், சுத்தம் செய்து ஐஸில் பேக் செய்யப்பட்டு."
              : "Local seafood from trusted Coimbatore fish stalls—cleaned, cut to order, and packed on crushed ice."}
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={() =>
                document.getElementById("fresh-catch")?.scrollIntoView({ behavior: "smooth" })
              }
              className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#205651] px-6 text-sm font-semibold text-[#F8F7F2] hover:bg-[#286B64] transition cursor-pointer"
            >
              {lang === "ta" ? "மீன்களைப் பாருங்கள்" : "Shop the catch"}
            </button>
            <button
              type="button"
              onClick={() =>
                document.getElementById("local-shops")?.scrollIntoView({ behavior: "smooth" })
              }
              className="inline-flex min-h-[48px] items-center gap-1.5 px-1 text-sm font-semibold text-[#F8F7F2] underline underline-offset-4 decoration-[#E7EFE9]/60 hover:decoration-[#F8F7F2] cursor-pointer"
            >
              {lang === "ta" ? "உள்ளூர் கடைகள்" : "Find local shops"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. SHORT PRACTICAL BENEFITS ROW + SECONDARY WARM SAND OFFER */}
      <section aria-label="Freshness standards" className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: Fish,
              title: lang === "ta" ? "உள்ளூர் புதிய பிடிப்பு" : "Local catch",
              desc: lang === "ta" ? "தினசரி அணை மற்றும் கடல் மீன்கள்." : "Sourced each morning from neighborhood stalls.",
            },
            {
              icon: Scissors,
              title: lang === "ta" ? "ஆர்டருக்கு ஏற்ற வெட்டு" : "Cut to order",
              desc: lang === "ta" ? "குழம்பு, வறுவல் அல்லது முழு சுத்தம்." : "Curry cut, fry slices, or whole cleaned.",
            },
            {
              icon: Snowflake,
              title: lang === "ta" ? "ஐஸில் பாதுகாப்பாக" : "Packed on ice",
              desc: lang === "ta" ? "0–4°C குளிரூட்டப்பட்ட பேக்கிங்." : "Chilled packing for a clean kitchen handoff.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-3.5 rounded-2xl bg-[#E7EFE9]/55 border border-[#DCE3DD] px-5 py-4"
              >
                <Icon className="h-5 w-5 text-[#205651] shrink-0 mt-0.5" strokeWidth={1.75} />
                <div>
                  <h2 className="text-sm font-bold text-[#102B2E]">{item.title}</h2>
                  <p className="text-xs text-[#102B2E]/75 mt-0.5 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {earlyOffer && (
          <div className="rounded-2xl bg-[#F2EAE0] border border-[#DFD3C3] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#4E3D28] flex items-center gap-2">
              <Tag className="h-4 w-4 shrink-0 text-[#4E3D28]" strokeWidth={1.75} />
              <span>
                <strong className="font-bold">{earlyOffer.title}</strong>
                {earlyOffer.subtitle ? ` — ${earlyOffer.subtitle}` : ""}
              </span>
            </p>
            <button
              type="button"
              onClick={() => onApplyOffer(earlyOffer.couponCode)}
              className="min-h-[38px] rounded-full border border-[#4E3D28]/25 bg-white/80 px-4 text-xs font-bold text-[#4E3D28] hover:bg-white cursor-pointer"
            >
              Use {earlyOffer.couponCode}
            </button>
          </div>
        )}
      </section>

      {/* 3. PHOTO-LED CATEGORIES (Dam fish, Sea fish, Shellfish, Popular cuts) */}
      <section aria-label="Seafood categories" className="space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#102B2E] tracking-tight">
              {lang === "ta" ? "வகை வாரியாகப் பாருங்கள்" : "Browse by catch"}
            </h2>
            <p className="text-sm text-[#102B2E]/70 mt-1">
              {lang === "ta"
                ? "ஏதேனும் ஒரு வகையைத் தேர்வு செய்து பட்டியலைச் சுருக்கவும்."
                : "Select dam fish, sea fish, shellfish, or everyday cuts."}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {EDITORIAL_CATEGORIES.map((cat) => {
            const active = activeCat === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => {
                  onSelectCat(active ? "ALL" : cat.key);
                  document.getElementById("fresh-catch")?.scrollIntoView({ behavior: "smooth" });
                }}
                aria-pressed={active}
                className={`group text-left overflow-hidden rounded-2xl border bg-white transition cursor-pointer ${
                  active
                    ? "border-[#205651] ring-2 ring-[#205651]/25"
                    : "border-[#DCE3DD] hover:border-[#205651]/50"
                }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E7EFE9]">
                  <Image
                    src={cat.image}
                    alt={`${cat.titleEn} (${cat.titleTa})`}
                    fill
                    sizes="(max-width: 640px) 50vw, 25vw"
                    unoptimized={isApiMediaUrl(cat.image)}
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-3.5 sm:p-4 space-y-0.5">
                  <h3 className="font-serif text-base sm:text-lg font-medium text-[#102B2E] leading-tight">
                    {lang === "ta" ? cat.titleTa : cat.titleEn}
                  </h3>
                  <p className="text-xs text-[#205651] font-medium">
                    {lang === "ta" ? cat.titleEn : cat.titleTa}
                  </p>
                  <p className="text-[11px] text-[#102B2E]/65 pt-0.5 truncate">{cat.subEn}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. CURATED FRESH CATCH GRID (Reduced list of 6 by default for premium clarity) */}
      <section id="fresh-catch" aria-label="Fresh catch list" className="space-y-5 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DCE3DD] pb-4">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#102B2E] tracking-tight">
              {lang === "ta" ? "இன்றைய புதிய மீன்கள்" : "Today’s fresh catch"}
            </h2>
            <p className="text-xs sm:text-sm text-[#102B2E]/70 mt-1">
              {matchingProducts.length}{" "}
              {matchingProducts.length === 1 ? "item" : "items"} available
              {!hasActiveFilter && matchingProducts.length > 6 && !showAllCatch
                ? " · Showing our 6 featured cuts"
                : ""}
              {" · "}Estimated prices before cleaning.
            </p>
          </div>

          {hasActiveFilter && (
            <div className="flex flex-wrap items-center gap-2">
              {activeCatLabel && (
                <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#E7EFE9] border border-[#DCE3DD] px-3 text-xs font-semibold text-[#102B2E]">
                  {lang === "ta" ? activeCatLabel.titleTa : activeCatLabel.titleEn}
                  <button
                    type="button"
                    aria-label="Remove category filter"
                    onClick={() => onSelectCat("ALL")}
                    className="hover:text-[#205651] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}
              {q && (
                <span className="inline-flex min-h-[36px] items-center rounded-full bg-[#E7EFE9] border border-[#DCE3DD] px-3 text-xs font-semibold text-[#102B2E]">
                  Search: “{search.trim()}”
                </span>
              )}
              <button
                type="button"
                onClick={onResetFilters}
                className="min-h-[40px] rounded-full border border-[#DCE3DD] bg-white px-4 text-xs font-semibold text-[#102B2E] hover:bg-[#E7EFE9] cursor-pointer"
              >
                Reset
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="rounded-2xl border border-[#DCE3DD] bg-white overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#E7EFE9]" />
                <div className="p-4 space-y-2.5">
                  <div className="h-5 w-2/3 rounded bg-[#E7EFE9]" />
                  <div className="h-4 w-1/3 rounded bg-[#F8F7F2]" />
                  <div className="h-11 w-full rounded-xl bg-[#E7EFE9]" />
                </div>
              </div>
            ))}
          </div>
        ) : displayedProducts.length === 0 ? (
          <div className="rounded-2xl border border-[#DCE3DD] bg-white p-10 text-center space-y-3">
            <h3 className="font-serif text-xl font-medium text-[#102B2E]">
              {lang === "ta"
                ? "உங்கள் தேடலுக்கு பொருந்தும் மீன்கள் இல்லை."
                : "No catch matched your search or filter."}
            </h3>
            <p className="text-sm text-[#102B2E]/70 max-w-md mx-auto">
              Try clearing your filters or searching by fish name (like Vanjaram or Rohu), cut style, or shop name.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#205651] px-6 text-sm font-semibold text-[#F8F7F2] hover:bg-[#18423E] cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {displayedProducts.map((product) => {
              const shop = shopMap.get(product.shopId);
              const avail = shop ? computeShopAvailability(shop, new Date(nowMs)) : null;
              const isClosed = Boolean(avail && !avail.isOpen);
              const front = getProductDisplayPrice(product);
              return (
                <article
                  key={product.id}
                  className="overflow-hidden rounded-2xl border border-[#DCE3DD] bg-white flex flex-col justify-between transition-shadow hover:shadow-[0_8px_24px_rgba(16,43,46,0.06)]"
                >
                  <div>
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E7EFE9]">
                      <Image
                        src={product.imageUrl || "/images/seer-fish.webp"}
                        alt={`${product.name} (${product.tamilName || ""})`}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        unoptimized={isApiMediaUrl(product.imageUrl)}
                        className={`object-cover ${!product.inStock || isClosed ? "grayscale opacity-70" : ""}`}
                      />
                    </div>
                    <div className="p-4 sm:p-5 space-y-1.5">
                      <h3 className="font-serif text-lg sm:text-xl font-medium text-[#102B2E] leading-snug">
                        {product.name}
                      </h3>
                      <p className="text-sm font-medium text-[#205651]">{product.tamilName}</p>
                      <p className="text-xs text-[#102B2E]/70">
                        {shop?.name || "Local fishmonger"}
                        {isClosed ? " · Currently closed" : ""}
                        {!product.inStock ? " · Sold out" : ""}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-3 border-t border-[#DCE3DD]/70 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-base sm:text-lg font-bold text-[#102B2E]">
                        ₹{front.price}
                        <span className="text-xs font-sans font-normal text-[#102B2E]/65">
                          {" "}
                          / {lang === "ta" ? front.unitTa : front.unitEn}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#102B2E]/60">Est. before cleaning</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onChooseCut(product)}
                      className={`min-h-[44px] shrink-0 rounded-full px-5 text-sm font-semibold transition cursor-pointer ${
                        !product.inStock
                          ? "bg-[#E7EFE9] text-[#102B2E]/65"
                          : isClosed
                          ? "bg-[#E7EFE9] text-[#102B2E] hover:bg-[#d8e5dc]"
                          : "bg-[#205651] text-[#F8F7F2] hover:bg-[#18423E]"
                      }`}
                    >
                      {!product.inStock
                        ? "Details"
                        : lang === "ta"
                        ? "வெட்டைத் தேர்"
                        : "Choose cut"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!hasActiveFilter && matchingProducts.length > 6 && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={onToggleShowAllCatch}
              className="min-h-[46px] rounded-full border border-[#DCE3DD] bg-white px-6 text-sm font-semibold text-[#102B2E] hover:bg-[#E7EFE9] cursor-pointer"
            >
              {showAllCatch
                ? "Show featured 6 cuts"
                : `View all catch (${matchingProducts.length})`}
            </button>
          </div>
        )}
      </section>

      {/* 5. LOCAL SHOP CARDS */}
      <section id="local-shops" aria-label="Local fish shops" className="space-y-5 scroll-mt-24">
        <div className="border-b border-[#DCE3DD] pb-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#102B2E] tracking-tight">
            {lang === "ta" ? "உள்ளூர் மீன் கடைகள்" : "Local fish shops"}
          </h2>
          <p className="text-sm text-[#102B2E]/70 mt-1">
            {visibleShops.length} neighborhood{" "}
            {visibleShops.length === 1 ? "shop" : "shops"} in Coimbatore
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleShops.map(({ shop, avail }) => (
            <article
              key={shop.id}
              className="overflow-hidden rounded-2xl border border-[#DCE3DD] bg-white flex flex-col justify-between"
            >
              <div>
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#E7EFE9]">
                  <Image
                    src={shop.coverImage || "/images/seer-fish.webp"}
                    alt={shop.name}
                    fill
                    sizes="(max-width: 640px) 100vw, 33vw"
                    unoptimized={isApiMediaUrl(shop.coverImage)}
                    className={`object-cover ${!avail.isOpen ? "grayscale opacity-65" : ""}`}
                  />
                </div>
                <div className="p-4 sm:p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-lg sm:text-xl font-medium text-[#102B2E] leading-snug">
                      {shop.name}
                    </h3>
                    {shop.reviewCount > 0 && shop.rating > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E7EFE9] px-2.5 py-0.5 text-xs font-bold text-[#102B2E] shrink-0">
                        <Star className="h-3 w-3 fill-[#205651] text-[#205651]" />
                        {shop.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#102B2E]/75">
                    {shop.deliveryEnabled !== false
                      ? `Delivery & pickup · ${shop.area || "Coimbatore"}`
                      : `Self-pickup only · ${shop.area || "Coimbatore"}`}
                  </p>
                  <p className="text-xs font-semibold flex items-center gap-1.5 text-[#102B2E]/80">
                    <Clock className="h-3.5 w-3.5 text-[#205651]" />
                    {avail.isOpen
                      ? "Open now"
                      : `Currently closed · ${avail.nextOpenLabel}`}
                  </p>
                </div>
              </div>

              <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-3 border-t border-[#DCE3DD]/70">
                <button
                  type="button"
                  onClick={() => onViewShop(shop.id)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-[#205651] bg-white text-sm font-semibold text-[#205651] hover:bg-[#205651] hover:text-[#F8F7F2] transition cursor-pointer"
                >
                  {lang === "ta" ? "மீன்களைப் பார்" : "View catch"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 6. RESTRAINED CUSTOMER REVIEWS */}
      <section aria-label="Customer feedback" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DCE3DD] pb-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#102B2E] tracking-tight">
              {lang === "ta" ? "வாடிக்கையாளர் கருத்துகள்" : "From neighborhood kitchens"}
            </h2>
            <p className="text-xs text-[#102B2E]/70 mt-1">
              Honest feedback on freshness, cuts, and packing.
            </p>
          </div>
          <button
            type="button"
            onClick={onWriteReview}
            className="min-h-[42px] rounded-full border border-[#DCE3DD] bg-white px-4 text-xs font-semibold text-[#102B2E] hover:bg-[#E7EFE9] cursor-pointer"
          >
            Write a review
          </button>
        </div>

        {reviews.length === 0 ? (
          <p className="text-sm text-[#102B2E]/70 py-4">
            No customer reviews yet.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {reviews.slice(0, 3).map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-[#DCE3DD] bg-white p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#102B2E]">{rev.customerName}</p>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#205651]">
                    <Star className="h-3.5 w-3.5 fill-[#205651]" /> {rev.rating}
                  </span>
                </div>
                <p className="text-sm text-[#102B2E]/80 leading-relaxed">{rev.comment}</p>
                {rev.productName && (
                  <p className="text-xs font-medium text-[#205651]">{rev.productName}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
