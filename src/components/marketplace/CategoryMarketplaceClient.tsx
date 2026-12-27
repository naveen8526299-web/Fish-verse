"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  CheckCircle2,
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
  ITEM_CATEGORY_META,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import { computeShopAvailability } from "@/lib/shop-availability";
import type { SeoCategoryDef } from "@/lib/seo-config";
import type { ShopAdRow } from "@/lib/categories-db";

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
  }, [products, shops, search, inStockOnly, openNowOnly, fulfillment, maxPrice, sortBy, now]);

  return (
    <>
      {/* Category Banner */}
      <header className="relative overflow-hidden bg-[#031628] text-white">
        <Image
          src={category.imageUrl}
          alt={category.nameEn}
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-30"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-7 sm:px-6 space-y-4">
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/15 backdrop-blur px-3.5 text-sm font-bold text-white hover:bg-white/25"
          >
            <ArrowLeft className="h-4 w-4" /> All Categories
          </Link>
          <div className="space-y-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold text-white"
              style={{ backgroundColor: category.accentColor }}
            >
              {category.emoji} {category.nameTa}
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold">{category.headline}</h1>
            <p className="max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
              {category.description}
            </p>
          </div>

          {/* Switch categories without returning to homepage */}
          <nav aria-label="Switch category" className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {allCategories.map((other) => (
              <Link
                key={other.slug}
                href={`/category/${other.slug}`}
                className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-extrabold transition ${
                  other.slug === category.slug
                    ? "bg-white text-[#031628] shadow"
                    : "bg-white/10 text-slate-100 hover:bg-white/20"
                }`}
              >
                {other.emoji} {other.nameEn}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-7">
        {/* Sponsored Category Banner */}
        {ads.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {ads.map((ad) => (
              <div
                key={ad.id}
                className="rounded-2xl bg-gradient-to-r from-[#0B2742] to-[#123A5A] p-4 text-white ring-1 ring-amber-400/40 flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-[#031628] uppercase">
                    <Megaphone className="h-3 w-3" /> Sponsored • {ad.shop_name}
                  </span>
                  <h2 className="font-display text-base font-extrabold">{ad.title}</h2>
                  {ad.subtitle && <p className="text-xs text-slate-200">{ad.subtitle}</p>}
                </div>
                <span className="shrink-0 rounded-xl bg-[#FC8019] px-3 py-2 text-xs font-extrabold text-white">
                  {ad.cta_label}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Search & Interactive Filter Bar */}
        <section className="rounded-3xl bg-white p-4 ring-1 ring-slate-200 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${category.nameEn.toLowerCase()} items or shops...`}
                className="w-full min-h-[44px] rounded-xl bg-slate-50 pl-10 pr-3 text-sm text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
              />
            </div>
            <select
              aria-label="Sort products and shops"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="min-h-[44px] rounded-xl bg-slate-50 px-3 text-xs font-bold text-[#0F2942] ring-1 ring-slate-200"
            >
              <option value="default">Sort: Recommended</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-extrabold text-slate-600">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Filters:
            </span>
            <button
              type="button"
              onClick={() => setInStockOnly((v) => !v)}
              className={`min-h-[36px] rounded-full px-3 font-bold cursor-pointer ${
                inStockOnly ? "bg-emerald-600 text-white" : "bg-slate-100 text-[#0F2942]"
              }`}
            >
              In Stock Only
            </button>
            <button
              type="button"
              onClick={() => setOpenNowOnly((v) => !v)}
              className={`min-h-[36px] rounded-full px-3 font-bold cursor-pointer ${
                openNowOnly ? "bg-sky-700 text-white" : "bg-slate-100 text-[#0F2942]"
              }`}
            >
              Open Now
            </button>
            {(["all", "delivery", "pickup"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFulfillment(f)}
                className={`min-h-[36px] rounded-full px-3 font-bold capitalize cursor-pointer ${
                  fulfillment === f ? "bg-[#0F2942] text-white" : "bg-slate-100 text-[#0F2942]"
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
                className={`min-h-[36px] rounded-full px-3 font-bold cursor-pointer ${
                  maxPrice === cap ? "bg-[#FC8019] text-white" : "bg-slate-100 text-[#0F2942]"
                }`}
              >
                {cap === 0 ? "Any Price" : `≤ ₹${cap}`}
              </button>
            ))}
          </div>
        </section>

        {/* Shops Selling This Category */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold text-[#031628] flex items-center gap-2">
              <Store className="h-5 w-5 text-[#FC8019]" />
              {category.nameEn} Shops ({filteredShops.length})
            </h2>
          </div>
          {filteredShops.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-slate-200 space-y-2">
              <p className="font-display text-base font-extrabold text-[#0F2942]">
                No live shops match your filters for {category.nameEn} yet.
              </p>
              <p className="text-sm text-slate-600">
                Own a {category.nameEn.toLowerCase()} shop in Coimbatore? Register on FissoFish Partner to launch your own storefront.
              </p>
              <Link
                href="/partner"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#0F2942] px-5 text-sm font-extrabold text-white"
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
                  className="rounded-3xl bg-white p-4 ring-1 ring-slate-200 hover:ring-[#FC8019] shadow-xs transition space-y-3"
                >
                  <div className="relative h-40 w-full overflow-hidden rounded-2xl bg-slate-100">
                    <Image
                      src={shop.coverImage || category.imageUrl}
                      alt={shop.name}
                      fill
                      sizes="(max-width: 640px) 100vw, 360px"
                      className="object-cover"
                    />
                    <span
                      className={`absolute top-2.5 right-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        avail.isOpen
                          ? "bg-emerald-600 text-white"
                          : "bg-rose-600 text-white"
                      }`}
                    >
                      {avail.isOpen ? "OPEN" : "CLOSED"}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-extrabold text-[#031628] truncate">
                        {shop.name}
                      </h3>
                      {shop.reviewCount > 0 && shop.rating > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-extrabold text-emerald-800 shrink-0">
                          <Star className="h-3 w-3 fill-emerald-600 text-emerald-600" />
                          {shop.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#0F766E] shrink-0" />
                      {shop.area || shop.city || "Coimbatore"}
                    </p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {shop.deliveryEnabled !== false && (
                        <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-900">
                          Delivery
                        </span>
                      )}
                      {shop.allowPickup !== false && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#0F2942]">
                          Self-Pickup
                        </span>
                      )}
                      {shop.isVerified && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> Verified
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-bold text-slate-500 pt-0.5">
                      {cats.map((c) => `${ITEM_CATEGORY_META[c].emoji} ${ITEM_CATEGORY_META[c].labelEn}`).join(" • ")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Available Products Grid */}
        <section className="space-y-4">
          <h2 className="font-display text-xl font-extrabold text-[#031628]">
            Products ({filteredProducts.length})
          </h2>
          {filteredProducts.length === 0 ? (
            <p className="rounded-2xl bg-white p-5 text-sm text-slate-600 ring-1 ring-slate-200">
              No products match the selected filters right now.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {filteredProducts.map(({ product, shop, display }) => (
                <Link
                  key={product.id}
                  href={`/product/${encodeURIComponent(product.id)}`}
                  className="rounded-2xl bg-white p-3 ring-1 ring-slate-200 hover:ring-[#FC8019] shadow-xs space-y-2 transition"
                >
                  <div className="relative h-36 w-full overflow-hidden rounded-xl bg-slate-100">
                    <Image
                      src={product.imageUrl || category.imageUrl}
                      alt={`${product.name} (${product.tamilName || ""})`}
                      fill
                      sizes="(max-width: 640px) 100vw, 260px"
                      className="object-cover"
                    />
                    {!product.inStock && (
                      <span className="absolute inset-0 flex items-center justify-center bg-slate-900/55 text-xs font-extrabold text-white">
                        SOLD OUT
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-extrabold text-[#031628] line-clamp-1">
                      {product.name}
                    </h3>
                    <p className="text-xs font-semibold text-[#0F766E] line-clamp-1">
                      {product.tamilName}
                    </p>
                    <p className="text-[11px] text-slate-500 line-clamp-1">
                      {shop?.name || "Verified Partner"}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-sm font-extrabold text-[#0F2942]">
                      ₹{display.price} / {display.unitEn}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        product.inStock
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-rose-100 text-rose-900"
                      }`}
                    >
                      {product.inStock ? "In Stock" : "Out"}
                    </span>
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
