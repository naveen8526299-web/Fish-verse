"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, ShoppingBag, Store, Zap } from "lucide-react";
import { trackAddToCart } from "@/lib/analytics-client";
import { estimateNetYield } from "@/lib/marketplace-types";

type EnabledPackOption = { grams: number; label: string; price: number };

export function ProductActionsClient({
  productId,
  productName,
  category,
  shopId,
  shopSlug,
  shopName,
  inStock,
  shopIsOpen = true,
  nextOpenLabel,
  allowClosedPreorder = false,
  openAlternativeShop,
  cleanedYieldPct,
  packs,
  cutOptions,
}: {
  productId: string;
  productName: string;
  category: string;
  shopId: string;
  shopSlug: string;
  shopName: string;
  inStock: boolean;
  shopIsOpen?: boolean;
  nextOpenLabel?: string;
  allowClosedPreorder?: boolean;
  openAlternativeShop?: { slug: string; name: string } | null;
  cleanedYieldPct?: number;
  packs: EnabledPackOption[];
  cutOptions: string[];
}) {
  const [selectedPack, setSelectedPack] = useState<EnabledPackOption>(
    packs[0] || { label: "500 g", grams: 500, price: 0 }
  );
  const [selectedCut, setSelectedCut] = useState<string>(cutOptions[0] || "Curry Cut");

  const netEst =
    cleanedYieldPct && cleanedYieldPct > 0
      ? Math.round((selectedPack.grams * cleanedYieldPct) / 100)
      : estimateNetYield(selectedCut, selectedPack.grams).netGrams;
  const effectiveYieldPct =
    cleanedYieldPct && cleanedYieldPct > 0
      ? Math.round(cleanedYieldPct)
      : Math.round((netEst / Math.max(1, selectedPack.grams)) * 100);

  const buildOrderHref = (buyNow: boolean) => {
    const qs = new URLSearchParams({
      add: productId,
      weight: String(selectedPack.grams),
      cut: selectedCut,
    });
    if (buyNow) qs.set("checkout", "1");
    return `/shop/${encodeURIComponent(shopSlug)}?${qs.toString()}`;
  };

  const handleTrackAdd = () => {
    trackAddToCart({
      productId,
      shopId,
      name: productName,
      category,
      price: selectedPack.price,
      weightGrams: selectedPack.grams,
      shopName,
    });
  };

  const blockedClosed = !shopIsOpen && !allowClosedPreorder;

  return (
    <div className="space-y-3.5">
      {!shopIsOpen && (
        <div
          role="status"
          className="rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-300 text-xs text-amber-950 space-y-1.5"
        >
          <p className="font-extrabold flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-[#F36A21] shrink-0" />
            {shopName} is currently closed
            {nextOpenLabel ? ` · ${nextOpenLabel}` : ""}
          </p>
          {openAlternativeShop && (
            <Link
              href={`/shop/${encodeURIComponent(openAlternativeShop.slug)}`}
              className="inline-flex items-center gap-1 font-extrabold text-[#16865B] underline"
            >
              <Store className="h-3.5 w-3.5" />
              Order now from open shop: {openAlternativeShop.name} →
            </Link>
          )}
        </div>
      )}

      {packs.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
            Select Gross Weight
          </p>
          <div className="flex flex-wrap gap-2">
            {packs.map((pk) => {
              const active = pk.grams === selectedPack.grams;
              return (
                <button
                  key={pk.grams}
                  type="button"
                  onClick={() => setSelectedPack(pk)}
                  className={`min-h-[44px] rounded-xl px-3.5 font-mono text-xs font-extrabold transition cursor-pointer ${
                    active
                      ? "bg-[#14283F] text-white ring-2 ring-[#14283F]"
                      : "bg-[#FAF8F5] text-[#14283F] ring-1 ring-slate-200 hover:bg-orange-50"
                  }`}
                >
                  {pk.label}: ₹{pk.price}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Dynamic Gross → Cleaned Net Yield Transparency */}
      <div className="rounded-xl bg-emerald-50/90 px-3 py-2 ring-1 ring-emerald-200 text-xs text-[#14283F]">
        <p className="font-extrabold text-[#16865B]">
          {selectedPack.grams}g whole → ~{netEst}g cleaned (~{effectiveYieldPct}% yield)
        </p>
        <p className="text-[11px] text-slate-700 mt-0.5">
          Price is billed on gross pack weight before cleaning; any scale adjustment is confirmed before dispatch.
        </p>
      </div>

      {cutOptions.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
            Cut &amp; Cleaning Style
          </p>
          <div className="flex flex-wrap gap-1.5">
            {cutOptions.map((c) => {
              const active = c === selectedCut;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedCut(c)}
                  className={`min-h-[40px] rounded-xl px-3 text-xs font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#16865B] text-white"
                      : "bg-slate-100 text-[#14283F] hover:bg-slate-200"
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!inStock ? (
        <div className="rounded-2xl bg-rose-50 p-3.5 text-center text-sm font-extrabold text-rose-900 ring-1 ring-rose-200">
          Currently Out of Stock at {shopName}
        </div>
      ) : blockedClosed ? (
        <div className="space-y-2">
          <button
            type="button"
            disabled
            className="w-full min-h-[48px] rounded-2xl bg-slate-200 px-4 text-sm font-extrabold text-slate-600 cursor-not-allowed"
          >
            Currently Closed — Ordering Paused
          </button>
          {openAlternativeShop && (
            <Link
              href={`/shop/${encodeURIComponent(openAlternativeShop.slug)}`}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#16865B] px-4 text-sm font-extrabold text-white hover:bg-[#126c49]"
            >
              Browse Open Shop: {openAlternativeShop.name} →
            </Link>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
          <Link
            href={buildOrderHref(false)}
            onClick={handleTrackAdd}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#14283F] px-4 text-sm font-extrabold text-white shadow hover:bg-[#1f3b5b]"
          >
            <ShoppingBag className="h-4 w-4 text-[#F36A21]" />
            {shopIsOpen ? `Add to Cart (₹${selectedPack.price})` : `Pre-Order (₹${selectedPack.price})`}
          </Link>
          <Link
            href={buildOrderHref(true)}
            onClick={handleTrackAdd}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#F36A21] px-4 text-sm font-extrabold text-white shadow hover:bg-[#D95614]"
          >
            <Zap className="h-4 w-4" />
            {shopIsOpen ? "Buy Now" : "Book Slot"}
          </Link>
        </div>
      )}
    </div>
  );
}
