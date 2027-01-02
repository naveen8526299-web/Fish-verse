"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, SlidersHorizontal, Store } from "lucide-react";
import { getProductDisplayPrice } from "@/lib/cart-utils";
import { matchesBilingualSearch } from "@/lib/search-aliases";
import { rankSmartRecommendations } from "@/lib/intelligence-engine";
import {
  isApiMediaUrl,
  ITEM_CATEGORY_META,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";

export function SearchMarketplaceClient({
  initialQuery = "",
  shops,
  products,
}: {
  initialQuery?: string;
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"relevance" | "price_asc" | "price_desc">("relevance");

  const activeShops = useMemo(
    () => shops.filter((s) => s.status === "active" && !s.isDemo),
    [shops]
  );
  const shopMap = useMemo(() => new Map(activeShops.map((s) => [s.id, s])), [activeShops]);
  const liveProducts = useMemo(
    () => products.filter((p) => shopMap.has(p.shopId)),
    [products, shopMap]
  );

  const matchedProducts = useMemo(() => {
    const q = query.trim();
    return liveProducts
      .filter((p) => {
        if (inStockOnly && !p.inStock) return false;
        if (category !== "all" && String(p.itemCategory || "fish") !== category) return false;
        if (!q) return true;
        const cat = String(p.itemCategory || "fish");
        const safeWaterType = cat === "fish" ? p.waterType || "" : "";
        const hay = `${p.name} ${p.tamilName || ""} ${p.description || ""} ${cat} ${safeWaterType} ${(p.cutOptions || []).join(" ")}`;
        return matchesBilingualSearch(hay, q);
      })
      .sort((a, b) => {
        const pa = getProductDisplayPrice(a).price;
        const pb = getProductDisplayPrice(b).price;
        if (sortBy === "price_asc") return pa - pb;
        if (sortBy === "price_desc") return pb - pa;
        return Number(b.inStock) - Number(a.inStock);
      });
  }, [liveProducts, shopMap, query, category, inStockOnly, sortBy]);

  const matchedShops = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return activeShops.filter((s) =>
      matchesBilingualSearch(`${s.name} ${s.area || ""} ${s.address || ""} ${s.tagline || ""}`, q)
    );
  }, [activeShops, query]);

  const fallbackRecs = useMemo(() => {
    const activeIds = new Set(activeShops.map((s) => s.id));
    return rankSmartRecommendations(liveProducts, activeIds, { limit: 4 })
      .map((r) => liveProducts.find((p) => p.id === r.id))
      .filter((x): x is MarketplaceProduct => Boolean(x));
  }, [activeShops, liveProducts]);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white p-4 sm:p-5 ring-1 ring-[#DCE3DD] space-y-3">
        <div className="relative">
          <Search className="absolute left-4 top-3.5 h-5 w-5 text-[#205651]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search meen, fish, kozhi, chicken, aatu kari, mutton, muttai, prawns, or shop..."
            aria-label="Search FissoFish marketplace"
            className="w-full min-h-[50px] rounded-2xl bg-[#F8F7F2] pl-12 pr-4 text-sm sm:text-base font-semibold text-[#102B2E] ring-1 ring-[#DCE3DD] focus:outline-none focus:ring-2 focus:ring-[#205651]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {[
            { k: "all", lbl: "All" },
            { k: "fish", lbl: "Fish & Seafood" },
            { k: "chicken", lbl: "Chicken" },
            { k: "mutton", lbl: "Mutton" },
            { k: "eggs_marinades", lbl: "Eggs" },
          ].map((c) => (
            <button
              key={c.k}
              type="button"
              onClick={() => setCategory(c.k)}
              className={`min-h-[38px] rounded-full px-3.5 font-extrabold cursor-pointer ${
                category === c.k
                  ? "bg-[#102B2E] text-white"
                  : "bg-[#F8F7F2] text-[#102B2E] ring-1 ring-[#DCE3DD]"
              }`}
            >
              {c.lbl}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setInStockOnly((v) => !v)}
            className={`min-h-[38px] rounded-full px-3.5 font-extrabold cursor-pointer inline-flex items-center gap-1 ${
              inStockOnly
                ? "bg-[#205651] text-white"
                : "bg-white text-[#102B2E] ring-1 ring-[#DCE3DD]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> In Stock Only
          </button>
          <div role="group" aria-label="Sort search results" className="inline-flex items-center gap-1 rounded-full bg-[#F8F7F2] p-0.5 ring-1 ring-[#DCE3DD]">
            {(
              [
                { k: "relevance", lbl: "Relevance" },
                { k: "price_asc", lbl: "Price ↑" },
                { k: "price_desc", lbl: "Price ↓" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.k}
                type="button"
                aria-pressed={sortBy === opt.k}
                onClick={() => setSortBy(opt.k)}
                className={`min-h-[34px] rounded-full px-3 text-xs font-extrabold cursor-pointer transition ${
                  sortBy === opt.k
                    ? "bg-white text-[#102B2E] shadow-xs ring-1 ring-[#DCE3DD]"
                    : "text-[#2E4649] hover:text-[#102B2E]"
                }`}
              >
                {opt.lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className="text-slate-500 font-semibold py-1">Try:</span>
          {["Vanjaram", "Meen", "Kozhi", "Prawns", "Crab", "Aatu kari", "Muttai"].map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setQuery(chip)}
              className="rounded-full bg-[#E7EFE9] px-2.5 py-1 font-bold text-[#102B2E] cursor-pointer hover:bg-[#d7e5dc]"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {matchedShops.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-extrabold text-[#102B2E]">
            Matching Shops ({matchedShops.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {matchedShops.map((shop) => (
              <Link
                key={shop.id}
                href={`/shop/${encodeURIComponent(shop.slug)}`}
                className="rounded-2xl bg-white p-4 ring-1 ring-[#DCE3DD] hover:ring-[#205651] flex items-center gap-3"
              >
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E7EFE9] text-[#205651]">
                  <Store className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-display font-extrabold text-sm truncate">{shop.name}</p>
                  <p className="text-xs text-[#2E4649] truncate">{shop.area || "Coimbatore"}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#102B2E]">
            {query.trim()
              ? `Results for "${query.trim()}" (${matchedProducts.length})`
              : `All Available Picks (${matchedProducts.length})`}
          </h2>
        </div>

        {matchedProducts.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#DCE3DD] space-y-4">
            <p className="text-sm font-bold text-[#102B2E]">
              No matching products found for &ldquo;{query}&rdquo;.
            </p>
            <p className="text-xs text-[#2E4649]">
              Try Tamil/Tanglish terms like meen, kozhi, vanjaram, eraal, or explore available picks below.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("all");
                setInStockOnly(false);
              }}
              className="min-h-[42px] rounded-xl bg-[#205651] px-4 text-xs font-extrabold text-white cursor-pointer"
            >
              Reset Search
            </button>
            {fallbackRecs.length > 0 && (
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 pt-3 text-left">
                {fallbackRecs.map((p) => {
                  const d = getProductDisplayPrice(p);
                  return (
                    <Link
                      key={`fb-${p.id}`}
                      href={`/product/${encodeURIComponent(p.id)}`}
                      className="rounded-2xl bg-[#F8F7F2] p-3 ring-1 ring-[#DCE3DD] space-y-1"
                    >
                      <p className="font-display text-xs font-extrabold truncate">{p.name}</p>
                      <p className="font-mono text-xs font-bold text-[#205651]">₹{d.price}/{d.unitEn}</p>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {matchedProducts.slice(0, 48).map((p) => {
              const d = getProductDisplayPrice(p);
              const shop = shopMap.get(p.shopId);
              const meta = ITEM_CATEGORY_META[(p.itemCategory || "fish") as keyof typeof ITEM_CATEGORY_META];
              return (
                <Link
                  key={p.id}
                  href={`/product/${encodeURIComponent(p.id)}`}
                  className="group overflow-hidden rounded-3xl bg-white ring-1 ring-[#DCE3DD] hover:shadow-md transition flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-[#F8F7F2]">
                    <Image
                      src={p.imageUrl || meta?.imageUrl || "/images/seer-fish.webp"}
                      alt={p.name}
                      fill
                      sizes="(max-width: 640px) 50vw, 280px"
                      unoptimized={isApiMediaUrl(p.imageUrl)}
                      className="object-cover"
                    />
                    {!p.inStock && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-[11px] font-extrabold text-white">
                        SOLD OUT
                      </span>
                    )}
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-extrabold text-[#102B2E] line-clamp-1">{p.name}</p>
                      <p className="text-xs text-[#205651] font-semibold line-clamp-1">{p.tamilName}</p>
                      <p className="text-[11px] text-[#2E4649] line-clamp-1">{shop?.name}</p>
                    </div>
                    <p className="font-mono text-sm font-extrabold text-[#102B2E] pt-1 border-t border-[#E7EFE9]">
                      ₹{d.price}<span className="text-[11px] font-normal text-[#2E4649]">/{d.unitEn}</span>
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
