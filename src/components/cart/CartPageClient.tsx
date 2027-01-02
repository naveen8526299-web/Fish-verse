"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Info,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  adjustPersistedCartItemWeight,
  CART_UPDATED_EVENT,
  clearPersistedCart,
  clearShopFromCart,
  groupCartByShop,
  readPersistedCart,
  writePersistedCart,
  type PersistedCartSnapshot,
} from "@/lib/cart-storage";
import { computePackLineTotal } from "@/lib/cart-utils";
import { isApiMediaUrl } from "@/lib/marketplace-types";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";

export function CartPageClient() {
  const [snapshot, setSnapshot] = useState<PersistedCartSnapshot>({
    items: [],
    shopId: null,
    shopSlug: null,
    shopName: null,
    shopMetaById: {},
    updatedAt: 0,
  });
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSnapshot(readPersistedCart());
      setHydrated(true);
    };
    sync();
    window.addEventListener(CART_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const groups = useMemo(() => groupCartByShop(snapshot), [snapshot]);

  const removeItem = (shopId: string, productId: string, cutStyle: string, cleaningNote?: string) => {
    const noteKey = (n?: string) => (n || "").trim().toLowerCase();
    const next = snapshot.items.filter(
      (i) =>
        !(
          i.product.shopId === shopId &&
          i.product.id === productId &&
          i.cutStyle === cutStyle &&
          noteKey(i.cleaningNote) === noteKey(cleaningNote)
        )
    );
    writePersistedCart(next, undefined, snapshot.shopMetaById);
    toast.success("Removed from basket.");
  };

  const grandEstimated = snapshot.items.reduce(
    (sum, i) => sum + computePackLineTotal(i.product, i.weightGrams, i.product.pricePerKg),
    0
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <StorefrontHeader activePath="/cart" />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-extrabold">Your Fresh Basket</h1>
            {groups.length > 0 && (
              <p className="text-sm text-[#205651] font-bold flex items-center gap-1 mt-0.5">
                <Store className="h-4 w-4" />
                {groups.length} Shop{groups.length === 1 ? "" : "s"} • {snapshot.items.length} item
                {snapshot.items.length === 1 ? "" : "s"}
              </p>
            )}
          </div>
          {snapshot.items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearPersistedCart();
                toast.success("Basket cleared.");
              }}
              className="min-h-[44px] rounded-xl bg-white px-4 text-xs font-extrabold text-rose-700 ring-1 ring-rose-200 cursor-pointer"
            >
              Clear All Baskets
            </button>
          )}
        </div>

        {/* Multi-Shop Fulfilment Clarity Banner */}
        {groups.length > 1 && (
          <div
            role="note"
            className="rounded-3xl bg-amber-50 p-4 ring-1 ring-amber-300 flex items-start gap-3 text-xs sm:text-sm text-amber-950"
          >
            <Info className="h-5 w-5 shrink-0 mt-0.5 text-amber-700" />
            <p className="leading-relaxed">
              <strong>Separate shop orders:</strong> Your basket includes items from{" "}
              <strong>{groups.length} independent local shops</strong>. Each shop handles its own cutting, delivery fee, time slot, and pickup or delivery separately — check out one shop at a time below.
            </p>
          </div>
        )}

        {!hydrated ? (
          <div className="rounded-3xl bg-white p-8 text-center text-sm text-[#2E4649] ring-1 ring-[#DCE3DD]">
            Loading your basket...
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-[#DCE3DD] space-y-4">
            <ShoppingBag className="mx-auto h-12 w-12 text-[#205651]" />
            <h2 className="font-display text-xl font-extrabold">Your basket is empty</h2>
            <p className="text-sm text-[#2E4649] max-w-md mx-auto">
              Add fish from one shop and chicken, mutton, or eggs from another — each shop stays neatly grouped with its own checkout &amp; fulfilment.
            </p>
            <div className="flex flex-wrap gap-2.5 justify-center pt-1">
              <Link href="/category/fish" className="min-h-[46px] inline-flex items-center rounded-2xl bg-[#205651] px-5 text-sm font-extrabold text-white">
                Shop Fish &amp; Seafood
              </Link>
              <Link href="/category/chicken" className="min-h-[46px] inline-flex items-center rounded-2xl bg-[#E7EFE9] px-5 text-sm font-extrabold text-[#102B2E]">
                Shop Chicken
              </Link>
              <Link href="/category/mutton" className="min-h-[46px] inline-flex items-center rounded-2xl bg-[#E7EFE9] px-5 text-sm font-extrabold text-[#102B2E]">
                Shop Mutton
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {groups.map((group) => {
              const shopSubtotal = group.items.reduce(
                (sum, i) => sum + computePackLineTotal(i.product, i.weightGrams, i.product.pricePerKg),
                0
              );
              const checkoutHref = `/shop/${encodeURIComponent(group.shopSlug || group.shopId)}?checkout=1`;
              return (
                <section
                  key={group.shopId}
                  className="rounded-3xl bg-white ring-1 ring-[#DCE3DD] overflow-hidden shadow-xs"
                >
                  <div className="bg-[#E7EFE9]/70 px-5 py-3.5 border-b border-[#DCE3DD] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Store className="h-4 w-4 text-[#205651] shrink-0" />
                      <Link
                        href={`/shop/${encodeURIComponent(group.shopSlug || group.shopId)}`}
                        className="font-display text-base sm:text-lg font-extrabold text-[#102B2E] hover:underline truncate"
                      >
                        {group.shopName}
                      </Link>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#205651] ring-1 ring-[#DCE3DD]">
                        {group.itemCount} item{group.itemCount === 1 ? "" : "s"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        clearShopFromCart(group.shopId);
                        toast.success(`Removed ${group.shopName} items.`);
                      }}
                      className="text-xs font-bold text-rose-700 hover:underline cursor-pointer"
                    >
                      Remove shop
                    </button>
                  </div>

                  <div className="p-4 sm:p-5 grid gap-5 lg:grid-cols-[1.55fr_1fr]">
                    <div className="space-y-3">
                      {group.items.map((item) => {
                        const lineTotal = computePackLineTotal(
                          item.product,
                          item.weightGrams,
                          item.product.pricePerKg
                        );
                        const weightLabel =
                          item.weightGrams >= 1000
                            ? `${(item.weightGrams / 1000).toFixed(item.weightGrams % 1000 === 0 ? 0 : 2)} kg`
                            : `${item.weightGrams} g`;
                        return (
                          <div
                            key={`${group.shopId}-${item.product.id}-${item.cutStyle}-${item.cleaningNote || ""}`}
                            className="rounded-2xl bg-[#F8F7F2] p-3.5 ring-1 ring-[#DCE3DD] flex items-center gap-3.5"
                          >
                            <Link
                              href={`/product/${encodeURIComponent(item.product.id)}`}
                              className="relative h-18 w-18 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-2xl bg-white"
                            >
                              <Image
                                src={item.product.imageUrl || "/images/seer-fish.webp"}
                                alt={item.product.name}
                                fill
                                sizes="80px"
                                unoptimized={isApiMediaUrl(item.product.imageUrl)}
                                className="object-cover"
                              />
                            </Link>
                            <div className="flex-1 min-w-0 space-y-1">
                              <Link
                                href={`/product/${encodeURIComponent(item.product.id)}`}
                                className="font-display text-sm sm:text-base font-extrabold hover:underline truncate block"
                              >
                                {item.product.name}
                              </Link>
                              <p className="text-xs text-[#2E4649] line-clamp-2">
                                {item.cutStyle ? `${item.cutStyle}` : "Standard cut"}
                                {item.cleaningNote ? ` • ${item.cleaningNote}` : ""}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                <div className="inline-flex items-center rounded-xl bg-white ring-1 ring-[#DCE3DD]">
                                  <button
                                    type="button"
                                    aria-label={`Decrease weight for ${item.product.name}`}
                                    onClick={() =>
                                      adjustPersistedCartItemWeight(
                                        group.shopId,
                                        item.product.id,
                                        item.cutStyle,
                                        item.cleaningNote,
                                        -250
                                      )
                                    }
                                    className="inline-flex h-9 w-9 items-center justify-center text-[#102B2E] cursor-pointer"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <span className="px-2 font-mono text-xs font-extrabold">{weightLabel}</span>
                                  <button
                                    type="button"
                                    aria-label={`Increase weight for ${item.product.name}`}
                                    onClick={() =>
                                      adjustPersistedCartItemWeight(
                                        group.shopId,
                                        item.product.id,
                                        item.cutStyle,
                                        item.cleaningNote,
                                        250
                                      )
                                    }
                                    className="inline-flex h-9 w-9 items-center justify-center text-[#102B2E] cursor-pointer"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <span className="font-mono text-sm font-extrabold text-[#102B2E]">
                                  ₹{lineTotal}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${item.product.name}`}
                              onClick={() => removeItem(group.shopId, item.product.id, item.cutStyle, item.cleaningNote)}
                              className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-200 cursor-pointer shrink-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <aside className="rounded-2xl bg-[#F8F7F2] p-4 ring-1 ring-[#DCE3DD] h-fit space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-[#2E4649] font-semibold">Shop Subtotal</span>
                        <span className="font-mono font-extrabold text-[#102B2E]">₹{shopSubtotal}</span>
                      </div>
                      <p className="text-xs text-[#2E4649] leading-relaxed">
                        Delivery fee, pickup/delivery slot, tomorrow pre-order &amp; coupons are verified server-side for <strong>{group.shopName}</strong>.
                      </p>
                      <Link
                        href={checkoutHref}
                        className="w-full inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#205651] px-4 text-sm font-extrabold text-white shadow hover:bg-[#102B2E]"
                      >
                        Checkout {group.shopName} <ArrowRight className="h-4 w-4" />
                      </Link>
                      <p className="text-[11px] text-[#2E4649] flex items-center justify-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#205651]" /> Separate order • Server-verified total
                      </p>
                    </aside>
                  </div>
                </section>
              );
            })}

            {groups.length > 1 && (
              <div className="rounded-2xl bg-white px-5 py-3.5 ring-1 ring-[#DCE3DD] flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <span className="font-bold text-[#2E4649]">
                  Combined estimated items total across {groups.length} shops (before delivery &amp; coupons):
                </span>
                <span className="font-mono text-base font-extrabold text-[#102B2E]">
                  ₹{grandEstimated}
                </span>
              </div>
            )}
          </div>
        )}
      </main>
      <StorefrontFooter />
    </div>
  );
}
