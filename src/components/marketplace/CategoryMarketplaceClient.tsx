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
import { estimateNetYield } from "@/lib/marketplace-types";
import { getProductDisplayPrice } from "@/lib/cart-utils";
import {
  getShopCategoriesList,
  ITEM_CATEGORY_META,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import { computeShopAvailability } from "@/lib/shop-availability";
import type { SeoCategoryDef } from "@/lib/seo-config";
import type { ShopAdRow } from "@/lib/categories-db";

// Warm, appetizing, daylight palettes per category (Swiggy × Licious aesthetic)
const CATEGORY_THEMES: Record<
  string,
  { from: string; badgeBg: string; badgeText: string; accent: string; softBg: string; cta: string }
> = {
  fish: { from: "#EBF7FF", badgeBg: "#E0F2FE", badgeText: "#0369A1", accent: "#0369A1", softBg: "#F0F9FF", cta: "#D11243" },
  seafood: { from: "#E6F4FA", badgeBg: "#CFFAFE", badgeText: "#0E7490", accent: "#0E7490", softBg: "#ECFEFF", cta: "#D11243" },
  chicken: { from: "#FFF4E8", badgeBg: "#FFEDD5", badgeText: "#C2410C", accent: "#C2410C", softBg: "#FFF7ED", cta: "#C2410C" },
  mutton: { from: "#FFF0F3", badgeBg: "#FFE4E6", badgeText: "#BE123C", accent: "#BE123C", softBg: "#FFF1F2", cta: "#BE123C" },
  pork: { from: "#FDF2F5", badgeBg: "#FCE7F3", badgeText: "#9D174D", accent: "#9D174D", softBg: "#FDF2F8", cta: "#9D174D" },
  duck: { from: "#ECFDF5", badgeBg: "#CCFBF1", badgeText: "#0F766E", accent: "#0F766E", softBg: "#F0FDFA", cta: "#0F766E" },
  quail: { from: "#F5F3FF", badgeBg: "#EDE9FE", badgeText: "#6D28D9", accent: "#6D28D9", softBg: "#F5F3FF", cta: "#6D28D9" },
  turkey: { from: "#FFFBEB", badgeBg: "#FEF3C7", badgeText: "#B45309", accent: "#B45309", softBg: "#FFFBEB", cta: "#B45309" },
  eggs: { from: "#F0FDF4", badgeBg: "#DCFCE7", badgeText: "#15803D", accent: "#15803D", softBg: "#F0FDF4", cta: "#15803D" },
  pigeon: { from: "#F1F5F9", badgeBg: "#E2E8F0", badgeText: "#334155", accent: "#334155", softBg: "#F8FAFC", cta: "#334155" },
};

export function CategoryMarketplaceClient({
  category,
  allCategories,
  shops,
  products,
  ads,
}: {
  category: SeoCategoryDef;
  allCategories: SeoCategoryDef[];
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
  ads: ShopAdRow[];
}) {
  const [search, setSearch] = useState("");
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

  const openAlternativeShop = useMemo(() => {
    return shops.find((s) => computeShopAvailability(s, now).isOpen);
  }, [shops, now]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const shopMap = new Map(shops.map((s) => [s.id, s]));
    return products
      .map((p) => {
        const shop = shopMap.get(p.shopId);
        const display = getProductDisplayPrice(p);
        const avail = shop ? computeShopAvailability(shop, now) : null;
        return {
          product: p,
          shop,
          display,
          avail,
          isOpen: Boolean(avail?.isOpen),
        };
      })
      .filter(({ product, shop, display, isOpen }) => {
        if (inStockOnly && (!product.inStock || !isOpen)) return false;
        if (openNowOnly && !isOpen) return false;
        if (fulfillment === "delivery" && shop?.deliveryEnabled === false) return false;
        if (fulfillment === "pickup" && shop?.allowPickup === false) return false;
        if (maxPrice > 0 && display.price > maxPrice) return false;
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
        // Open & in-stock products always appear before closed-shop items.
        const aScore = Number(a.isOpen && a.product.inStock) * 2 + Number(a.product.inStock);
        const bScore = Number(b.isOpen && b.product.inStock) * 2 + Number(b.product.inStock);
        return bScore - aScore;
      });
  }, [products, shops, search, inStockOnly, openNowOnly, fulfillment, maxPrice, sortBy, now]);

  return (
    <>
      {/* Daylight Warm Category Hero (Licious × Swiggy real food-app look) */}
      <header
        className="border-b border-[#EAE4DC]"
        style={{ background: `linear-gradient(180deg, ${theme.from} 0%, #FFFDF9 100%)` }}
      >
        <div className="mx-auto max-w-6xl px-4 pt-5 pb-6 sm:px-6 space-y-5">
          {/* Top Breadcrumb + Back */}
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white px-4 text-sm font-extrabold text-[#1C1917] ring-1 ring-[#EAE4DC] shadow-xs hover:bg-[#FFF8F4]"
            >
              <ArrowLeft className="h-4 w-4" /> All Categories
            </Link>
            <span className="text-xs font-bold text-[#57534E]">
              FissoFish • Coimbatore
            </span>
          </div>

          {/* Split Hero Content + Framed Real Photograph */}
          <div className="grid gap-5 md:grid-cols-[1.25fr_1fr] items-center">
            <div className="space-y-2.5">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold"
                style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
              >
                {category.emoji} {category.nameTa}
              </span>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#1C1917] leading-tight">
                {category.headline}
              </h1>
              <p className="text-sm sm:text-base text-[#57534E] leading-relaxed max-w-xl">
                {category.description}
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold text-[#1C1917]">
                <span className="rounded-full bg-white px-3 py-1 ring-1 ring-[#EAE4DC]">
                  {filteredShops.length} Shop{filteredShops.length === 1 ? "" : "s"}
                </span>
                <span className="rounded-full bg-white px-3 py-1 ring-1 ring-[#EAE4DC]">
                  {filteredProducts.length} Item{filteredProducts.length === 1 ? "" : "s"}
                </span>
                <span className="rounded-full bg-[#ECFDF5] px-3 py-1 text-[#047857]">
                  Cut Fresh to Order
                </span>
              </div>
            </div>

            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl shadow-[0_14px_34px_rgba(28,25,23,0.12)] ring-4 ring-white">
              <Image
                src={category.imageUrl}
                alt={category.nameEn}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 480px"
                className="object-cover"
              />
            </div>
          </div>

          {/* Swiggy-Style Circular Photo Category Switcher */}
          <nav aria-label="Switch category" className="flex gap-3 overflow-x-auto no-scrollbar pt-1 pb-1">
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
                        ? "ring-2 ring-offset-2 shadow-md scale-105"
                        : "ring-1 ring-[#EAE4DC] opacity-90 group-hover:opacity-100"
                    }`}
                    style={
                      active
                        ? ({ "--tw-ring-color": theme.accent } as React.CSSProperties)
                        : undefined
                    }
                  >
                    <Image
                      src={other.imageUrl}
                      alt={other.nameEn}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </span>
                  <span
                    className={`text-[11px] leading-tight line-clamp-1 ${
                      active ? "font-extrabold text-[#1C1917]" : "font-semibold text-[#57534E]"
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

      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 space-y-8">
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
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map(({ product, shop, display, avail, isOpen }) => {
                const netEst500 =
                  product.cleanedYieldPct && product.cleanedYieldPct > 0
                    ? Math.round((500 * product.cleanedYieldPct) / 100)
                    : estimateNetYield(product.cutOptions?.[0] || "Curry Cut", 500).netGrams;
                const shopClosed = !isOpen;
                return (
                <div
                  key={product.id}
                  className="group overflow-hidden rounded-3xl bg-white ring-1 ring-[#EAE4DC] shadow-[0_6px_22px_rgba(20,40,63,0.05)] hover:shadow-[0_14px_30px_rgba(20,40,63,0.10)] transition-all duration-200 flex flex-col"
                >
                  <Link href={`/product/${encodeURIComponent(product.id)}`} className="block">
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#FAF8F5]">
                      <Image
                        src={product.imageUrl || category.imageUrl}
                        alt={`${product.name} (${product.tamilName || ""})`}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 280px"
                        className={`object-cover transition-transform duration-300 group-hover:scale-105 ${
                          !product.inStock || shopClosed ? "grayscale opacity-65" : ""
                        }`}
                      />
                      {!product.inStock ? (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-xs font-extrabold tracking-wider text-white">
                          SOLD OUT
                        </span>
                      ) : shopClosed ? (
                        <span className="absolute inset-0 flex flex-col items-center justify-center bg-[#14283F]/65 px-2 text-center gap-0.5">
                          <span className="text-xs font-extrabold tracking-wider text-white">
                            CURRENTLY CLOSED
                          </span>
                          {avail?.nextOpenLabel && (
                            <span className="text-[10px] font-semibold text-amber-200">
                              {avail.nextOpenLabel}
                            </span>
                          )}
                        </span>
                      ) : (
                        <span
                          className="absolute bottom-2.5 right-2.5 rounded-xl bg-[#F36A21] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-md"
                        >
                          VIEW &amp; ADD
                        </span>
                      )}
                      <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold text-[#14283F] shadow-xs">
                        {display.unitEn}
                      </span>
                    </div>
                  </Link>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                    <Link href={`/product/${encodeURIComponent(product.id)}`} className="block space-y-1">
                      <h3 className="font-display text-base font-extrabold text-[#14283F] line-clamp-1">
                        {product.name}
                      </h3>
                      <p className="text-xs font-bold line-clamp-1 text-[#16865B]">
                        {product.tamilName}
                      </p>
                      <p className="text-[11px] text-slate-600 line-clamp-1">
                        {shop?.name || "Verified Partner"}
                        {shop?.deliveryEnabled !== false
                          ? ` • Delivery ₹${Math.max(0, Number(shop?.deliveryBaseFee || 0))}`
                          : " • Pickup only"}
                      </p>
                      <p className="text-[11px] font-semibold text-teal-800">
                        500g whole → ~{netEst500}g cleaned
                      </p>
                    </Link>

                    <div className="pt-2 border-t border-[#F4EFE8] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-base font-extrabold text-[#14283F]">
                          ₹{display.price}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                            !product.inStock
                              ? "bg-rose-50 text-rose-800"
                              : shopClosed
                              ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200"
                              : "bg-[#ECFDF5] text-[#16865B]"
                          }`}
                        >
                          {!product.inStock
                            ? "OUT OF STOCK"
                            : shopClosed
                            ? "CURRENTLY CLOSED"
                            : "OPEN • IN STOCK"}
                        </span>
                      </div>
                      {shopClosed && openAlternativeShop && openAlternativeShop.id !== shop?.id && (
                        <Link
                          href={`/shop/${encodeURIComponent(openAlternativeShop.slug)}`}
                          className="block text-[11px] font-extrabold text-[#F36A21] hover:underline"
                        >
                          Open now: {openAlternativeShop.name} →
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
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
    </>
  );
}
