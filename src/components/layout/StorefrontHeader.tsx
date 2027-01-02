"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, Package, Search, ShoppingBag, User } from "lucide-react";
import { CART_UPDATED_EVENT, readPersistedCart } from "@/lib/cart-storage";
import { BackButton } from "@/components/BackButton";

const NAV_CATS = [
  { href: "/category/fish", label: "Fish & Seafood" },
  { href: "/category/chicken", label: "Chicken" },
  { href: "/category/mutton", label: "Mutton" },
  { href: "/category/eggs", label: "Eggs" },
];

export function StorefrontHeader({
  activePath,
  showBack,
}: {
  activePath?: string;
  showBack?: boolean;
}) {
  const shouldShowBack = showBack ?? (activePath !== "/");
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    const sync = () => setCartCount(readPersistedCart().items.length);
    sync();
    window.addEventListener(CART_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-[#DCE3DD] bg-[#F8F7F2]/95 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-3 py-2.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
          {shouldShowBack && <BackButton fallbackHref="/" label="Back" compact />}
          <Link href="/" className="flex items-center gap-2 shrink-0 min-h-[44px]">
            <Image
              src="/icons/customer-logo.webp"
              alt="FissoFish"
              width={36}
              height={36}
              priority
              className="h-9 w-9 rounded-xl object-cover ring-1 ring-[#DCE3DD]"
            />
            <div className="leading-tight">
              <span className="font-display text-base font-extrabold text-[#102B2E] block">
                FissoFish
              </span>
              <span className="text-[10px] font-bold text-[#205651] hidden sm:block">
                Fresh Local Marketplace
              </span>
            </div>
          </Link>
        </div>

        <nav aria-label="Primary categories" className="hidden lg:flex items-center gap-1">
          {NAV_CATS.map((c) => {
            const active = activePath === c.href;
            return (
              <Link
                key={c.href}
                href={c.href}
                className={`min-h-[40px] inline-flex items-center rounded-full px-3.5 text-xs font-extrabold transition ${
                  active
                    ? "bg-[#102B2E] text-white"
                    : "text-[#102B2E] hover:bg-[#E7EFE9]"
                }`}
              >
                {c.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/search"
            aria-label="Search products"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl bg-white text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9]"
          >
            <Search className="h-4 w-4" />
          </Link>
          <Link
            href="/wishlist"
            aria-label="Wishlist"
            className="hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl bg-white text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9]"
          >
            <Heart className="h-4 w-4" />
          </Link>
          <Link
            href="/orders"
            aria-label="My Orders"
            className="hidden md:inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white px-3 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9]"
          >
            <Package className="h-4 w-4 text-[#205651]" /> Orders
          </Link>
          <Link
            href="/account"
            aria-label="My Account"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl bg-white text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9]"
          >
            <User className="h-4 w-4" />
          </Link>
          <Link
            href="/cart"
            aria-label={`Cart (${cartCount} items)`}
            className="relative inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#205651] px-3.5 text-xs font-extrabold text-white shadow-xs hover:bg-[#102B2E]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F2EAE0] px-1 text-[11px] font-extrabold text-[#102B2E]">
              {cartCount}
            </span>
          </Link>
        </div>
      </div>

      {/* Compact mobile category link bar */}
      <div className="lg:hidden border-t border-[#DCE3DD]/70 bg-white/80">
        <div className="mx-auto max-w-6xl px-3 py-1.5 flex gap-2 overflow-x-auto no-scrollbar">
          {NAV_CATS.map((c) => {
            const active = activePath === c.href;
            return (
              <Link
                key={c.href}
                href={c.href}
                className={`shrink-0 min-h-[36px] inline-flex items-center rounded-full px-3 text-xs font-extrabold ${
                  active ? "bg-[#102B2E] text-white" : "bg-[#E7EFE9]/70 text-[#102B2E]"
                }`}
              >
                {c.label}
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
}
