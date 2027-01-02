"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown, ChevronUp, Clock, X } from "lucide-react";
import { useHistoryOverlay } from "@/components/navigation/NavigationHistoryProvider";
import {
  computePackLineTotal,
  getProductEnabledPacks,
} from "@/lib/cart-utils";
import {
  estimateNetYield,
  isApiMediaUrl,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import type { AppLang } from "@/lib/i18n";
import { computeShopAvailability } from "@/lib/shop-availability";

export function ChooseCutPanel({
  product,
  shop,
  openAlternativeShop,
  lang,
  onClose,
  onAddToBasket,
}: {
  product: MarketplaceProduct | null;
  shop: MarketplaceShop | undefined;
  openAlternativeShop?: MarketplaceShop;
  lang: AppLang;
  onClose: () => void;
  onAddToBasket: (payload: {
    product: MarketplaceProduct;
    cutStyle: string;
    weightGrams: number;
    cleaningNote?: string;
    estimatedPrice: number;
  }) => void;
}) {
  const isOpen = Boolean(product);
  useHistoryOverlay(isOpen, onClose, "choose-cut-panel");

  const cuts = product?.cutOptions?.length
    ? product.cutOptions
    : ["Curry Cut", "Fry Slices", "Whole Cleaned"];
  const packs = product ? getProductEnabledPacks(product) : [];

  const [selectedCut, setSelectedCut] = useState<string>(cuts[0] || "Curry Cut");
  const [selectedGrams, setSelectedGrams] = useState<number>(packs[0]?.grams ?? 500);
  const [moreOptionsOpen, setMoreOptionsOpen] = useState(false);
  const [prepPref, setPrepPref] = useState("");

  // Reset cleanly whenever a new product opens
  useEffect(() => {
    if (!product) return;
    const nextCuts = product.cutOptions?.length
      ? product.cutOptions
      : ["Curry Cut", "Fry Slices", "Whole Cleaned"];
    const nextPacks = getProductEnabledPacks(product);
    setSelectedCut(nextCuts[0] || "Curry Cut");
    const default500 = nextPacks.find((pk) => pk.grams === 500);
    setSelectedGrams(default500?.grams ?? nextPacks[0]?.grams ?? 500);
    setMoreOptionsOpen(false);
    setPrepPref("");
  }, [product]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!product) return null;

  const avail = shop ? computeShopAvailability(shop, new Date()) : null;
  const shopClosed = Boolean(avail && !avail.isOpen);
  const allowClosedPreorder =
    shop?.allowTomorrowPreorder !== false && shop?.allowPreorderWhenClosed !== false;
  const blockedClosed = shopClosed && !allowClosedPreorder;

  const estimatedPrice = computePackLineTotal(product, selectedGrams);
  const estNetGrams =
    product.cleanedYieldPct && product.cleanedYieldPct > 0
      ? Math.round((selectedGrams * product.cleanedYieldPct) / 100)
      : estimateNetYield(selectedCut, selectedGrams).netGrams;
  const yieldDiff = Math.max(0, selectedGrams - estNetGrams);
  const yieldPct = Math.round((estNetGrams / Math.max(1, selectedGrams)) * 100);

  const fmtWt = (g: number) => (g >= 1000 ? `${g / 1000} kg` : `${g} g`);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#102B2E]/55 p-0 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="choose-cut-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#F8F7F2] text-[#102B2E] border border-[#DCE3DD] shadow-2xl"
      >
        {/* Calm Header with Thumbnail */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 bg-[#F8F7F2]/95 backdrop-blur-sm border-b border-[#DCE3DD] px-5 py-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-[#DCE3DD] bg-[#E7EFE9]">
              <Image
                src={product.imageUrl || "/images/seer-fish.webp"}
                alt={product.name}
                fill
                sizes="56px"
                unoptimized={isApiMediaUrl(product.imageUrl)}
                className="object-cover"
              />
            </div>
            <div className="min-w-0">
              <h2
                id="choose-cut-title"
                className="font-serif text-lg sm:text-xl font-semibold text-[#102B2E] truncate leading-tight"
              >
                {product.name}
              </h2>
              <p className="text-sm font-medium text-[#205651] truncate">
                {product.tamilName}
              </p>
              {shop && (
                <p className="text-xs text-[#102B2E]/70 truncate">{shop.name}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === "ta" ? "மூடு" : "Close"}
            className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-full border border-[#DCE3DD] bg-white text-[#102B2E] hover:bg-[#E7EFE9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {shopClosed && (
            <div className="rounded-2xl bg-[#F2EAE0] border border-[#DFD3C3] p-3.5 text-xs text-[#4E3D28] space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <Clock className="h-4 w-4 shrink-0" />
                {shop?.name} is currently closed
                {avail?.nextOpenLabel ? ` · ${avail.nextOpenLabel}` : ""}
              </p>
              {blockedClosed && openAlternativeShop && (
                <Link
                  href={`/shop/${encodeURIComponent(openAlternativeShop.slug)}`}
                  onClick={onClose}
                  className="inline-block font-bold text-[#205651] underline"
                >
                  Browse open shop: {openAlternativeShop.name} →
                </Link>
              )}
            </div>
          )}

          {/* Step 1: Choose the cut */}
          <fieldset className="space-y-2.5">
            <legend className="text-xs font-bold uppercase tracking-wider text-[#102B2E]/75">
              1. {lang === "ta" ? "வெட்டும் வகையைத் தேர்வு செய்க" : "Choose the cut"}
            </legend>
            <div className="flex flex-wrap gap-2">
              {cuts.map((cut) => {
                const active = selectedCut === cut;
                return (
                  <button
                    key={cut}
                    type="button"
                    onClick={() => setSelectedCut(cut)}
                    className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold border transition cursor-pointer ${
                      active
                        ? "bg-[#205651] border-[#205651] text-[#F8F7F2]"
                        : "bg-white border-[#DCE3DD] text-[#102B2E] hover:bg-[#E7EFE9]"
                    }`}
                  >
                    {cut}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Step 2: Choose weight */}
          <fieldset className="space-y-2.5">
            <legend className="text-xs font-bold uppercase tracking-wider text-[#102B2E]/75">
              2. {lang === "ta" ? "எடையைத் தேர்வு செய்க" : "Choose weight (before cleaning)"}
            </legend>
            <div className="grid grid-cols-3 gap-2.5">
              {(packs.length > 0
                ? packs.slice(0, 3)
                : [
                    { grams: 250, label: "250 g", price: computePackLineTotal(product, 250) },
                    { grams: 500, label: "500 g", price: computePackLineTotal(product, 500) },
                    { grams: 1000, label: "1 kg", price: computePackLineTotal(product, 1000) },
                  ]
              ).map((pk) => {
                const active = selectedGrams === pk.grams;
                return (
                  <button
                    key={pk.grams}
                    type="button"
                    onClick={() => setSelectedGrams(pk.grams)}
                    className={`min-h-[56px] rounded-2xl px-2 py-2 border text-center transition cursor-pointer ${
                      active
                        ? "bg-[#205651] border-[#205651] text-[#F8F7F2]"
                        : "bg-white border-[#DCE3DD] text-[#102B2E] hover:bg-[#E7EFE9]"
                    }`}
                  >
                    <span className="block text-sm font-bold">{pk.label}</span>
                    <span
                      className={`block font-mono text-xs mt-0.5 ${
                        active ? "text-[#E7EFE9]" : "text-[#102B2E]/70"
                      }`}
                    >
                      Est. ₹{pk.price}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Immediate Weight & Price Transparency Box */}
          <div className="rounded-2xl bg-[#E7EFE9] border border-[#DCE3DD] p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#102B2E]/80">
                {lang === "ta" ? "சுத்தம் செய்வதற்கு முன் எடை" : "Weight before cleaning"}
              </span>
              <span className="font-mono font-bold text-[#102B2E]">
                {fmtWt(selectedGrams)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#102B2E]/80">
                {lang === "ta"
                  ? "சுத்தம் செய்த பின் உத்தேச எடை"
                  : "Estimated weight after cleaning"}
              </span>
              <span className="font-mono font-bold text-[#205651]">
                ~{fmtWt(estNetGrams)}
              </span>
            </div>
            <p className="text-[11px] text-[#102B2E]/70 pt-0.5">
              Difference of ~{fmtWt(yieldDiff)} ({100 - yieldPct}% trimming/cleaning loss; ~{yieldPct}% usable yield).
            </p>
            <div className="border-t border-[#102B2E]/10 pt-2.5 flex items-center justify-between gap-2">
              <span className="font-semibold text-[#102B2E]">
                {lang === "ta" ? "உத்தேச விலை" : "Estimated price"}
              </span>
              <span className="font-mono text-xl font-bold text-[#102B2E]">
                Est. ₹{estimatedPrice}
              </span>
            </div>
          </div>

          {/* Optional Preparation Preferences under "More options" */}
          <div className="rounded-2xl border border-[#DCE3DD] bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setMoreOptionsOpen((v) => !v)}
              aria-expanded={moreOptionsOpen}
              className="w-full min-h-[46px] px-4 flex items-center justify-between text-sm font-semibold text-[#102B2E] hover:bg-[#E7EFE9]/50 cursor-pointer"
            >
              <span>{lang === "ta" ? "மேலும் விருப்பங்கள்" : "More options"}</span>
              {moreOptionsOpen ? (
                <ChevronUp className="h-4 w-4 text-[#205651]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#205651]" />
              )}
            </button>
            {moreOptionsOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-[#DCE3DD]/70 space-y-2.5">
                <p className="text-xs text-[#102B2E]/70">
                  {lang === "ta"
                    ? "விரும்பினால் தயாரிப்பு குறிப்பைத் தேர்வு செய்க:"
                    : "Optional preparation preferences:"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(!product.itemCategory || product.itemCategory === "fish"
                    ? ["Include Head & Tail", "Skinless", "Keep Roe / Eggs"]
                    : product.itemCategory === "eggs_marinades"
                    ? ["Intact Shell Check", "Standard Pack", "Less Spice (Marinade)"]
                    : product.itemCategory === "mutton" || product.itemCategory === "pork"
                    ? ["Less Fat", "Extra Bones for Soup", "Medium Pieces"]
                    : ["Skinless", "With Skin", "Less Fat", "Medium Pieces"]
                  ).map((pref) => {
                    const active = prepPref === pref;
                    return (
                      <button
                        key={pref}
                        type="button"
                        onClick={() => setPrepPref(active ? "" : pref)}
                        className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold border cursor-pointer ${
                          active
                            ? "bg-[#205651] border-[#205651] text-[#F8F7F2]"
                            : "bg-[#F8F7F2] border-[#DCE3DD] text-[#102B2E]"
                        }`}
                      >
                        {pref}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Primary Confirm CTA */}
          <div className="pt-1 pb-[env(safe-area-inset-bottom)]">
            {!product.inStock ? (
              <button
                type="button"
                disabled
                className="w-full min-h-[50px] rounded-2xl bg-slate-200 text-sm font-bold text-slate-600 cursor-not-allowed"
              >
                {lang === "ta" ? "கையிருப்பு இல்லை" : "Currently Sold Out"}
              </button>
            ) : blockedClosed ? (
              <button
                type="button"
                disabled
                className="w-full min-h-[50px] rounded-2xl bg-slate-200 text-sm font-bold text-slate-600 cursor-not-allowed"
              >
                {lang === "ta" ? "கடை மூடப்பட்டுள்ளது" : "Shop Currently Closed"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onAddToBasket({
                    product,
                    cutStyle: selectedCut,
                    weightGrams: selectedGrams,
                    cleaningNote: prepPref || undefined,
                    estimatedPrice,
                  });
                  onClose();
                }}
                className="w-full min-h-[52px] rounded-2xl bg-[#205651] px-5 text-sm sm:text-base font-bold text-[#F8F7F2] hover:bg-[#18423E] transition cursor-pointer"
              >
                {shopClosed
                  ? `Pre-book for tomorrow • Est. ₹${estimatedPrice}`
                  : lang === "ta"
                  ? `கூடையில் சேர்க்க • உத்தேச ₹${estimatedPrice}`
                  : `Add to basket • Est. ₹${estimatedPrice}`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
