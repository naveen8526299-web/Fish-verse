"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Heart, Minus, Plus, ShoppingBag, Zap } from "lucide-react";
import { toast } from "sonner";
import { trackAddToCart } from "@/lib/analytics-client";
import { appendPersistedCartItem } from "@/lib/cart-storage";
import {
  computeCustomisedItemTotal,
  getCategoryDefaultCustomisationGroups,
  groupCustomisationOptions,
  type CustomisationOption,
} from "@/lib/product-customisation";
import type { MarketplaceProduct } from "@/lib/marketplace-types";

type EnabledPackOption = { grams: number; label: string; price: number; inStock?: boolean };

export function ProductActionsClient({
  product,
  productId,
  productName,
  category,
  shopId,
  shopSlug,
  shopName,
  inStock,
  packs,
  cutOptions,
  customisationOptions = [],
}: {
  product: MarketplaceProduct;
  productId: string;
  productName: string;
  category: string;
  shopId: string;
  shopSlug: string;
  shopName: string;
  inStock: boolean;
  packs: EnabledPackOption[];
  cutOptions: string[];
  customisationOptions?: CustomisationOption[];
}) {
  const firstAvailablePack = packs.find((p) => p.inStock !== false) || packs[0] || { label: "1 kg", grams: 1000, price: product.pricePerKg };
  const [selectedPack, setSelectedPack] = useState<EnabledPackOption>(firstAvailablePack);
  const [selectedCut, setSelectedCut] = useState<string>(cutOptions[0] || "Standard Cut");
  const [quantity, setQuantity] = useState<number>(1);
  const [specialNote, setSpecialNote] = useState<string>("");
  const [saved, setSaved] = useState(false);
  const [savingFav, setSavingFav] = useState(false);
  const [addedBanner, setAddedBanner] = useState<{
    summary: string;
    total: number;
  } | null>(null);
  const attributedAdRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const adParam = new URLSearchParams(window.location.search).get("ad");
    if (adParam && /^[a-zA-Z0-9_-]{3,80}$/.test(adParam)) {
      attributedAdRef.current = adParam;
      fetch("/api/ads/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adId: adParam, metric: "product_view" }),
        keepalive: true,
      }).catch(() => {});
    }
  }, [productId]);

  const groups = useMemo(() => {
    if (customisationOptions.length > 0) {
      return groupCustomisationOptions(customisationOptions);
    }
    return getCategoryDefaultCustomisationGroups(category);
  }, [customisationOptions, category]);

  const [selectedByGroup, setSelectedByGroup] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    const initialGroups =
      customisationOptions.length > 0
        ? groupCustomisationOptions(customisationOptions)
        : getCategoryDefaultCustomisationGroups(category);
    for (const g of initialGroups) {
      const def = g.options.find((o) => o.isDefault && o.inStock !== false) || g.options.find((o) => o.inStock !== false);
      if (def) init[g.groupName] = def.id;
    }
    return init;
  });

  const selectedOptions = useMemo(() => {
    const list: CustomisationOption[] = [];
    for (const g of groups) {
      const optId = selectedByGroup[g.groupName];
      const found = g.options.find((o) => o.id === optId);
      if (found) list.push(found);
    }
    return list;
  }, [groups, selectedByGroup]);

  const extraChargePerUnit = selectedOptions.reduce(
    (sum, o) => sum + Math.max(0, Number(o.extraChargeInr || 0)),
    0
  );

  const breakdown = computeCustomisedItemTotal({
    basePackPrice: selectedPack.price,
    customisationChargePerUnit: extraChargePerUnit,
    quantity,
  });

  const cleaningNoteCombined = [
    ...selectedOptions.map((o) =>
      o.extraChargeInr > 0 ? `${o.optionLabel} (+₹${o.extraChargeInr})` : o.optionLabel
    ),
    specialNote.trim() ? `Note: ${specialNote.trim().slice(0, 120)}` : "",
  ]
    .filter(Boolean)
    .join(" • ");

  const totalGrams = selectedPack.grams * quantity;

  const buildOrderHref = (buyNow: boolean) => {
    const qs = new URLSearchParams({
      add: productId,
      weight: String(totalGrams),
      cut: selectedCut,
    });
    if (cleaningNoteCombined) qs.set("note", cleaningNoteCombined.slice(0, 160));
    if (buyNow) qs.set("checkout", "1");
    return `/shop/${encodeURIComponent(shopSlug)}?${qs.toString()}`;
  };

  const handleAddToCart = (silentBanner = false) => {
    const res = appendPersistedCartItem(
      {
        product,
        cutStyle: selectedCut,
        cleaningNote: cleaningNoteCombined || undefined,
        weightGrams: totalGrams,
      },
      { shopSlug, shopName }
    );
    trackAddToCart({
      productId,
      shopId,
      name: productName,
      category,
      price: breakdown.itemTotal,
      weightGrams: totalGrams,
      shopName,
    });
    if (attributedAdRef.current) {
      fetch("/api/ads/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adId: attributedAdRef.current, metric: "cart_add" }),
        keepalive: true,
      }).catch(() => {});
    }
    const summary = `${quantity} × ${selectedPack.label}${selectedCut ? ` • ${selectedCut}` : ""}`;
    if (!silentBanner) {
      setAddedBanner({ summary, total: breakdown.itemTotal });
    }
    if (res.addedToMultiShop) {
      toast.success(
        `Added ${productName} — kept in separate ${shopName} group in Cart (${res.shopCount} shops).`
      );
    } else if (res.replacedShop) {
      toast.info(`Switched basket to ${shopName}.`);
    } else {
      toast.success(`Added ${productName} to cart!`);
    }
  };

  const toggleWishlist = async () => {
    setSavingFav(true);
    try {
      const res = await fetch("/api/loyalty", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_favourite",
          targetType: "product",
          targetId: productId,
          remove: saved,
        }),
      });
      if (res.status === 401) {
        toast.info("Sign in with your verified mobile number at /login to save to Wishlist.");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { saved?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error || "Could not update wishlist.");
        return;
      }
      const next = typeof data.saved === "boolean" ? data.saved : !saved;
      setSaved(next);
      toast.success(next ? "Saved to Wishlist" : "Removed from Wishlist");
    } finally {
      setSavingFav(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Weight / Pack Selection */}
      {packs.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#2E4649]">
            1. Select Weight / Pack
          </p>
          <div className="flex flex-wrap gap-2">
            {packs.map((pk) => {
              const disabled = pk.inStock === false;
              const active = pk.label === selectedPack.label && pk.grams === selectedPack.grams;
              return (
                <button
                  key={`${pk.label}-${pk.grams}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => setSelectedPack(pk)}
                  className={`min-h-[46px] rounded-2xl px-4 font-mono text-xs font-extrabold ring-1 transition ${
                    disabled
                      ? "bg-slate-100 text-slate-400 ring-slate-200 line-through cursor-not-allowed"
                      : active
                      ? "bg-[#102B2E] text-white ring-[#102B2E] shadow-sm cursor-pointer"
                      : "bg-[#F8F7F2] text-[#102B2E] ring-[#DCE3DD] hover:bg-[#E7EFE9] cursor-pointer"
                  }`}
                >
                  {pk.label}: ₹{pk.price}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Cut / Preparation Selection */}
      {cutOptions.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#2E4649]">
            2. Cut / Preparation Style
          </p>
          <div className="flex flex-wrap gap-2">
            {cutOptions.map((c) => {
              const active = c === selectedCut;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedCut(c)}
                  className={`min-h-[44px] rounded-xl px-3.5 text-xs font-bold ring-1 transition cursor-pointer ${
                    active
                      ? "bg-[#205651] text-white ring-[#205651]"
                      : "bg-white text-[#102B2E] ring-[#DCE3DD] hover:bg-[#E7EFE9]/70"
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Category-Specific Customisation Groups */}
      {groups.map((g) => (
        <div key={g.groupName} className="space-y-1.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#2E4649]">
            {g.groupName}
          </p>
          <div className="flex flex-wrap gap-2">
            {g.options.map((opt) => {
              const disabled = opt.inStock === false;
              const active = selectedByGroup[g.groupName] === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    setSelectedByGroup((prev) => ({
                      ...prev,
                      [g.groupName]: active ? "" : opt.id,
                    }))
                  }
                  className={`min-h-[42px] rounded-xl px-3 text-xs font-bold ring-1 transition ${
                    disabled
                      ? "bg-slate-100 text-slate-400 ring-slate-200 line-through cursor-not-allowed"
                      : active
                      ? "bg-[#E7EFE9] text-[#102B2E] ring-[#205651] cursor-pointer"
                      : "bg-white text-[#2E4649] ring-[#DCE3DD] hover:bg-[#F8F7F2] cursor-pointer"
                  }`}
                >
                  {opt.optionLabel}
                  {opt.extraChargeInr > 0 ? ` (+₹${opt.extraChargeInr})` : ""}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {/* 4. Quantity & Special Instructions */}
      <div className="grid gap-3 sm:grid-cols-[auto_1fr] items-end">
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#2E4649]">
            Quantity
          </p>
          <div className="inline-flex items-center rounded-2xl bg-[#F8F7F2] ring-1 ring-[#DCE3DD] p-1">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#102B2E] ring-1 ring-[#DCE3DD] cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-10 text-center font-mono text-sm font-extrabold">{quantity}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#102B2E] ring-1 ring-[#DCE3DD] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
        <label className="space-y-1.5 block">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#2E4649]">
            Special Instructions (Optional)
          </span>
          <input
            value={specialNote}
            maxLength={140}
            onChange={(e) => setSpecialNote(e.target.value)}
            placeholder="e.g. Pack separately, medium spice cut..."
            className="w-full min-h-[48px] rounded-2xl bg-[#F8F7F2] px-3.5 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#205651]"
          />
        </label>
      </div>

      {/* 5. Transparent Live Price Breakdown */}
      <div className="rounded-2xl bg-[#E7EFE9]/65 p-4 ring-1 ring-[#DCE3DD] space-y-1.5 text-xs">
        <div className="flex justify-between">
          <span className="text-[#2E4649]">
            {selectedPack.label} × {quantity}
          </span>
          <span className="font-mono font-bold text-[#102B2E]">₹{breakdown.itemBaseTotal}</span>
        </div>
        {breakdown.itemExtraTotal > 0 && (
          <div className="flex justify-between">
            <span className="text-[#2E4649]">Customisation charges</span>
            <span className="font-mono font-bold text-[#102B2E]">+₹{breakdown.itemExtraTotal}</span>
          </div>
        )}
        <div className="flex justify-between pt-2 border-t border-[#DCE3DD] text-sm font-extrabold text-[#102B2E]">
          <span>Estimated Item Total</span>
          <span className="font-mono">₹{breakdown.itemTotal}</span>
        </div>
        <p className="text-[11px] text-[#2E4649]">
          Total weight: {totalGrams >= 1000 ? `${(totalGrams / 1000).toFixed(2).replace(/\.00$/, "")} kg` : `${totalGrams} g`} • Final payable total re-verified server-side at checkout.
        </p>
      </div>

      {/* Added Confirmation Banner */}
      {addedBanner && (
        <div
          role="status"
          className="rounded-2xl bg-[#ECFDF5] p-4 ring-1 ring-emerald-300 space-y-2.5 animate-in fade-in"
        >
          <p className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            Added to Cart: {addedBanner.summary} — ₹{addedBanner.total}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/cart"
              className="inline-flex min-h-[42px] items-center rounded-xl bg-[#205651] px-4 text-xs font-extrabold text-white"
            >
              View Cart &amp; Checkout →
            </Link>
            <button
              type="button"
              onClick={() => setAddedBanner(null)}
              className="inline-flex min-h-[42px] items-center rounded-xl bg-white px-4 text-xs font-extrabold text-[#102B2E] ring-1 ring-emerald-300 cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      )}

      {/* 6. Primary CTAs */}
      {inStock ? (
        <div className="space-y-2.5 pt-1">
          <div className="grid sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleAddToCart(false)}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#102B2E] px-4 text-sm font-extrabold text-white shadow hover:bg-[#205651] cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-[#F2EAE0]" />
              Add to Cart (₹{breakdown.itemTotal})
            </button>
            <Link
              href={buildOrderHref(true)}
              onClick={() => handleAddToCart(true)}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#205651] px-4 text-sm font-extrabold text-white shadow hover:bg-[#102B2E]"
            >
              <Zap className="h-4 w-4" />
              Buy Now
            </Link>
          </div>
          <button
            type="button"
            disabled={savingFav}
            onClick={() => void toggleWishlist()}
            className={`w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl px-4 text-xs font-extrabold ring-1 transition cursor-pointer ${
              saved
                ? "bg-rose-50 text-rose-800 ring-rose-300"
                : "bg-white text-[#102B2E] ring-[#DCE3DD] hover:bg-[#F8F7F2]"
            }`}
          >
            <Heart className={`h-4 w-4 ${saved ? "fill-rose-600 text-rose-600" : ""}`} />
            {saved ? "Saved in Wishlist" : "Save to Wishlist"}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="rounded-2xl bg-rose-50 p-3.5 text-center text-sm font-extrabold text-rose-900 ring-1 ring-rose-200">
            Currently Out of Stock at {shopName}
          </div>
          <button
            type="button"
            disabled={savingFav}
            onClick={() => void toggleWishlist()}
            className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-white px-4 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#F8F7F2] cursor-pointer"
          >
            <Heart className={`h-4 w-4 ${saved ? "fill-rose-600 text-rose-600" : ""}`} />
            {saved ? "Saved for Restock" : "Save to Wishlist"}
          </button>
        </div>
      )}
    </div>
  );
}
