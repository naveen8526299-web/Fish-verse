"use client";

import { useState } from "react";
import Link from "next/link";
import { ShoppingBag, Zap } from "lucide-react";
import { trackAddToCart } from "@/lib/analytics-client";

type EnabledPackOption = { grams: number; label: string; price: number };

export function ProductActionsClient({
  productId,
  productName,
  category,
  shopId,
  shopSlug,
  shopName,
  inStock,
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
  packs: EnabledPackOption[];
  cutOptions: string[];
}) {
  const [selectedPack, setSelectedPack] = useState<EnabledPackOption>(
    packs[0] || { label: "1 kg", grams: 1000, price: 0 }
  );
  const [selectedCut, setSelectedCut] = useState<string>(cutOptions[0] || "Standard Cut");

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

  return (
    <div className="space-y-4">
      {packs.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold uppercase text-slate-500">Select Weight / Pack</p>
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
                      ? "bg-[#0F2942] text-white ring-2 ring-[#0F2942]"
                      : "bg-slate-100 text-[#0F2942] hover:bg-slate-200"
                  }`}
                >
                  {pk.label}: ₹{pk.price}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {cutOptions.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold uppercase text-slate-500">
            Cleaning &amp; Cutting Option (Shop Configurable)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {cutOptions.map((c) => {
              const active = c === selectedCut;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedCut(c)}
                  className={`min-h-[44px] rounded-lg px-3.5 text-xs font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#205651] text-white"
                      : "bg-slate-100 text-[#102B2E] hover:bg-slate-200"
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {inStock ? (
        <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
          <Link
            href={buildOrderHref(false)}
            onClick={handleTrackAdd}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#0F2942] px-4 text-sm font-extrabold text-white shadow hover:bg-[#173a5c]"
          >
            <ShoppingBag className="h-4 w-4 text-[#FC8019]" />
            Add to Cart (₹{selectedPack.price})
          </Link>
          <Link
            href={buildOrderHref(true)}
            onClick={handleTrackAdd}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#FC8019] px-4 text-sm font-extrabold text-white shadow hover:bg-[#e56d0b]"
          >
            <Zap className="h-4 w-4" />
            Buy Now
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl bg-rose-50 p-3.5 text-center text-sm font-extrabold text-rose-900 ring-1 ring-rose-200">
          Currently Out of Stock at {shopName}
        </div>
      )}
    </div>
  );
}
