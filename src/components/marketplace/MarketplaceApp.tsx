"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import {
  MapPin,
  ChevronDown,
  Search,
  Tag,
  FileText,
  Star,
  Clock,
  Navigation,
  ArrowLeft,
  Plus,
  Minus,
  ShoppingBag,
  Home,
  Fish,
  Store,
  CheckCircle2,
  Phone,
  X,
  MessageSquarePlus,
  Smartphone,
} from "lucide-react";
import type {
  MarketplaceOffer,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceReview,
  MarketplaceShop,
} from "@/lib/marketplace-types";
import { calculateEtaAndFee } from "@/lib/marketplace-types";
import { LocationPickerModal, SelectedLocation } from "./LocationPickerModal";
import { CartAndCheckoutDrawer, CartEntry, computeOfferDiscount } from "./CartAndCheckoutDrawer";
import { InvoiceModal, MyBillsModal } from "./InvoiceAndBillsModal";
import { ReviewModal } from "./ReviewModal";

const CATEGORY_TILES = [
  { label: "Dam Fish", sub: "Freshwater", image: "/images/dam-fish-rohu.jpg" },
  { label: "Sea Fish", sub: "Marine", image: "/images/seer-fish.jpg" },
  { label: "Curry Cut", sub: "Kulambu", image: "/images/dam-fish-rohu.jpg" },
  { label: "Fry Slices", sub: "Tawa Steaks", image: "/images/seer-fish.jpg" },
  { label: "Prawns & Crabs", sub: "Shellfish", image: "/images/prawns-snapper.jpg" },
  { label: "Whole Cleaned", sub: "Gutted", image: "/images/pomfret-crab.jpg" },
  { label: "Boneless Fillets", sub: "Zero Bone", image: "/images/fish-fillets-cut.jpg" },
];

const SHOP_FILTERS = [
  "All Shops",
  "Dam Fish Specialists",
  "Sea Fish Specialists",
  "Fastest Delivery",
  "Rating 4.5+",
  "Active Offers",
] as const;

const PROMO_GRADIENTS = [
  "from-[#0F2942] via-[#133B5C] to-[#0F766E]",
  "from-[#FC8019] via-[#EA580C] to-[#C2410C]",
  "from-[#0F766E] via-[#0D9488] to-[#0F2942]",
  "from-[#1E3A8A] via-[#0F2942] to-[#FC8019]/80",
];

