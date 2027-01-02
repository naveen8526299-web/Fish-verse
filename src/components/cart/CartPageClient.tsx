"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ShieldCheck, ShoppingBag, Store, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  CART_UPDATED_EVENT,
  clearPersistedCart,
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

  const removeItem = (productId: string, cutStyle: string, cleaningNote?: string) => {
    const noteKey = (n?: string) => (n || "").trim().toLowerCase();
    const next = snapshot.items.filter(
      (i) =>
        !(
          i.product.id === productId &&
          i.cutStyle === cutStyle &&
          noteKey(i.cleaningNote) === noteKey(cleaningNote)
        )
    );
    writePersistedCart(next, {
      shopSlug: snapshot.shopSlug,
      shopName: snapshot.shopName,
    });
    toast.success("Removed from basket.");
  };

  const subtotal = snapshot.items.reduce(
    (sum, i) => sum + computePackLineTotal(i.product, i.weightGrams, i.product.pricePerKg),
    0
  );

  const checkoutHref = snapshot.shopSlug
    ? `/shop/${encodeURIComponent(snapshot.shopSlug)}?checkout=1`
    : snapshot.shopId
    ? `/shop/${encodeURIComponent(snapshot.shopId)}?checkout=1`
    : "/";

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <StorefrontHeader activePath="/cart" />
      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-extrabold">Your Fresh Basket</h1>
            {snapshot.shopName && (
              <p className="text-sm text-[#205651] font-bold flex items-center gap-1 mt-0.5">
                <Store className="h-4 w-4" /> Shop: {snapshot.shopName}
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
              Clear Basket
            </button>
          )}
        </div>

        {!hydrated ? (
          <div className="rounded-3xl bg-white p-8 text-center text-sm text-[#2E4649] ring-1 ring-[#DCE3DD]">
            Loading your basket...
          </div>
        ) : snapshot.items.length === 0 ? (
          <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-[#DCE3DD] space-y-4">
            <ShoppingBag className="mx-auto h-12 w-12 text-[#205651]" />
            <h2 className="font-display text-xl font-extrabold">Your basket is empty</h2>
            <p className="text-sm text-[#2E4649] max-w-md mx-auto">
              Explore fresh fish, seafood, chicken, mutton, and eggs across Coimbatore shops. Items stay saved as you browse between category pages.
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
          <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
            <div className="space-y-3">
              {snapshot.items.map((item) => {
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
                    key={`${item.product.id}-${item.cutStyle}-${item.cleaningNote || ""}`}
                    className="rounded-3xl bg-white p-4 ring-1 ring-[#DCE3DD] flex items-center gap-4"
                  >
                    <Link
                      href={`/product/${encodeURIComponent(item.product.id)}`}
                      className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-[#E7EFE9]"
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
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/product/${encodeURIComponent(item.product.id)}`}
                        className="font-display text-base font-extrabold hover:underline truncate block"
                      >
                        {item.product.name}
                      </Link>
                      <p className="text-xs text-[#2E4649]">
                        {weightLabel}
                        {item.cutStyle ? ` • ${item.cutStyle}` : ""}
                        {item.cleaningNote ? ` • ${item.cleaningNote}` : ""}
                      </p>
                      <p className="font-mono text-sm font-extrabold text-[#102B2E] mt-1">
                        ₹{lineTotal}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${item.product.name}`}
                      onClick={() => removeItem(item.product.id, item.cutStyle, item.cleaningNote)}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-200 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <aside className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] h-fit space-y-4">
              <h2 className="font-display text-lg font-extrabold">Estimated Summary</h2>
              <div className="flex justify-between text-sm">
                <span className="text-[#2E4649]">Items Subtotal</span>
                <span className="font-mono font-extrabold">₹{subtotal}</span>
              </div>
              <p className="text-xs text-[#2E4649] leading-relaxed">
                Delivery fee, available slots, tomorrow pre-order options, and coupon discounts are confirmed server-side at checkout inside {snapshot.shopName || "the shop storefront"}.
              </p>
              <Link
                href={checkoutHref}
                className="w-full inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#205651] px-5 text-sm font-extrabold text-white shadow hover:bg-[#102B2E]"
              >
                Proceed to Checkout <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="text-[11px] text-[#2E4649] flex items-center justify-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#205651]" /> Final total re-verified by server
              </p>
            </aside>
          </div>
        )}
      </main>
      <StorefrontFooter />
    </div>
  );
}
