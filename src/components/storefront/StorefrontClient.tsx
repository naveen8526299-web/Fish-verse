"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { FishverseLogo } from "@/components/FishverseLogo";
import { DemoBadge, DoubleBezelCard } from "@/components/MotionPrimitives";
import { DEMO_SHOPS, SEAFOOD_CATALOG, StockStatus } from "@/data/fishverse";
import type { LiveProductRecord, LiveStoreState } from "@/lib/store";
import { isApiMediaUrl } from "@/lib/marketplace-types";
import {
  Search,
  ShoppingBag,
  Heart,
  QrCode,
  MapPin,
  Clock,
  Scale,
  CheckCircle2,
  X,
  RotateCcw,
  Plus,
  Minus,
} from "lucide-react";

interface StorefrontProduct {
  id: string;
  sku: string;
  nameEn: string;
  nameTa: string;
  category: string;
  pricePerKg: number;
  stockKg: number;
  status: StockStatus;
  catchOrigin: string;
  cutOptions: string[];
  description: string;
  image: string;
}

interface CartItem {
  product: StorefrontProduct;
  grams: number;
  cut: string;
  quantity: number;
}

const CATEGORIES = [
  "All",
  "Dam Fish",
  "Seawater Fish",
  "Prawns & Crabs",
  "Steaks & Fillets",
  "Whole Catch",
] as const;

const PAST_ORDERS_DEMO = [
  {
    id: "ORD-8419",
    date: "12 Dec 2026",
    summary: "Seer Fish Steaks (500 g) + Red Snapper (1 kg)",
    total: 1210,
    status: "Completed • Digital Receipt",
    items: [
      { productId: "b2000002-2222-4222-8222-000000000001", grams: 500, cut: "Center-Cut Steaks" },
      { productId: "b2000002-2222-4222-8222-000000000004", grams: 1000, cut: "Curry Pieces" },
    ],
  },
];

function mapLiveRecord(p: LiveProductRecord): StorefrontProduct {
  const stockKg = Number((p.stockGrams / 1000).toFixed(2));
  const status: StockStatus =
    !p.available || p.stockGrams <= 0
      ? "out_of_stock"
      : p.stockGrams <= 7000
      ? "low_stock"
      : "in_stock";
  return {
    id: p.id,
    sku: p.sku,
    nameEn: p.nameEn,
    nameTa: p.nameTa,
    category: p.category,
    pricePerKg: p.pricePerKg,
    stockKg,
    status,
    catchOrigin: p.catchOrigin,
    cutOptions: p.cutOptions,
    description: p.description,
    image: p.image,
  };
}

const FALLBACK_PRODUCTS: StorefrontProduct[] = SEAFOOD_CATALOG.map((p, i) => ({
  id: `b2000002-2222-4222-8222-00000000000${i + 1}`,
  sku: p.sku,
  nameEn: p.nameEn,
  nameTa: p.nameTa,
  category: p.category,
  pricePerKg: p.pricePerKg,
  stockKg: p.stockKg,
  status: p.status,
  catchOrigin: p.catchOrigin,
  cutOptions: p.cutOptions,
  description: p.description,
  image: p.image,
}));

