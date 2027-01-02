"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Heart, ShoppingBag, Store, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getProductDisplayPrice } from "@/lib/cart-utils";
import {
  isApiMediaUrl,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";

interface FavRow {
  id: string;
  target_type: "product" | "shop";
  target_id: string;
  created_at: string;
}

export function WishlistClient({
  shops,
  products,
}: {
  shops: MarketplaceShop[];
  products: MarketplaceProduct[];
}) {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [favourites, setFavourites] = useState<FavRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch("/api/loyalty", { cache: "no-store", signal: controller.signal });
      if (!res.ok) {
        setAuthenticated(false);
        return;
      }
      const d = (await res.json()) as {
        authenticated?: boolean;
        favourites?: FavRow[];
      };
      setAuthenticated(Boolean(d.authenticated));
      setFavourites(Array.isArray(d.favourites) ? d.favourites : []);
    } catch {
      setAuthenticated(false);
    } finally {
      window.clearTimeout(timer);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const removeFav = async (targetType: "product" | "shop", targetId: string) => {
    const res = await fetch("/api/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_favourite",
        targetType,
        targetId,
        remove: true,
      }),
    });
    if (!res.ok) {
      toast.error("Could not remove item.");
      return;
    }
    setFavourites((prev) =>
      prev.filter((f) => !(f.target_type === targetType && f.target_id === targetId))
    );
    toast.success("Removed from Wishlist.");
  };

  const shopMap = new Map(shops.map((s) => [s.id, s]));
  const prodMap = new Map(products.map((p) => [p.id, p]));

  const savedProducts = favourites
    .filter((f) => f.target_type === "product")
    .map((f) => ({ fav: f, product: prodMap.get(f.target_id) }))
    .filter((x): x is { fav: FavRow; product: MarketplaceProduct } => Boolean(x.product));

  const savedShops = favourites
    .filter((f) => f.target_type === "shop")
    .map((f) => ({ fav: f, shop: shopMap.get(f.target_id) }))
    .filter((x): x is { fav: FavRow; shop: MarketplaceShop } => Boolean(x.shop));

  return (
    <main className="min-h-screen bg-[#F8F7F2] text-[#102B2E] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white px-4 text-sm font-extrabold ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9]"
            >
              <ArrowLeft className="h-4 w-4" /> Home
            </Link>
            <div>
              <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
                <Heart className="h-6 w-6 text-[#205651]" /> Saved Wishlist
              </h1>
              <p className="text-xs text-[#2E4649]">
                Your saved products and favourite local shops synced to your account.
              </p>
            </div>
          </div>
          <Link
            href="/account"
            className="inline-flex min-h-[44px] items-center rounded-2xl bg-[#E7EFE9] px-4 text-xs font-extrabold text-[#102B2E]"
          >
            Account Hub
          </Link>
        </div>

        {loading ? (
          <div className="rounded-3xl bg-white p-8 text-center text-sm text-[#2E4649] ring-1 ring-[#DCE3DD]">
            Loading your saved items...
          </div>
        ) : !authenticated ? (
          <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#DCE3DD] space-y-4">
            <p className="font-display text-lg font-extrabold">Sign in to view your Wishlist</p>
            <p className="text-sm text-[#2E4649] max-w-md mx-auto">
              Verify your mobile number or sign in so your saved products and shops stay synced across devices.
            </p>
            <Link
              href="/login"
              className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#205651] px-6 text-sm font-extrabold text-white hover:bg-[#102B2E]"
            >
              Sign In / Create Account
            </Link>
          </div>
        ) : savedProducts.length === 0 && savedShops.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#DCE3DD] space-y-4">
            <p className="font-display text-lg font-extrabold">No saved items yet</p>
            <p className="text-sm text-[#2E4649]">
              Tap &ldquo;Save to Wishlist&rdquo; on any product page to keep track of fresh catch and restocks.
            </p>
            <Link
              href="/#categories"
              className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#205651] px-6 text-sm font-extrabold text-white hover:bg-[#102B2E]"
            >
              Explore Fresh Food
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {savedProducts.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-lg font-extrabold">
                  Saved Products ({savedProducts.length})
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {savedProducts.map(({ fav, product }) => {
                    const shop = shopMap.get(product.shopId);
                    const display = getProductDisplayPrice(product);
                    return (
                      <article
                        key={fav.id}
                        className="rounded-3xl bg-white overflow-hidden ring-1 ring-[#DCE3DD] flex flex-col"
                      >
                        <Link href={`/product/${encodeURIComponent(product.id)}`} className="relative h-40 w-full bg-[#E7EFE9]">
                          <Image
                            src={product.imageUrl || "/images/seer-fish.webp"}
                            alt={product.name}
                            fill
                            sizes="360px"
                            unoptimized={isApiMediaUrl(product.imageUrl)}
                            className="object-cover"
                          />
                        </Link>
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <Link href={`/product/${encodeURIComponent(product.id)}`} className="font-display text-base font-extrabold hover:underline">
                              {product.name}
                            </Link>
                            <p className="text-xs text-[#205651] font-semibold">{product.tamilName}</p>
                            {shop && <p className="text-xs text-[#2E4649] mt-0.5">{shop.name}</p>}
                            <p className="font-mono text-sm font-extrabold mt-1">
                              ₹{display.price} / {display.unitEn}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/product/${encodeURIComponent(product.id)}`}
                              className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#205651] text-xs font-extrabold text-white"
                            >
                              <ShoppingBag className="h-3.5 w-3.5" /> View &amp; Order
                            </Link>
                            <button
                              type="button"
                              aria-label={`Remove ${product.name} from wishlist`}
                              onClick={() => void removeFav("product", product.id)}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-200 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {savedShops.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-lg font-extrabold">
                  Favourite Shops ({savedShops.length})
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {savedShops.map(({ fav, shop }) => (
                    <div
                      key={fav.id}
                      className="rounded-2xl bg-white p-4 ring-1 ring-[#DCE3DD] flex items-center justify-between gap-3"
                    >
                      <Link href={`/shop/${encodeURIComponent(shop.slug)}`} className="flex items-center gap-3 min-w-0">
                        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E7EFE9] text-[#205651]">
                          <Store className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-display text-sm font-extrabold truncate">{shop.name}</p>
                          <p className="text-xs text-[#2E4649] truncate">{shop.area || "Coimbatore"}</p>
                        </div>
                      </Link>
                      <button
                        type="button"
                        aria-label={`Remove ${shop.name} from favourites`}
                        onClick={() => void removeFav("shop", shop.id)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-200 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
