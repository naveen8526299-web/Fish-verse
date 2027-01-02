"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Megaphone,
  Search,
  SlidersHorizontal,
  Star,
  Store,
} from "lucide-react";
import { getProductDisplayPrice } from "@/lib/cart-utils";
import {
  getShopCategoriesList,
  isApiMediaUrl,
  ITEM_CATEGORY_META,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import { computeShopAvailability } from "@/lib/shop-availability";
import type { SeoCategoryDef } from "@/lib/seo-config";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import type { MarketplaceSubcategoryRow, ShopAdRow } from "@/lib/categories-db";
import { SubcategoryNavBar } from "@/components/catalog/SubcategoryNavBar";

// Distinct category-specific visual worlds (NOT identical pages with swapped titles!)
const CATEGORY_THEMES: Record<
  string,
  {
    heroBg: string;
    heroText: string;
    heroSubText: string;
    badgeBg: string;
    badgeText: string;
    accent: string;
    cta: string;
    pageBg: string;
    tagline: string;
    collectionChips: Array<{ key: string; label: string; pattern?: RegExp }>;
    gridClass: string;
    cardNote: string;
  }
> = {
  fish: {
    heroBg: "linear-gradient(125deg, #082F49 0%, #0C4A6E 55%, #0F766E 100%)",
    heroText: "#F8FAFC",
    heroSubText: "#E0F2FE",
    badgeBg: "#E0F2FE",
    badgeText: "#0C4A6E",
    accent: "#0C4A6E",
    cta: "#0C4A6E",
    pageBg: "#F4FAFC",
    tagline: "Fresh Catch. Fresh Taste. Fresh Everyday.",
    collectionChips: [
      { key: "all", label: "All Catch" },
      { key: "sea", label: "Sea Fish", pattern: /vanjaram|seer|sankara|ayala|pomfret|tuna|sea/i },
      { key: "dam", label: "Dam / Freshwater", pattern: /rohu|catla|viral|murrel|tilapia|dam|kendai/i },
      { key: "shellfish", label: "Prawns & Crab", pattern: /prawn|shrimp|crab|squid|lobster|nandu|eraal/i },
      { key: "fry", label: "Fry Slices", pattern: /fry|slice|steak/i },
      { key: "curry", label: "Curry Cuts", pattern: /curry|kulambu|whole/i },
    ],
    gridClass: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
    cardNote: "Gross-to-net yield varies by cut",
  },
  seafood: {
    heroBg: "linear-gradient(125deg, #06394A 0%, #0E7490 100%)",
    heroText: "#F8FAFC",
    heroSubText: "#CFFAFE",
    badgeBg: "#CFFAFE",
    badgeText: "#0E7490",
    accent: "#0E7490",
    cta: "#0E7490",
    pageBg: "#F3FBFC",
    tagline: "Prawns, Crab & Coastal Shellfish Cleaned Fresh.",
    collectionChips: [
      { key: "all", label: "All Seafood" },
      { key: "prawns", label: "Prawns", pattern: /prawn|shrimp|eraal/i },
      { key: "crab", label: "Crabs", pattern: /crab|nandu/i },
      { key: "squid", label: "Squid / Kanava", pattern: /squid|kanava|octopus/i },
    ],
    gridClass: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
    cardNote: "Deveined / shell-cleaned options per shop",
  },
  chicken: {
    heroBg: "linear-gradient(125deg, #431407 0%, #9A3412 65%, #C2410C 100%)",
    heroText: "#FFFBEB",
    heroSubText: "#FFEDD5",
    badgeBg: "#FFEDD5",
    badgeText: "#9A3412",
    accent: "#9A3412",
    cta: "#C2410C",
    pageBg: "#FFF9F2",
    tagline: "Fresh Chicken. Your Favourite Cuts.",
    collectionChips: [
      { key: "all", label: "All Chicken" },
      { key: "curry", label: "Curry Cut", pattern: /curry|whole|broiler/i },
      { key: "boneless", label: "Boneless & Breast", pattern: /boneless|breast|cube/i },
      { key: "biryani", label: "Biryani Specials", pattern: /biryani|leg|drumstick/i },
      { key: "country", label: "Naatu Kozhi", pattern: /naatu|nattu|country/i },
      { key: "skinless", label: "Skinless", pattern: /skinless/i },
    ],
    gridClass: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
    cardNote: "Cut fresh after order • Skinless / With-Skin options",
  },
  mutton: {
    heroBg: "linear-gradient(125deg, #2D0611 0%, #881337 65%, #9F1239 100%)",
    heroText: "#FFF1F2",
    heroSubText: "#FFE4E6",
    badgeBg: "#FFE4E6",
    badgeText: "#881337",
    accent: "#881337",
    cta: "#BE123C",
    pageBg: "#FFF7F8",
    tagline: "Premium Mutton. Perfect for Every Occasion.",
    collectionChips: [
      { key: "all", label: "All Mutton" },
      { key: "curry", label: "Curry Cut", pattern: /curry|goat|bone-in/i },
      { key: "biryani", label: "Biryani Cuts", pattern: /biryani|shoulder|leg/i },
      { key: "boneless", label: "Boneless", pattern: /boneless/i },
      { key: "chops", label: "Chops & Ribs", pattern: /chop|rib/i },
      { key: "keema", label: "Keema / Liver / Paya", pattern: /keema|mince|liver|brain|paya|soup/i },
    ],
    gridClass: "grid gap-5 md:grid-cols-2",
    cardNote: "Heritage goat cuts • Bone-in, boneless & keema",
  },
  eggs: {
    heroBg: "linear-gradient(125deg, #143323 0%, #166534 65%, #15803D 100%)",
    heroText: "#F0FDF4",
    heroSubText: "#DCFCE7",
    badgeBg: "#DCFCE7",
    badgeText: "#166534",
    accent: "#166534",
    cta: "#15803D",
    pageBg: "#F5FBF6",
    tagline: "Farm-Fresh Country Eggs, Trays & Daily Essentials.",
    collectionChips: [
      { key: "all", label: "All Packs" },
      { key: "country", label: "Country Eggs", pattern: /country|naatu|nattu/i },
      { key: "white", label: "White & Farm Eggs", pattern: /white|brown|farm|regular/i },
      { key: "duck", label: "Duck & Quail", pattern: /duck|quail|kaadai/i },
      { key: "trays", label: "Bulk Trays (30 pcs)", pattern: /30|tray|bulk/i },
    ],
    gridClass: "grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
    cardNote: "Pack-checked fresh essentials",
  },
  pork: {
    heroBg: "linear-gradient(125deg, #3B0724 0%, #831843 100%)",
    heroText: "#FDF2F8",
    heroSubText: "#FCE7F3",
    badgeBg: "#FCE7F3",
    badgeText: "#9D174D",
    accent: "#9D174D",
    cta: "#9D174D",
    pageBg: "#FFF8FB",
    tagline: "Fresh Pork Chops, Ribs & Belly Cuts.",
    collectionChips: [{ key: "all", label: "All Pork" }],
    gridClass: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
    cardNote: "Chilled hygiene-checked cuts",
  },
  duck: {
    heroBg: "linear-gradient(125deg, #042F2E 0%, #0F766E 100%)",
    heroText: "#F0FDFA",
    heroSubText: "#CCFBF1",
    badgeBg: "#CCFBF1",
    badgeText: "#0F766E",
    accent: "#0F766E",
    cta: "#0F766E",
    pageBg: "#F3FCFA",
    tagline: "Whole Farm Duck & Tender Cuts.",
    collectionChips: [{ key: "all", label: "All Duck" }],
    gridClass: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
    cardNote: "Cleaned whole or curry cut",
  },
  quail: {
    heroBg: "linear-gradient(125deg, #2E1065 0%, #6D28D9 100%)",
    heroText: "#F5F3FF",
    heroSubText: "#EDE9FE",
    badgeBg: "#EDE9FE",
    badgeText: "#6D28D9",
    accent: "#6D28D9",
    cta: "#6D28D9",
    pageBg: "#F8F6FF",
    tagline: "Fresh Kaadai Quail & Quail Eggs.",
    collectionChips: [{ key: "all", label: "All Quail" }],
    gridClass: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
    cardNote: "Whole cleaned & split fry cuts",
  },
  turkey: {
    heroBg: "linear-gradient(125deg, #451A03 0%, #B45309 100%)",
    heroText: "#FFFBEB",
    heroSubText: "#FEF3C7",
    badgeBg: "#FEF3C7",
    badgeText: "#B45309",
    accent: "#B45309",
    cta: "#B45309",
    pageBg: "#FFFBF2",
    tagline: "Lean Turkey Cuts & Festive Whole Birds.",
    collectionChips: [{ key: "all", label: "All Turkey" }],
    gridClass: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
    cardNote: "Pre-order & fresh dressed options",
  },
  pigeon: {
    heroBg: "linear-gradient(125deg, #1E293B 0%, #334155 100%)",
    heroText: "#F8FAFC",
    heroSubText: "#E2E8F0",
    badgeBg: "#E2E8F0",
    badgeText: "#334155",
    accent: "#334155",
    cta: "#334155",
    pageBg: "#F8FAFC",
    tagline: "Specialty Poultry — Admin Approved Only.",
    collectionChips: [{ key: "all", label: "All Items" }],
    gridClass: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
    cardNote: "Available only from approved shops",
  },
};

export function CategoryMarketplaceClient({
  category,
  allCategories,
  subcategories = [],
  shops,
  products,
  ads,
}: {
  category: SeoCategoryDef;
  allCategories: SeoCategoryDef[];
  subcategories?: MarketplaceSubcategoryRow[];
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
  ads: ShopAdRow[];
}) {
  const [search, setSearch] = useState("");
  const [selectedSubcat, setSelectedSubcat] = useState("all");
  const [selectedCollection, setSelectedCollection] = useState("all");
  const [visibleLimit, setVisibleLimit] = useState(12);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [fulfillment, setFulfillment] = useState<"all" | "delivery" | "pickup">("all");
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [sortBy, setSortBy] = useState<"default" | "price_asc" | "price_desc" | "rating">("default");

  const theme = CATEGORY_THEMES[category.slug] || CATEGORY_THEMES.fish;
  const now = useMemo(() => new Date(), []);

  const filteredShops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shops
      .map((s) => ({
        shop: s,
        avail: computeShopAvailability(s, now),
        cats: getShopCategoriesList(s),
      }))
      .filter(({ shop, avail }) => {
        if (openNowOnly && !avail.isOpen) return false;
        if (fulfillment === "delivery" && shop.deliveryEnabled === false) return false;
        if (fulfillment === "pickup" && shop.allowPickup === false) return false;
        if (q) {
          const hay = `${shop.name} ${shop.area || ""} ${shop.address || ""} ${shop.tagline || ""}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "rating") return (b.shop.rating || 0) - (a.shop.rating || 0);
        return Number(b.avail.isOpen) - Number(a.avail.isOpen);
      });
  }, [shops, search, openNowOnly, fulfillment, sortBy, now]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const shopMap = new Map(shops.map((s) => [s.id, s]));
    return products
      .map((p) => {
        const shop = shopMap.get(p.shopId);
        const display = getProductDisplayPrice(p);
        const avail = shop ? computeShopAvailability(shop, now) : null;
        return { product: p, shop, display, isOpen: Boolean(avail?.isOpen) };
      })
      .filter(({ product, shop, display, isOpen }) => {
        if (inStockOnly && !product.inStock) return false;
        if (openNowOnly && !isOpen) return false;
        if (fulfillment === "delivery" && shop?.deliveryEnabled === false) return false;
        if (fulfillment === "pickup" && shop?.allowPickup === false) return false;
        if (maxPrice > 0 && display.price > maxPrice) return false;
        if (selectedSubcat !== "all") {
          const activeSub = subcategories.find((s) => s.slug === selectedSubcat);
          if (activeSub) {
            const subTokens = `${activeSub.name_en} ${activeSub.slug}`
              .toLowerCase()
              .split(/[^a-z0-9]+/)
              .filter((t) => t.length >= 3 && !["and", "the", "with", "meat", "fresh", "pack"].includes(t));
            const haySub = `${product.name} ${product.tamilName || ""} ${product.description || ""} ${(product.cutOptions || []).join(" ")} ${(product.categoryTags || []).join(" ")} ${product.waterType || ""}`.toLowerCase();
            if (subTokens.length > 0 && !subTokens.some((tok) => haySub.includes(tok))) {
              return false;
            }
          }
        }
        if (selectedCollection !== "all") {
          const chip = theme.collectionChips.find((c) => c.key === selectedCollection);
          if (chip?.pattern) {
            const hayCol = `${product.name} ${product.tamilName || ""} ${product.description || ""} ${(product.cutOptions || []).join(" ")} ${product.waterType || ""}`;
            if (!chip.pattern.test(hayCol)) return false;
          }
        }
        if (q) {
          const hay = `${product.name} ${product.tamilName || ""} ${product.description || ""} ${shop?.name || ""}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "price_asc") return a.display.price - b.display.price;
        if (sortBy === "price_desc") return b.display.price - a.display.price;
        if (sortBy === "rating") return (b.shop?.rating || 0) - (a.shop?.rating || 0);
        return Number(b.product.inStock) - Number(a.product.inStock);
      });
  }, [products, shops, search, selectedSubcat, selectedCollection, subcategories, theme.collectionChips, inStockOnly, openNowOnly, fulfillment, maxPrice, sortBy, now]);

  const displayedProducts = filteredProducts.slice(0, visibleLimit);

  return (
    <div style={{ backgroundColor: theme.pageBg }} className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col">
      <StorefrontHeader activePath={`/category/${category.slug}`} />
      {/* Distinct Category-Specific Hero Identity */}
      <header
        className="border-b border-black/10 w-full overflow-x-hidden"
        style={{ background: theme.heroBg, color: theme.heroText }}
      >
        <div className="mx-auto w-full max-w-6xl px-4 pt-5 pb-7 sm:px-6 space-y-5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white/15 px-4 text-xs font-extrabold text-white ring-1 ring-white/25 hover:bg-white/25"
            >
              <ArrowLeft className="h-4 w-4" /> Home
            </Link>
            <span className="text-xs font-bold opacity-85">
              FissoFish • {category.nameEn}
            </span>
          </div>

          <div className="grid gap-6 md:grid-cols-[1.25fr_1fr] items-center">
            <div className="space-y-3">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold"
                style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
              >
                {category.emoji} {category.nameTa}
              </span>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                {theme.tagline}
              </h1>
              <p className="text-sm sm:text-base leading-relaxed max-w-xl" style={{ color: theme.heroSubText }}>
                {category.description}
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold text-[#102B2E]">
                <span className="rounded-full bg-white px-3 py-1">
                  {filteredShops.length} Shop{filteredShops.length === 1 ? "" : "s"}
                </span>
                <span className="rounded-full bg-white px-3 py-1">
                  {filteredProducts.length} Item{filteredProducts.length === 1 ? "" : "s"}
                </span>
                <span className="rounded-full bg-white/90 px-3 py-1">
                  {theme.cardNote}
                </span>
              </div>
            </div>

            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl shadow-2xl ring-2 ring-white/30">
              <Image
                src={category.imageUrl}
                alt={category.nameEn}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 480px"
                unoptimized={isApiMediaUrl(category.imageUrl)}
                className="object-cover"
              />
            </div>
          </div>

          {/* Swiggy-Style Circular Photo Category Switcher */}
          <nav aria-label="Switch category" className="flex w-full max-w-full min-w-0 gap-3 overflow-x-auto no-scrollbar pt-1 pb-1">
            {allCategories.map((other) => {
              const active = other.slug === category.slug;
              return (
                <Link
                  key={other.slug}
                  href={`/category/${other.slug}`}
                  className="group shrink-0 flex flex-col items-center gap-1.5 w-[78px] text-center"
                >
                  <span
                    className={`relative h-14 w-14 overflow-hidden rounded-full bg-white transition-all ${
                      active
                        ? "ring-2 ring-white shadow-lg scale-105"
                        : "ring-1 ring-white/40 opacity-85 group-hover:opacity-100"
                    }`}
                  >
                    <Image
                      src={other.imageUrl}
                      alt={other.nameEn}
                      fill
                      sizes="56px"
                      unoptimized={isApiMediaUrl(other.imageUrl)}
                      className="object-cover"
                    />
                  </span>
                  <span
                    className={`text-[11px] leading-tight line-clamp-1 ${
                      active ? "font-extrabold text-white" : "font-semibold text-white/80"
                    }`}
                  >
                    {other.nameEn.split(" ")[0].replace(/[,&]+$/, "")}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl min-w-0 px-4 py-7 sm:px-6 space-y-8 flex-1">
        {/* Category-Specific Shopping Collection Tabs */}
        {theme.collectionChips.length > 1 && (
          <div className="space-y-2 w-full max-w-full min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#57534E]">
              Shop {category.nameEn} Collections
            </p>
            <div className="flex w-full max-w-full min-w-0 gap-2 overflow-x-auto pb-1 no-scrollbar">
              {theme.collectionChips.map((chip) => {
                const active = selectedCollection === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => {
                      setSelectedCollection(chip.key);
                      setVisibleLimit(12);
                    }}
                    className={`shrink-0 min-h-[44px] rounded-full px-4 text-xs font-extrabold transition cursor-pointer ${
                      active ? "text-white shadow-sm" : "bg-white text-[#1C1917] ring-1 ring-[#EAE4DC] hover:bg-[#FAF7F2]"
                    }`}
                    style={active ? { backgroundColor: theme.accent } : undefined}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Live Relational Subcategory Navigation */}
        {subcategories.length > 0 && (
          <SubcategoryNavBar
            subcategories={subcategories}
            selectedSlug={selectedSubcat}
            onSelect={setSelectedSubcat}
            accentColor={theme.accent}
          />
        )}

        {/* Clearly Labeled Sponsored Category Banner */}
        {ads.length > 0 && (
          <div className="grid gap-3.5 sm:grid-cols-2">
            {ads.map((ad) => (
              <div
                key={ad.id}
                className="rounded-3xl bg-white p-4 ring-1 ring-amber-300 shadow-sm flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-950 uppercase">
                    <Megaphone className="h-3 w-3" /> Sponsored • {ad.shop_name}
                  </span>
                  <h2 className="font-display text-base font-extrabold text-[#1C1917]">{ad.title}</h2>
                  {ad.subtitle && <p className="text-xs text-[#57534E]">{ad.subtitle}</p>}
                </div>
                <span className="shrink-0 rounded-full bg-[#D11243] px-4 py-2 text-xs font-extrabold text-white">
                  {ad.cta_label}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Warm Daylight Search & Filter Bar */}
        <section className="rounded-3xl bg-white p-4 ring-1 ring-[#EAE4DC] shadow-[0_4px_18px_rgba(28,25,23,0.04)] space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#78716C]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${category.nameEn.toLowerCase()} cuts, Tamil names, or shops...`}
                className="w-full min-h-[46px] rounded-2xl bg-[#FAF7F2] pl-10 pr-4 text-sm text-[#1C1917] ring-1 ring-[#EAE4DC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D11243]"
              />
            </div>
            <select
              aria-label="Sort products and shops"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="w-full sm:w-auto shrink-0 min-h-[46px] rounded-2xl bg-[#FAF7F2] px-4 py-2.5 text-xs font-extrabold leading-normal text-[#1C1917] ring-1 ring-[#EAE4DC] focus:outline-none focus:ring-2 focus:ring-[#D11243] cursor-pointer"
            >
              <option value="default">Sort: Recommended</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-extrabold text-[#57534E]">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Filter:
            </span>
            <button
              type="button"
              onClick={() => setInStockOnly((v) => !v)}
              className={`min-h-[38px] rounded-full px-3.5 font-bold cursor-pointer transition ${
                inStockOnly
                  ? "bg-[#047857] text-white"
                  : "bg-[#FAF7F2] text-[#1C1917] ring-1 ring-[#EAE4DC]"
              }`}
            >
              In Stock
            </button>
            <button
              type="button"
              onClick={() => setOpenNowOnly((v) => !v)}
              className={`min-h-[38px] rounded-full px-3.5 font-bold cursor-pointer transition ${
                openNowOnly
                  ? "text-white"
                  : "bg-[#FAF7F2] text-[#1C1917] ring-1 ring-[#EAE4DC]"
              }`}
              style={openNowOnly ? { backgroundColor: theme.accent } : undefined}
            >
              Open Now
            </button>
            {(["all", "delivery", "pickup"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFulfillment(f)}
                className={`min-h-[38px] rounded-full px-3.5 font-bold capitalize cursor-pointer transition ${
                  fulfillment === f
                    ? "bg-[#1C1917] text-white"
                    : "bg-[#FAF7F2] text-[#1C1917] ring-1 ring-[#EAE4DC]"
                }`}
              >
                {f === "all" ? "Delivery & Pickup" : f}
              </button>
            ))}
            {([0, 300, 500, 1000] as const).map((cap) => (
              <button
                key={cap}
                type="button"
                onClick={() => setMaxPrice(cap)}
                className={`min-h-[38px] rounded-full px-3.5 font-bold cursor-pointer transition ${
                  maxPrice === cap
                    ? "text-white"
                    : "bg-[#FAF7F2] text-[#1C1917] ring-1 ring-[#EAE4DC]"
                }`}
                style={maxPrice === cap ? { backgroundColor: theme.cta } : undefined}
              >
                {cap === 0 ? "Any Price" : `≤ ₹${cap}`}
              </button>
            ))}
          </div>
        </section>

        {/* Licious-Style Product Cards First for Delicious Browse */}
        {filteredProducts.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C1917]">
              Fresh {category.nameEn} Cuts ({filteredProducts.length})
            </h2>
            <div className={theme.gridClass}>
              {displayedProducts.map(({ product, shop, display }) => (
                <Link
                  key={product.id}
                  href={`/product/${encodeURIComponent(product.id)}`}
                  className="group overflow-hidden rounded-3xl bg-white ring-1 ring-[#EAE4DC] shadow-[0_6px_22px_rgba(28,25,23,0.05)] hover:shadow-[0_14px_30px_rgba(28,25,23,0.10)] transition-all duration-200 hover:-translate-y-0.5 flex flex-col"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#FAF7F2]">
                    <Image
                      src={product.imageUrl || category.imageUrl}
                      alt={`${product.name} (${product.tamilName || ""})`}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 280px"
                      unoptimized={isApiMediaUrl(product.imageUrl || category.imageUrl)}
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    {!product.inStock ? (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-xs font-extrabold tracking-wider text-white">
                        SOLD OUT
                      </span>
                    ) : (
                      <span
                        className="absolute bottom-2.5 right-2.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-extrabold shadow-md ring-1 ring-[#EAE4DC] group-hover:text-white transition-colors"
                        style={{ color: theme.cta }}
                      >
                        <span className="group-hover:hidden">VIEW +</span>
                        <span
                          className="hidden group-hover:inline -mx-3.5 -my-1.5 rounded-xl px-3.5 py-1.5"
                          style={{ backgroundColor: theme.cta, color: "#fff" }}
                        >
                          ORDER →
                        </span>
                      </span>
                    )}
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold text-[#1C1917] shadow-xs">
                      {display.unitEn}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-extrabold text-[#1C1917] line-clamp-1">
                        {product.name}
                      </h3>
                      <p className="text-xs font-bold line-clamp-1" style={{ color: theme.accent }}>
                        {product.tamilName}
                      </p>
                      <p className="mt-1 text-[11px] text-[#57534E] line-clamp-1">
                        {shop?.name || "Verified Partner"}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#F4EFE8]">
                      <span className="font-mono text-base font-extrabold text-[#1C1917]">
                        ₹{display.price}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          product.inStock
                            ? "bg-[#ECFDF5] text-[#047857]"
                            : "bg-[#FFF1F2] text-[#BE123C]"
                        }`}
                      >
                        {product.inStock ? "IN STOCK" : "OUT OF STOCK"}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            {filteredProducts.length > displayedProducts.length && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + 12)}
                  className="min-h-[48px] rounded-full px-6 text-xs font-extrabold text-white shadow-sm cursor-pointer"
                  style={{ backgroundColor: theme.accent }}
                >
                  Load More ({displayedProducts.length} of {filteredProducts.length})
                </button>
              </div>
            )}
          </section>
        )}

        {/* Swiggy-Style Partner Shops Grid */}
        <section className="space-y-4">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C1917] flex items-center gap-2">
            <Store className="h-5 w-5" style={{ color: theme.accent }} />
            Trusted {category.nameEn} Shops ({filteredShops.length})
          </h2>
          {filteredShops.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#EAE4DC] shadow-xs space-y-3">
              <p className="font-display text-lg font-extrabold text-[#1C1917]">
                No live {category.nameEn.toLowerCase()} shops match your filters yet.
              </p>
              <p className="text-sm text-[#57534E] max-w-md mx-auto">
                Own a {category.nameEn.toLowerCase()} shop in Coimbatore? Launch your own branded storefront and receive direct orders on FissoFish.
              </p>
              <Link
                href="/partner"
                className="inline-flex min-h-[48px] items-center rounded-full px-6 text-sm font-extrabold text-white shadow-sm"
                style={{ backgroundColor: theme.cta }}
              >
                Register Shop on FissoFish →
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredShops.map(({ shop, avail, cats }) => (
                <Link
                  key={shop.id}
                  href={`/shop/${encodeURIComponent(shop.slug)}`}
                  className="group overflow-hidden rounded-3xl bg-white ring-1 ring-[#EAE4DC] shadow-[0_6px_22px_rgba(28,25,23,0.05)] hover:shadow-[0_14px_30px_rgba(28,25,23,0.10)] transition-all duration-200 hover:-translate-y-0.5 flex flex-col"
                >
                  <div className="relative h-44 w-full overflow-hidden bg-[#FAF7F2]">
                    <Image
                      src={shop.coverImage || category.imageUrl}
                      alt={shop.name}
                      fill
                      sizes="(max-width: 640px) 100vw, 380px"
                      unoptimized={isApiMediaUrl(shop.coverImage || category.imageUrl)}
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span
                      className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold shadow ${
                        avail.isOpen
                          ? "bg-[#047857] text-white"
                          : "bg-[#BE123C] text-white"
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      {avail.isOpen ? "OPEN NOW" : "CLOSED"}
                    </span>
                  </div>
                  <div className="p-4 space-y-2 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-extrabold text-[#1C1917] truncate">
                        {shop.name}
                      </h3>
                      {shop.reviewCount > 0 && shop.rating > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#047857] px-2 py-0.5 text-xs font-extrabold text-white shrink-0">
                          <Star className="h-3 w-3 fill-white" />
                          {shop.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#57534E] flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accent }} />
                      {shop.area || shop.city || "Coimbatore"}
                      {shop.hours ? (
                        <span className="inline-flex items-center gap-1 ml-2 text-[#78716C]">
                          <Clock className="h-3 w-3" /> {shop.hours}
                        </span>
                      ) : null}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {shop.deliveryEnabled !== false && (
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                        >
                          Delivery
                        </span>
                      )}
                      {shop.allowPickup !== false && (
                        <span className="rounded-full bg-[#FAF7F2] px-2.5 py-0.5 text-[10px] font-bold text-[#1C1917] ring-1 ring-[#EAE4DC]">
                          Self-Pickup
                        </span>
                      )}
                      {shop.isVerified && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold text-[#047857]">
                          <CheckCircle2 className="h-3 w-3" /> Verified
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-semibold text-[#78716C] pt-1">
                      {cats.map((c) => `${ITEM_CATEGORY_META[c].emoji} ${ITEM_CATEGORY_META[c].labelEn}`).join(" • ")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