export function StorefrontClient({ shopSlug }: { shopSlug: string }) {
  const matchedShop = DEMO_SHOPS.find((s) => s.slug === shopSlug);
  const fallbackName =
    matchedShop?.name ??
    shopSlug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

  const [liveStore, setLiveStore] = useState<LiveStoreState | null>(null);
  const [viewMode, setViewMode] = useState<"catalog" | "account">("catalog");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [favorites, setFavorites] = useState<string[]>(["a1000001-1111-4111-8111-000000000001"]);
  const [weightMap, setWeightMap] = useState<Record<string, number>>({});
  const [cutMap, setCutMap] = useState<Record<string, string>>({});
  const [customInput, setCustomInput] = useState<Record<string, string>>({});
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [fulfillment, setFulfillment] = useState<"Pickup" | "Delivery">("Pickup");
  const [promoCode, setPromoCode] = useState("FRESH10");
  const [paymentChoice, setPaymentChoice] = useState<"cash_pickup" | "online_placeholder">(
    "cash_pickup"
  );
  const [weighApprovalConsent, setWeighApprovalConsent] = useState(true);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [orderSeq, setOrderSeq] = useState(8422);

  const loadLiveStore = useCallback(async () => {
    try {
      const res = await fetch("/api/storefront", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as LiveStoreState;
      setLiveStore(data);
    } catch {
      // Keep fallback products if offline
    }
  }, []);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      void loadLiveStore();
    }, 0);

    const onFocus = () => {
      void loadLiveStore();
    };
    window.addEventListener("focus", onFocus);

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel("fishverse-live-store");
      channel.onmessage = () => {
        void loadLiveStore();
      };
    } catch {
      // Ignore if unsupported
    }

    const timer = window.setInterval(() => {
      void loadLiveStore();
    }, 5000);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
      channel?.close();
    };
  }, [loadLiveStore]);

  const products: StorefrontProduct[] = liveStore
    ? liveStore.products.map(mapLiveRecord)
    : FALLBACK_PRODUCTS;

  const shopName =
    shopSlug === "marina-fresh-catch" && liveStore
      ? liveStore.branding.name
      : fallbackName;
  const shopBranch =
    shopSlug === "marina-fresh-catch" && liveStore
      ? liveStore.branding.branch
      : matchedShop?.branch ?? "Coastal Flagship, Tamil Nadu";
  const shopHours =
    shopSlug === "marina-fresh-catch" && liveStore
      ? liveStore.branding.hours
      : matchedShop?.hours ?? "6:00 AM – 9:30 PM";

  const activeOffer = liveStore?.offer;

  const filtered = products.filter((item) => {
    const matchCat = category === "All" || item.category === category;
    const matchSearch =
      item.nameEn.toLowerCase().includes(search.toLowerCase()) ||
      item.nameTa.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const getWeight = (id: string) => weightMap[id] ?? 500;
  const getCut = (p: StorefrontProduct) => cutMap[p.id] ?? p.cutOptions[0];

  const addToCart = (product: StorefrontProduct) => {
    if (product.status === "out_of_stock") return;
    const grams = getWeight(product.id);
    const cut = getCut(product);
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.product.id === product.id && c.grams === grams && c.cut === cut
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { product, grams, cut, quantity: 1 }];
    });
    toast.success(`Added ${product.nameEn} (${grams >= 1000 ? `${grams / 1000} kg` : `${grams} g`}) to basket`);
    setCartOpen(true);
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]
    );
  };

  const reorderDemo = (items: { productId: string; grams: number; cut: string }[]) => {
    const newCart: CartItem[] = [];
    for (const ref of items) {
      const prod = products.find((p) => p.id === ref.productId);
      if (prod && prod.status !== "out_of_stock") {
        newCart.push({ product: prod, grams: ref.grams, cut: ref.cut, quantity: 1 });
      }
    }
    if (newCart.length > 0) {
      setCart(newCart);
      setViewMode("catalog");
      setCartOpen(true);
    }
  };

  const subtotal = cart.reduce(
    (sum, item) => sum + ((item.product.pricePerKg * item.grams) / 1000) * item.quantity,
    0
  );
  const expectedPromo = activeOffer?.promoCode ?? "FRESH10";
  const discountRate = activeOffer?.active ? activeOffer.discountPercent / 100 : 0;
  const minThreshold = activeOffer?.minOrderINR ?? 1000;
  const discount =
    promoCode.trim().toUpperCase() === expectedPromo && subtotal >= minThreshold
      ? Math.round(subtotal * discountRate)
      : 0;
  const estimatedTotal = Math.round(subtotal - discount);
  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);

  return (
    <div className="min-h-screen bg-[#061526] text-white flex flex-col">
      {/* Storefront Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#061526]/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 py-3.5 sm:px-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <FishverseLogo size="sm" href="/" />
            <div className="hidden sm:block h-6 w-px bg-white/15" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base font-bold text-white">{shopName}</h1>
                <DemoBadge label="Live Storefront Sync" />
              </div>
              <p className="text-[11px] font-mono text-[#29D9F2]">
                fisso.in/s/{shopSlug}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode("catalog")}
              className={`rounded-full px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                viewMode === "catalog"
                  ? "bg-white/15 text-white"
                  : "text-[#AAB8C5] hover:text-white"
              }`}
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setViewMode("account")}
              className={`rounded-full px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                viewMode === "account"
                  ? "bg-white/15 text-white"
                  : "text-[#AAB8C5] hover:text-white"
              }`}
            >
              Account & Orders
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-4 py-2 text-xs font-bold text-[#061526] cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Cart ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 space-y-8">
        {/* Shop Branding Banner */}
        <DoubleBezelCard tone="dark" innerClassName="p-6 sm:p-8 ocean-gradient-mesh">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00C9B7]">
                {activeOffer?.active
                  ? `${activeOffer.title} · ${activeOffer.subtitle}`
                  : "Fresh Coastal Retail • Direct From Morning Harbour"}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white">
                {shopName}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#AAB8C5] pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#29D9F2]" />
                  {shopBranch}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#00C9B7]" />
                  {shopHours}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4 rounded-2xl bg-[#061526]/85 p-4 ring-1 ring-white/15">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-white text-[#061526]">
                <QrCode className="h-10 w-10" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-semibold text-white">Shareable Storefront QR</p>
                <p className="text-[#AAB8C5]">
                  Promo code: <code className="text-[#29D9F2]">{expectedPromo}</code>
                </p>
                <Link href="/shop-admin" className="inline-block text-[#00C9B7] hover:underline">
                  Edit rates live in Shop Admin →
                </Link>
              </div>
            </div>
          </div>
        </DoubleBezelCard>

        {viewMode === "account" ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <DoubleBezelCard tone="dark" innerClassName="p-6 space-y-4">
              <h3 className="font-display text-xl font-bold text-white">
                Previous Orders & Digital Receipts (Demo)
              </h3>
              {PAST_ORDERS_DEMO.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-2xl bg-[#061526] p-4 ring-1 ring-white/10 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#29D9F2]">{ord.id}</span>
                    <span className="text-xs text-[#AAB8C5]">{ord.date}</span>
                  </div>
                  <p className="text-sm font-semibold text-white">{ord.summary}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="font-mono text-sm font-bold text-[#00C9B7]">
                      ₹{ord.total.toLocaleString("en-IN")} • {ord.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => reorderDemo(ord.items)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" /> Reorder
                    </button>
                  </div>
                </div>
              ))}
            </DoubleBezelCard>

            <DoubleBezelCard tone="dark" innerClassName="p-6 space-y-4">
              <h3 className="font-display text-xl font-bold text-white">
                Your Saved Favourites ({favorites.length})
              </h3>
              <div className="space-y-3">
                {products
                  .filter((p) => favorites.includes(p.id))
                  .map((fav) => (
                    <div
                      key={fav.id}
                      className="flex items-center justify-between rounded-2xl bg-[#061526] p-4 ring-1 ring-white/10"
                    >
                      <div>
                        <p className="font-semibold text-white">{fav.nameEn}</p>
                        <p className="text-xs text-[#29D9F2]">{fav.nameTa}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => addToCart(fav)}
                        disabled={fav.status === "out_of_stock"}
                        className="rounded-full bg-[#29D9F2] px-4 py-1.5 text-xs font-bold text-[#061526] disabled:opacity-40 cursor-pointer"
                      >
                        Add 500 g
                      </button>
                    </div>
                  ))}
              </div>
            </DoubleBezelCard>
          </div>
        ) : (
          <>
            {/* Search & Category Filters */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="relative max-w-sm w-full">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#AAB8C5]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Catla, Murrel, Vanjaram..."
                  className="w-full rounded-full bg-[#0A2238] pl-10 pr-4 py-2.5 text-sm text-white ring-1 ring-white/12 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      category === cat
                        ? "bg-[#29D9F2] text-[#061526]"
                        : "bg-white/8 text-[#AAB8C5] hover:text-white"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Product Grid */}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((product) => {
                const currentGrams = getWeight(product.id);
                const estItemPrice = Math.round((product.pricePerKg * currentGrams) / 1000);
                const isFav = favorites.includes(product.id);
                const isOut = product.status === "out_of_stock";

                return (
                  <DoubleBezelCard
                    key={product.id}
                    tone="dark"
                    className="h-full"
                    innerClassName="h-full overflow-hidden flex flex-col justify-between bg-[#0A2238]"
                  >
                    <div>
                      <div className="relative h-52 w-full">
                        <Image
                          src={product.image}
                          alt={product.nameEn}
                          fill
                          unoptimized={isApiMediaUrl(product.image)}
                          className={`object-cover ${isOut ? "grayscale opacity-60" : ""}`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0A2238] via-transparent to-[#061526]/40" />

                        <span
                          className={`absolute top-3 left-3 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ring-1 ${
                            product.status === "in_stock"
                              ? "bg-[#061526]/85 text-[#00C9B7] ring-[#00C9B7]/40"
                              : product.status === "low_stock"
                              ? "bg-[#061526]/85 text-amber-300 ring-amber-400/40"
                              : "bg-[#061526]/90 text-rose-300 ring-rose-400/40"
                          }`}
                        >
                          {product.status === "in_stock"
                            ? `Available • ${product.stockKg} kg`
                            : product.status === "low_stock"
                            ? `Limited Catch • ${product.stockKg} kg`
                            : "Sold Out Today"}
                        </span>

                        <button
                          type="button"
                          aria-label={`Toggle favourite for ${product.nameEn}`}
                          onClick={() => toggleFavorite(product.id)}
                          className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#061526]/80 text-white ring-1 ring-white/15 cursor-pointer"
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              isFav ? "fill-[#29D9F2] text-[#29D9F2]" : "text-white"
                            }`}
                          />
                        </button>
                      </div>

                      <div className="p-5 space-y-3">
                        <div>
                          <p className="text-xs font-medium text-[#29D9F2]">{product.nameTa}</p>
                          <h3 className="font-display text-lg font-bold text-white">
                            {product.nameEn}
                          </h3>
                          <p className="text-[11px] text-[#AAB8C5]">{product.catchOrigin}</p>
                        </div>

                        <p className="text-xs leading-relaxed text-[#AAB8C5]">
                          {product.description}
                        </p>

                        <div>
                          <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1">
                            Cut Preference
                          </label>
                          <select
                            value={getCut(product)}
                            onChange={(e) =>
                              setCutMap((prev) => ({ ...prev, [product.id]: e.target.value }))
                            }
                            className="w-full rounded-xl bg-[#061526] px-3 py-2 text-xs text-white ring-1 ring-white/12"
                          >
                            {product.cutOptions.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                            <span>Select Weight</span>
                            <span className="font-mono text-[#29D9F2]">{currentGrams} g</span>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {[250, 500, 1000].map((g) => (
                              <button
                                key={g}
                                type="button"
                                onClick={() =>
                                  setWeightMap((prev) => ({ ...prev, [product.id]: g }))
                                }
                                className={`rounded-lg py-1.5 text-[11px] font-semibold cursor-pointer ${
                                  currentGrams === g
                                    ? "bg-[#29D9F2] text-[#061526]"
                                    : "bg-[#061526] text-[#AAB8C5] ring-1 ring-white/10"
                                }`}
                              >
                                {g >= 1000 ? "1 kg" : `${g} g`}
                              </button>
                            ))}
                            <input
                              type="number"
                              min={150}
                              step={50}
                              placeholder="Custom g"
                              value={customInput[product.id] ?? ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCustomInput((prev) => ({ ...prev, [product.id]: val }));
                                const n = Number(val);
                                if (n >= 100) {
                                  setWeightMap((prev) => ({ ...prev, [product.id]: n }));
                                }
                              }}
                              aria-label={`Custom weight in grams for ${product.nameEn}`}
                              className="rounded-lg bg-[#061526] px-2 py-1 text-[11px] font-mono text-white ring-1 ring-white/15"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-mono text-lg font-bold text-white">
                          ₹{estItemPrice.toLocaleString("en-IN")}
                        </p>
                        <p className="text-[10px] text-[#AAB8C5]">
                          ₹{product.pricePerKg}/kg rate
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => addToCart(product)}
                        className="rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-4 py-2 text-xs font-bold text-[#061526] disabled:opacity-35 cursor-pointer"
                      >
                        {isOut ? "Unavailable" : "Add to Cart"}
                      </button>
                    </div>
                  </DoubleBezelCard>
                );
              })}
            </div>
          </>
        )}
      </main>

      {/* Slide-Over Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#061526] border-l border-white/15 p-6 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Your Catch Basket
                  </h2>
                  <p className="text-[11px] text-[#29D9F2]">
                    Order preview — payments are not charged yet
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close cart"
                  onClick={() => setCartOpen(false)}
                  className="rounded-full bg-white/10 p-2 text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {cart.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#AAB8C5]">
                  Your basket is empty. Add fresh catch from the storefront catalog.
                </p>
              ) : (
                <div className="space-y-3">
                  {cart.map((item, idx) => (
                    <div
                      key={`${item.product.id}-${item.grams}-${item.cut}-${idx}`}
                      className="rounded-2xl bg-[#0A2238] p-3.5 ring-1 ring-white/10 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-white">{item.product.nameEn}</p>
                          <p className="text-[11px] text-[#AAB8C5]">
                            {item.grams} g • {item.cut}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-bold text-white">
                          ₹
                          {Math.round(
                            ((item.product.pricePerKg * item.grams) / 1000) * item.quantity
                          ).toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="inline-flex items-center gap-2 rounded-full bg-[#061526] px-2 py-1">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() =>
                              setCart((prev) =>
                                prev
                                  .map((c, i) =>
                                    i === idx ? { ...c, quantity: c.quantity - 1 } : c
                                  )
                                  .filter((c) => c.quantity > 0)
                              )
                            }
                            className="p-1 text-[#AAB8C5] hover:text-white cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="font-mono text-xs">{item.quantity}</span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((c, i) =>
                                  i === idx ? { ...c, quantity: c.quantity + 1 } : c
                                )
                              )
                            }
                            className="p-1 text-[#AAB8C5] hover:text-white cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {cart.length > 0 && (
                <div className="space-y-4 pt-2 border-t border-white/10">
                  <div className="grid grid-cols-2 gap-2">
                    {(["Pickup", "Delivery"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setFulfillment(mode)}
                        className={`rounded-xl py-2 text-xs font-semibold cursor-pointer ${
                          fulfillment === mode
                            ? "bg-[#29D9F2] text-[#061526]"
                            : "bg-white/8 text-[#AAB8C5]"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[#AAB8C5] mb-1">
                      Offer Code (Active: {expectedPromo})
                    </label>
                    <input
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      className="w-full rounded-xl bg-[#0A2238] px-3 py-2 font-mono text-xs text-white ring-1 ring-white/15"
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] uppercase tracking-wider text-[#AAB8C5]">
                      Payment Preference
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPaymentChoice("cash_pickup")}
                        className={`rounded-xl p-2.5 text-left text-xs ring-1 cursor-pointer ${
                          paymentChoice === "cash_pickup"
                            ? "bg-[#00C9B7]/15 ring-[#00C9B7] text-white"
                            : "bg-[#0A2238] ring-white/10 text-[#AAB8C5]"
                        }`}
                      >
                        Cash on Pickup
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentChoice("online_placeholder")}
                        className={`rounded-xl p-2.5 text-left text-xs ring-1 cursor-pointer ${
                          paymentChoice === "online_placeholder"
                            ? "bg-[#29D9F2]/15 ring-[#29D9F2] text-white"
                            : "bg-[#0A2238] ring-white/10 text-[#AAB8C5]"
                        }`}
                      >
                        Online (Planned)
                      </button>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 rounded-xl bg-[#0A2238] p-3 text-xs text-[#AAB8C5] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={weighApprovalConsent}
                      onChange={(e) => setWeighApprovalConsent(e.target.checked)}
                      className="mt-0.5 accent-[#00C9B7]"
                    />
                    <span>
                      <strong className="text-white inline-flex items-center gap-1">
                        <Scale className="h-3 w-3 text-[#29D9F2]" /> Final Weight Approval:
                      </strong>{" "}
                      Notify me for approval if actual trimmed catch weight differs from the estimate.
                    </span>
                  </label>
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="mt-6 pt-4 border-t border-white/10 space-y-3">
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-[#AAB8C5]">
                    <span>Estimated Subtotal</span>
                    <span className="font-mono">₹{Math.round(subtotal).toLocaleString("en-IN")}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-[#00C9B7]">
                      <span>Offer ({expectedPromo})</span>
                      <span className="font-mono">-₹{discount.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-bold text-white pt-1">
                    <span>Estimated Total</span>
                    <span className="font-mono">₹{estimatedTotal.toLocaleString("en-IN")}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const next = orderSeq + 1;
                    setOrderSeq(next);
                    const orderId = `FV-ORD-${next}`;
                    const summary = cart
                      .map((c) => `${c.product.nameEn} (${c.grams}g × ${c.quantity})`)
                      .join(" + ");

                    try {
                      await fetch("/api/storefront", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          newOrder: {
                            id: orderId,
                            customerName: "Online Storefront Customer",
                            itemsSummary: summary,
                            estimatedTotalINR: estimatedTotal,
                            weighingApprovalRequired: weighApprovalConsent,
                            fulfillment,
                            paymentMethod:
                              paymentChoice === "cash_pickup"
                                ? "Cash on Pickup"
                                : "Online (Planned)",
                          },
                        }),
                      });
                      const ch = new BroadcastChannel("fishverse-live-store");
                      ch.postMessage({ type: "storefront-updated", at: Date.now() });
                      ch.close();
                    } catch {
                      // Local receipt still displays if offline
                    }

                    setPlacedOrderId(orderId);
                    toast.success(`Order ${orderId} saved to shop queue!`);
                  }}
                  className="w-full rounded-full bg-gradient-to-r from-[#00E5B8] via-[#22E4F5] to-[#38BDF8] py-3 text-xs font-bold text-[#030E1C] cursor-pointer"
                >
                  Place Order & Digital Receipt
                </button>

                {placedOrderId && (
                  <div className="rounded-xl bg-[#00C9B7]/12 p-3 text-xs text-[#00C9B7] ring-1 ring-[#00C9B7]/30 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-white">
                      <CheckCircle2 className="h-4 w-4 text-[#00C9B7]" />
                      Digital Receipt Preview: {placedOrderId}
                    </div>
                    <p className="text-[#AAB8C5]">
                      Status: {fulfillment} •{" "}
                      {paymentChoice === "cash_pickup"
                        ? "Pay Cash at Counter after Final Weighing"
                        : "Online payment not charged — gateway integration is not live yet."}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