export function MarketplaceApp({ initialShopSlug }: { initialShopSlug?: string }) {
  const [shops, setShops] = useState<MarketplaceShop[]>([]);
  const [products, setProducts] = useState<MarketplaceProduct[]>([]);
  const [offers, setOffers] = useState<MarketplaceOffer[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [reviews, setReviews] = useState<MarketplaceReview[]>([]);
  const [loading, setLoading] = useState(true);

  const [location, setLocation] = useState<SelectedLocation>({
    label: "Besant Nagar",
    address: "3rd Avenue, Besant Nagar, Chennai 600090",
    lat: 13.0012,
    lng: 80.2681,
    slot: "Express Delivery",
  });
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [shopFilter, setShopFilter] = useState<(typeof SHOP_FILTERS)[number]>("All Shops");
  const [waterTab, setWaterTab] = useState<"ALL" | "DAM FISH" | "SEA FISH">("ALL");
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [directionsShop, setDirectionsShop] = useState<MarketplaceShop | null>(null);

  const [selectedCuts, setSelectedCuts] = useState<Record<string, string>>({});
  const [weightPickerProductId, setWeightPickerProductId] = useState<string | null>(null);
  const [customWeightInput, setCustomWeightInput] = useState<Record<string, string>>({});

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState("EARLY15");

  const [billsOpen, setBillsOpen] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<MarketplaceOrder | null>(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [mobileNavTab, setMobileNavTab] = useState<"home" | "dam_sea" | "bills" | "shops">("home");

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/marketplace", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setShops(data.shops || []);
      setProducts(data.products || []);
      setOffers(data.offers || []);
      setOrders(data.orders || []);
      setReviews(data.reviews || []);

      if (initialShopSlug && Array.isArray(data.shops)) {
        const found = (data.shops as MarketplaceShop[]).find((s) => s.slug === initialShopSlug);
        if (found) setSelectedShopId(found.id);
      }
    } finally {
      setLoading(false);
    }
  }, [initialShopSlug]);

  useEffect(() => {
    loadData();
    const onFocus = () => loadData();
    window.addEventListener("focus", onFocus);
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel("fishverse-marketplace");
      ch.onmessage = () => loadData();
    } catch {
      // Ignore
    }
    return () => {
      window.removeEventListener("focus", onFocus);
      ch?.close();
    };
  }, [loadData]);

  const activeShop = shops.find((s) => s.id === selectedShopId) ?? null;

  const getCut = (p: MarketplaceProduct) => selectedCuts[p.id] ?? p.cutOptions[0] ?? "Curry Cut";

  const getCartEntry = (productId: string, cutStyle: string) =>
    cart.find((c) => c.product.id === productId && c.cutStyle === cutStyle);

  const addOrSetCartItem = (product: MarketplaceProduct, weightGrams: number) => {
    if (!product.inStock) return;
    const cutStyle = getCut(product);
    // Keep cart single-shop cleanly like Swiggy (warn and reset if switching shops)
    if (cart.length > 0 && cart[0].product.shopId !== product.shopId) {
      toast.info(`Switched basket to ${shops.find((s) => s.id === product.shopId)?.name}`);
      setCart([{ product, cutStyle, weightGrams }]);
    } else {
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.product.id === product.id && c.cutStyle === cutStyle);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], weightGrams };
          return next;
        }
        return [...prev, { product, cutStyle, weightGrams }];
      });
    }
    setWeightPickerProductId(null);
    toast.success(`${product.name} (${weightGrams >= 1000 ? `${weightGrams / 1000}kg` : `${weightGrams}g`}) added`);
  };

  const updateCartWeight = (productId: string, cutStyle: string, weightGrams: number) => {
    setCart((prev) =>
      prev.map((c) =>
        c.product.id === productId && c.cutStyle === cutStyle ? { ...c, weightGrams } : c
      )
    );
  };

  const removeCartItem = (productId: string, cutStyle: string) => {
    setCart((prev) =>
      prev.filter((c) => !(c.product.id === productId && c.cutStyle === cutStyle))
    );
  };

  // Filter shops
  const filteredShops = shops
    .map((shop) => ({
      shop,
      ...calculateEtaAndFee(shop, location.lat, location.lng),
      shopOffer: offers.find((o) => o.shopId === shop.id && o.active),
    }))
    .filter(({ shop, shopOffer }) => {
      if (shopFilter === "Dam Fish Specialists" && shop.specialistType === "sea") return false;
      if (shopFilter === "Sea Fish Specialists" && shop.specialistType === "dam") return false;
      if (shopFilter === "Rating 4.5+" && shop.rating < 4.5) return false;
      if (shopFilter === "Active Offers" && !shopOffer) return false;

      if (activeCategory !== "All") {
        const hasCat = products.some(
          (p) => p.shopId === shop.id && p.categoryTags.includes(activeCategory)
        );
        if (!hasCat) return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const matchShop =
          shop.name.toLowerCase().includes(q) || shop.specialty.toLowerCase().includes(q);
        const matchProd = products.some(
          (p) =>
            p.shopId === shop.id &&
            (p.name.toLowerCase().includes(q) ||
              p.tamilName.toLowerCase().includes(q) ||
              p.cutOptions.some((c) => c.toLowerCase().includes(q)))
        );
        return matchShop || matchProd;
      }
      return true;
    })
    .sort((a, b) => (shopFilter === "Fastest Delivery" ? a.etaMins - b.etaMins : 0));

  // Filter fish menu items (for active shop or global search/category view)
  const visibleProducts = products.filter((p) => {
    if (selectedShopId && p.shopId !== selectedShopId) return false;
    if (waterTab !== "ALL" && p.waterType !== waterTab) return false;
    if (activeCategory !== "All" && !p.categoryTags.includes(activeCategory)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.tamilName.toLowerCase().includes(q) ||
        p.waterType.toLowerCase().includes(q) ||
        p.cutOptions.some((c) => c.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const cartShop = cart.length > 0 ? shops.find((s) => s.id === cart[0].product.shopId) : undefined;
  const cartSubtotal = cart.reduce(
    (s, c) => s + Math.round((c.product.pricePerKg * c.weightGrams) / 1000),
    0
  );
  const activeOfferObj = offers.find(
    (o) => o.active && o.couponCode.toUpperCase() === selectedCoupon.toUpperCase()
  );
  const cartSavings = computeOfferDiscount(activeOfferObj, cartSubtotal, 25);

  const visibleReviews = reviews.filter((r) =>
    selectedShopId ? r.shopId === selectedShopId : true
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2942] pb-28 md:pb-16 flex flex-col">
      {/* A. STICKY SWIGGY-STYLE TOP HEADER */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 flex flex-wrap items-center gap-3 justify-between">
          {/* Left: Brand + Location Selector */}
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="flex items-center gap-2 shrink-0">
              <div className="relative h-9 w-9 overflow-hidden rounded-xl ring-1 ring-slate-200 shadow-xs">
                <Image
                  src="/images/fishverse-logo.jpg"
                  alt="FISHVERSE"
                  fill
                  priority
                  className="object-cover"
                />
              </div>
              <span className="hidden sm:inline font-display text-sm font-extrabold tracking-wide text-[#0F2942]">
                FISHVERSE
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-1.5 text-left ring-1 ring-slate-200 hover:bg-slate-100 max-w-[205px] sm:max-w-xs cursor-pointer"
            >
              <MapPin className="h-4 w-4 text-[#FC8019] shrink-0" />
              <span className="truncate text-xs font-bold text-[#0F2942]">{location.label}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            </button>
          </div>

          {/* Center: Wide Rounded Search Bar */}
          <div className="order-3 w-full md:order-2 md:flex-1 md:max-w-xl">
            <div className="relative">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search for 'Vanjaram', 'Rohu', 'Curry Cut', or fish shops..."
                className="w-full rounded-full bg-slate-100/90 pl-10 pr-4 py-2 text-xs sm:text-sm text-[#0F2942] ring-1 ring-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
              />
            </div>
          </div>

          {/* Right: Offers % & My Bills */}
          <div className="order-2 md:order-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedShopId(null);
                setShopFilter("Active Offers");
                document.getElementById("promo-carousel")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1.5 text-xs font-bold text-[#FC8019] ring-1 ring-[#FC8019]/25 hover:bg-orange-100 cursor-pointer"
            >
              <Tag className="h-3.5 w-3.5" />
              <span>Offers %</span>
            </button>
            <button
              type="button"
              onClick={() => setBillsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0F2942] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#163a5c] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-[#FC8019]" />
              <span>My Bills</span>
              {orders.length > 0 && (
                <span className="rounded-full bg-[#FC8019] px-1.5 text-[10px] text-white">
                  {orders.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 space-y-8">
        {/* B. TOP PROMOTIONAL OFFER CAROUSEL TILES */}
        {!selectedShopId && (
          <section id="promo-carousel" aria-label="Promotional Offers" className="space-y-3">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#0F2942]">
                Fresh Morning Catch &amp; Early-Bird Offers
              </h1>
              <span className="text-xs font-semibold text-[#16A34A]">
                {location.slot} • {location.label}
              </span>
            </div>

            <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar snap-x">
              {offers
                .filter((o) => o.active)
                .map((off, idx) => {
                  const shop = shops.find((s) => s.id === off.shopId);
                  return (
                    <button
                      key={off.id}
                      type="button"
                      onClick={() => {
                        setSelectedCoupon(off.couponCode);
                        if (shop) setSelectedShopId(shop.id);
                        toast.success(`Offer ${off.couponCode} selected!`);
                      }}
                      className={`snap-start min-w-[285px] sm:min-w-[330px] rounded-3xl bg-gradient-to-br ${
                        PROMO_GRADIENTS[idx % PROMO_GRADIENTS.length]
                      } p-5 text-left text-white shadow-md hover:scale-[1.01] transition-transform cursor-pointer flex flex-col justify-between`}
                    >
                      <div>
                        <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider">
                          CODE: {off.couponCode}
                        </span>
                        <h2 className="mt-2.5 font-display text-lg font-extrabold leading-snug">
                          {off.title}
                        </h2>
                        <p className="mt-1 text-xs text-white/85">{off.subtitle}</p>
                      </div>
                      <div className="mt-4 flex items-center justify-between text-[11px] font-bold text-white/95 pt-2 border-t border-white/15">
                        <span>{shop?.name ?? "Eligible Shops"}</span>
                        <span>Tap to Apply →</span>
                      </div>
                    </button>
                  );
                })}
            </div>
          </section>
        )}

        {/* C. "WHAT'S YOUR CATCH TODAY?" VISUAL CATEGORY TILES */}
        <section id="categories" aria-label="Catch Categories" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F2942]">
              What&apos;s Your Catch Today?
            </h2>
            {activeCategory !== "All" && (
              <button
                type="button"
                onClick={() => setActiveCategory("All")}
                className="text-xs font-bold text-[#FC8019] hover:underline cursor-pointer"
              >
                Clear Filter ({activeCategory})
              </button>
            )}
          </div>

          <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
            {CATEGORY_TILES.map((cat) => {
              const selected = activeCategory === cat.label;
              return (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => setActiveCategory(selected ? "All" : cat.label)}
                  className="group flex flex-col items-center gap-2 shrink-0 w-24 sm:w-28 cursor-pointer"
                >
                  <div
                    className={`relative h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-3xl ring-2 transition-all ${
                      selected
                        ? "ring-[#FC8019] scale-105 shadow-md"
                        : "ring-slate-200 group-hover:ring-[#FC8019]/60"
                    }`}
                  >
                    <Image src={cat.image} alt={cat.label} fill className="object-cover" />
                  </div>
                  <div className="text-center leading-tight">
                    <p
                      className={`text-xs font-bold ${
                        selected ? "text-[#FC8019]" : "text-[#0F2942]"
                      }`}
                    >
                      {cat.label}
                    </p>
                    <p className="text-[10px] text-slate-500">{cat.sub}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* D. MULTI-SHOP DISCOVERY GRID (when no single shop is open) */}
        {!activeShop && (
          <section id="shops-grid" className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2942]">
                Fresh Fish Shops Near You
              </h2>
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {SHOP_FILTERS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setShopFilter(chip)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      shopFilter === chip
                        ? "bg-[#0F2942] text-white"
                        : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-72 rounded-3xl bg-white animate-pulse ring-1 ring-slate-200" />
                ))}
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {filteredShops.map(({ shop, distanceKm, etaMins, shopOffer }) => (
                  <div
                    key={shop.id}
                    className="group overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200/90 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between"
                  >
                    <div
                      onClick={() => setSelectedShopId(shop.id)}
                      className="cursor-pointer"
                    >
                      <div className="relative h-44 w-full overflow-hidden">
                        <Image
                          src={shop.coverImage}
                          alt={shop.name}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0F2942]/90 via-transparent to-transparent" />
                        {shopOffer && (
                          <span className="absolute bottom-3 left-3 rounded-lg bg-[#FC8019] px-2.5 py-1 text-[11px] font-extrabold text-white shadow">
                            {shopOffer.title}
                          </span>
                        )}
                        <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#16A34A] shadow">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" /> Open Now
                        </span>
                      </div>

                      <div className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-base font-extrabold text-[#0F2942] group-hover:text-[#FC8019] transition-colors">
                            {shop.name}
                          </h3>
                          <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#16A34A] px-1.5 py-0.5 text-[11px] font-bold text-white shrink-0">
                            <Star className="h-3 w-3 fill-white" /> {shop.rating}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-[#0F2942]/80">
                          {etaMins} mins • {distanceKm} km
                        </p>
                        <p className="text-xs text-slate-500 truncate">{shop.specialty}</p>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedShopId(shop.id)}
                        className="text-xs font-bold text-[#FC8019] hover:underline cursor-pointer"
                      >
                        Browse Menu →
                      </button>
                      <button
                        type="button"
                        onClick={() => setDirectionsShop(shop)}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                      >
                        <Navigation className="h-3 w-3 text-[#FC8019]" /> Directions
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* E. SWIGGY-STYLE FISH PRODUCT MENU TILES (Shop View or Global Menu) */}
        <section id="fish-menu" className="space-y-5">
          {activeShop ? (
            <div className="rounded-3xl bg-white p-5 sm:p-6 ring-1 ring-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedShopId(null)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-[#0F2942] hover:bg-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> All Shops
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDirectionsShop(activeShop)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[#0F2942] cursor-pointer"
                  >
                    <Navigation className="h-3.5 w-3.5 text-[#FC8019]" /> Shop Info &amp; Maps
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#16A34A] ring-1 ring-[#16A34A]/25 cursor-pointer"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" /> Write a Review
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 pt-4">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-[#0F2942]">
                    {activeShop.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{activeShop.tagline}</p>
                  <p className="text-xs font-medium text-slate-600 mt-1">
                    {activeShop.address} • {activeShop.hours}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F8FAFC] px-4 py-3 ring-1 ring-slate-200 text-right shrink-0">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2 py-0.5 text-xs font-bold text-white">
                    <Star className="h-3.5 w-3.5 fill-white" /> {activeShop.rating}
                  </span>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {activeShop.reviewCount} verified ratings
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2942]">
                  Today&apos;s Fresh Catch Menu
                </h2>
                <p className="text-xs text-slate-500">
                  Compare Dam Fish &amp; Sea Fish cuts across verified local shops
                </p>
              </div>
            </div>
          )}

          {/* Dam Fish vs Sea Fish Tabs */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "ALL", label: "All Catch" },
                { id: "DAM FISH", label: "Dam Fish (Freshwater)" },
                { id: "SEA FISH", label: "Sea Fish (Marine)" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setWaterTab(t.id)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  waterTab === t.id
                    ? "bg-[#FC8019] text-white shadow-sm"
                    : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Swiggy-Style Fish Product Tiles */}
          <div className="grid gap-4 lg:grid-cols-2">
            {visibleProducts.map((product) => {
              const cutStyle = getCut(product);
              const inCart = getCartEntry(product.id, cutStyle);
              const shop = shops.find((s) => s.id === product.shopId);
              const showWeightPicker = weightPickerProductId === product.id;

              return (
                <div
                  key={product.id}
                  className="rounded-3xl bg-white p-4 sm:p-5 ring-1 ring-slate-200/90 shadow-xs hover:shadow-md transition-shadow flex justify-between gap-4"
                >
                  {/* Left Info Column */}
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                          product.waterType === "DAM FISH"
                            ? "bg-teal-50 text-teal-700 ring-1 ring-teal-200"
                            : "bg-[#0F2942] text-white"
                        }`}
                      >
                        {product.waterType}
                      </span>
                      {product.caughtToday && product.inStock && (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#16A34A] ring-1 ring-emerald-200">
                          CAUGHT TODAY
                        </span>
                      )}
                      {!product.inStock && (
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-rose-600">
                          SOLD OUT
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0F2942]">
                        {product.name}
                      </h3>
                      <p className="text-xs font-medium text-slate-500">
                        {product.tamilName} {!selectedShopId && shop ? `• ${shop.name}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-0.5 font-bold text-[#16A34A]">
                        <Star className="h-3.5 w-3.5 fill-[#16A34A]" /> {product.rating}
                      </span>
                      <span className="text-slate-400">({product.ratingCount})</span>
                      <span className="font-mono text-sm font-extrabold text-[#0F2942] ml-1">
                        ₹{product.pricePerKg} / kg
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 line-clamp-2">{product.description}</p>

                    {/* Cut Type Selector Pills */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {product.cutOptions.map((cut) => (
                        <button
                          key={cut}
                          type="button"
                          onClick={() =>
                            setSelectedCuts((prev) => ({ ...prev, [product.id]: cut }))
                          }
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            cutStyle === cut
                              ? "bg-[#0F2942] text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {cut}
                        </button>
                      ))}
                    </div>

                    {/* Quick Weight Selector Popover */}
                    {showWeightPicker && (
                      <div className="mt-2 rounded-2xl bg-[#F8FAFC] p-3 ring-1 ring-[#FC8019]/40 space-y-2">
                        <p className="text-[11px] font-bold text-[#0F2942]">
                          Choose Pack Weight:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {[250, 500, 1000, 2000].map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => addOrSetCartItem(product, g)}
                              className="rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0F2942] ring-1 ring-slate-200 hover:bg-[#FC8019] hover:text-white cursor-pointer"
                            >
                              {g >= 1000 ? `${g / 1000}kg` : `${g}g`} (₹
                              {Math.round((product.pricePerKg * g) / 1000)})
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step={0.25}
                            min={0.25}
                            placeholder="Custom kg (e.g. 1.5)"
                            value={customWeightInput[product.id] ?? ""}
                            onChange={(e) =>
                              setCustomWeightInput((prev) => ({
                                ...prev,
                                [product.id]: e.target.value,
                              }))
                            }
                            className="w-36 rounded-lg bg-white px-2.5 py-1 text-xs ring-1 ring-slate-200"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const kg = Number(customWeightInput[product.id] || 0);
                              if (kg >= 0.2) addOrSetCartItem(product, Math.round(kg * 1000));
                            }}
                            className="rounded-lg bg-[#FC8019] px-3 py-1 text-xs font-bold text-white cursor-pointer"
                          >
                            Set
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Photo Tile + Overlapping ADD + / Stepper */}
                  <div className="relative w-32 sm:w-36 shrink-0 flex flex-col items-center">
                    <div className="relative h-32 w-32 sm:h-36 sm:w-36 overflow-hidden rounded-2xl ring-1 ring-slate-200">
                      <Image
                        src={product.imageUrl}
                        alt={product.name}
                        fill
                        className={`object-cover ${!product.inStock ? "grayscale opacity-55" : ""}`}
                      />
                    </div>

                    <div className="-mt-5 relative z-10">
                      {!product.inStock ? (
                        <span className="inline-block rounded-xl bg-slate-200 px-4 py-1.5 text-xs font-bold text-slate-500 shadow">
                          Out
                        </span>
                      ) : inCart ? (
                        <div className="inline-flex items-center rounded-xl bg-white shadow-lg ring-1 ring-[#16A34A]/40">
                          <button
                            type="button"
                            aria-label={`Decrease ${product.name} weight`}
                            onClick={() =>
                              inCart.weightGrams <= 250
                                ? removeCartItem(product.id, cutStyle)
                                : updateCartWeight(
                                    product.id,
                                    cutStyle,
                                    inCart.weightGrams - 250
                                  )
                            }
                            className="px-2.5 py-1.5 text-[#16A34A] font-bold cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-1 font-mono text-xs font-extrabold text-[#16A34A]">
                            {inCart.weightGrams >= 1000
                              ? `${inCart.weightGrams / 1000}kg`
                              : `${inCart.weightGrams}g`}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${product.name} weight`}
                            onClick={() =>
                              updateCartWeight(
                                product.id,
                                cutStyle,
                                inCart.weightGrams + 250
                              )
                            }
                            className="px-2.5 py-1.5 text-[#16A34A] font-bold cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setWeightPickerProductId(showWeightPicker ? null : product.id)
                          }
                          className="rounded-xl bg-white px-5 py-1.5 text-xs font-extrabold text-[#FC8019] shadow-lg ring-1 ring-slate-200 hover:bg-[#FC8019] hover:text-white transition-colors cursor-pointer"
                        >
                          ADD +
                        </button>
                      )}
                    </div>

                    {inCart && (
                      <p className="mt-1 font-mono text-[11px] font-bold text-[#0F2942]">
                        ₹{Math.round((product.pricePerKg * inCart.weightGrams) / 1000)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* CUSTOMER REVIEWS & RATINGS SECTION */}
        <section id="reviews" className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#0F2942]">
                Verified Freshness Reviews
              </h2>
              <p className="text-xs text-slate-500">
                Real buyer feedback on cut cleanliness, freshness, and delivery speed
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!selectedShopId && shops[0]) setSelectedShopId(shops[0].id);
                setReviewModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <MessageSquarePlus className="h-4 w-4 text-[#FC8019]" /> Write a Review
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {visibleReviews.slice(0, 6).map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-display text-sm font-bold text-[#0F2942]">
                      {rev.customerName}
                    </p>
                    <p className="text-[10px] text-[#16A34A] font-semibold inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Verified Buyer • {rev.createdAt}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#16A34A] px-2 py-0.5 text-xs font-bold text-white">
                    <Star className="h-3 w-3 fill-white" /> {rev.rating}
                  </span>
                </div>
                {rev.productName && (
                  <p className="text-[11px] font-semibold text-[#FC8019]">{rev.productName}</p>
                )}
                <p className="text-xs text-slate-600 leading-relaxed">{rev.comment}</p>
                <div className="flex flex-wrap gap-1.5">
                  {rev.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-[#16A34A]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* SUBTLE FOOTER WITH PARTNER LOGIN (NO HEADER ADMIN TOGGLE) */}
      <footer className="border-t border-slate-200 bg-[#0F2942] text-slate-300 mt-10">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <p className="font-display text-base font-extrabold text-white">
              FISHVERSE Aqua Marketplace
            </p>
            <p className="text-xs text-slate-300">
              Mobile-first Dam &amp; Sea Fish Delivery • Chennai, Tamil Nadu
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <Link href="/seafood-intelligence" className="hover:text-white">
              Seafood Intelligence
            </Link>
            <Link href="/ai-advertising" className="hover:text-white">
              Offer Poster Studio
            </Link>
            <Link
              href="/owner"
              className="rounded-full bg-white/10 px-4 py-2 text-[#FC8019] ring-1 ring-white/15 hover:bg-white/15"
            >
              Shop Owner / Partner Login
            </Link>
          </div>
        </div>
      </footer>

      {/* F. FLOATING STICKY BOTTOM CART BAR */}
      {cart.length > 0 && (
        <div className="fixed bottom-16 md:bottom-4 inset-x-0 z-40 px-4 pointer-events-none">
          <div className="mx-auto max-w-2xl pointer-events-auto rounded-2xl bg-[#16A34A] px-5 py-3 text-white shadow-2xl flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-extrabold">
                {cart.length} {cart.length === 1 ? "Item" : "Items"} | ₹{cartSubtotal}
              </p>
              <p className="text-[11px] text-emerald-100">
                {cartSavings > 0
                  ? `Extra ₹${cartSavings} ${selectedCoupon} savings ready!`
                  : "Fresh cut & Google Maps ETA ready"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-[#0F2942] shadow hover:bg-slate-50 cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#FC8019]" />
              View Cart &amp; Bill →
            </button>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden grid grid-cols-4 py-2"
      >
        {[
          { id: "home", label: "Home", icon: Home },
          { id: "dam_sea", label: "Dam & Sea", icon: Fish },
          { id: "bills", label: "My Bills", icon: FileText },
          { id: "shops", label: "Shops", icon: Store },
        ].map((item) => {
          const Icon = item.icon;
          const active = mobileNavTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileNavTab(item.id as typeof mobileNavTab);
                if (item.id === "home") {
                  setSelectedShopId(null);
                  setWaterTab("ALL");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                } else if (item.id === "dam_sea") {
                  document.getElementById("fish-menu")?.scrollIntoView({ behavior: "smooth" });
                } else if (item.id === "bills") {
                  setBillsOpen(true);
                } else if (item.id === "shops") {
                  setSelectedShopId(null);
                  document.getElementById("shops-grid")?.scrollIntoView({ behavior: "smooth" });
                }
              }}
              className={`flex flex-col items-center gap-0.5 text-[10px] font-bold cursor-pointer ${
                active ? "text-[#FC8019]" : "text-slate-500"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* SHOP DIRECTIONS & INFO MODAL */}
      {directionsShop && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Shop Directions and Details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F2942]">
                  {directionsShop.name}
                </h3>
                <p className="text-xs text-slate-500">{directionsShop.specialty}</p>
              </div>
              <button
                type="button"
                aria-label="Close shop details"
                onClick={() => setDirectionsShop(null)}
                className="rounded-full bg-slate-100 p-1.5 text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200 text-xs space-y-2">
              <p className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-[#FC8019] shrink-0" />
                <span>{directionsShop.address}</span>
              </p>
              <p className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#16A34A] shrink-0" />
                <span>{directionsShop.hours}</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#0F2942] shrink-0" />
                <span>{directionsShop.phone}</span>
              </p>
              <p className="flex items-center gap-2 text-slate-500">
                <Smartphone className="h-4 w-4 shrink-0" />
                <span>FSSAI: {directionsShop.fssaiNumber}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={directionsShop.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] py-2.5 text-xs font-bold text-white"
              >
                <Navigation className="h-3.5 w-3.5" /> Google Maps
              </a>
              <button
                type="button"
                onClick={() => {
                  setSelectedShopId(directionsShop.id);
                  setDirectionsShop(null);
                }}
                className="rounded-xl bg-[#FC8019] py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                Open Shop Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALS & DRAWERS */}
      <LocationPickerModal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        location={location}
        onSelect={setLocation}
        shops={shops}
      />

      <CartAndCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        shop={cartShop}
        location={location}
        offers={offers}
        selectedCoupon={selectedCoupon}
        onSelectCoupon={setSelectedCoupon}
        onUpdateWeight={updateCartWeight}
        onRemoveItem={removeCartItem}
        onClearCart={() => setCart([])}
        onOrderCreated={(newOrder) => {
          setOrders((prev) => [newOrder, ...prev]);
          setActiveInvoice(newOrder);
        }}
      />

      <MyBillsModal
        open={billsOpen}
        onClose={() => setBillsOpen(false)}
        orders={orders}
        shops={shops}
        onOpenInvoice={(ord) => {
          setBillsOpen(false);
          setActiveInvoice(ord);
        }}
      />

      <InvoiceModal
        order={activeInvoice}
        shop={shops.find((s) => s.id === activeInvoice?.shopId)}
        onClose={() => setActiveInvoice(null)}
      />

      <ReviewModal
        open={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        shop={activeShop ?? shops[0]}
        products={products.filter((p) => p.shopId === (activeShop ?? shops[0])?.id)}
        onSubmitted={(nextShops, nextReviews) => {
          setShops(nextShops);
          setReviews(nextReviews);
        }}
      />
    </div>
  );
}
