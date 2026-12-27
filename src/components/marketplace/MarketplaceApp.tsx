"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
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
  AlertTriangle,
  Gift,
  ChefHat,
  BellRing,
  Flame,
  ShieldCheck,
  RotateCcw,
  Languages,
  Download,
  LocateFixed,
  UserCheck,
  LogOut,
  BookOpen,
} from "lucide-react";
const FishGuideModal = dynamic(
  () => import("./FishGuideModal").then((m) => m.FishGuideModal),
  { ssr: false }
);
import {
  useHistoryOverlay,
  useNavigationHistory,
} from "@/components/navigation/NavigationHistoryProvider";
import { AppBackBar } from "@/components/navigation/AppBackBar";
const OtpAuthWidget = dynamic(
  () => import("@/components/auth/OtpAuthWidget").then((m) => m.OtpAuthWidget),
  { ssr: false }
);
import { LegalFooterBar } from "@/components/legal/LegalFooterBar";
import { buildTelHref, buildWhatsAppHref, formatIndianPhone } from "@/lib/phone";
import { computeShopAvailability } from "@/lib/shop-availability";
import { subscribeToShopsRealtime } from "@/lib/supabase-realtime";
import type {
  CatchSubscription,
  CustomerSavedAddress,
  DeliverySettings,
  MarketplaceOffer,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceReview,
  MarketplaceShop,
  PublicMarketplaceSnapshot,
} from "@/lib/marketplace-types";
import {
  calculateEtaAndFee,
  DEFAULT_LOCATION,
  estimateNetYield,
  getShopCategoriesList,
  ITEM_CATEGORY_META,
  type ItemCategory,
} from "@/lib/marketplace-types";
import { getOneTimeCurrentLocation } from "@/lib/browser-gps";
import {
  type AppLang,
  CATEGORY_TRANSLATIONS,
  UI_TEXT,
} from "@/lib/i18n";
import type { SelectedLocation } from "./LocationPickerModal";
import {
  type CartEntry,
  computeOfferDiscount,
  computePackLineTotal,
  getProductDisplayPrice,
  getProductEnabledPacks,
} from "@/lib/cart-utils";
import { usePwaInstall } from "@/lib/use-pwa-install";
import { CategoryHubSection, ComingSoonCategoriesStrip } from "./CategoryHubSection";
import type { MarketplaceCategoryRow, ShopAdRow } from "@/lib/categories-db";
import {
  attachGtagConsentListener,
  trackAddToCart,
  trackBeginCheckout,
  trackGa4Ecommerce,
  trackSeoEvent,
} from "@/lib/analytics-client";

const LocationPickerModal = dynamic(
  () => import("./LocationPickerModal").then((m) => m.LocationPickerModal),
  { ssr: false }
);
const CartAndCheckoutDrawer = dynamic(
  () => import("./CartAndCheckoutDrawer").then((m) => m.CartAndCheckoutDrawer),
  { ssr: false }
);
const InvoiceModal = dynamic(
  () => import("./InvoiceAndBillsModal").then((m) => m.InvoiceModal),
  { ssr: false }
);
const MyBillsModal = dynamic(
  () => import("./InvoiceAndBillsModal").then((m) => m.MyBillsModal),
  { ssr: false }
);
const WalletReferralModal = dynamic(
  () => import("./MarketplaceExtraModals").then((m) => m.WalletReferralModal),
  { ssr: false }
);
const BulkCateringModal = dynamic(
  () => import("./MarketplaceExtraModals").then((m) => m.BulkCateringModal),
  { ssr: false }
);
const ReviewModal = dynamic(
  () => import("./ReviewModal").then((m) => m.ReviewModal),
  { ssr: false }
);
const InstallAppModal = dynamic(
  () => import("./InstallAppModal").then((m) => m.InstallAppModal),
  { ssr: false }
);

const CATEGORY_TILES = [
  { label: "Dam Fish", sub: "Freshwater", image: "/images/dam-fish-rohu.webp", alt: "Freshwater Dam Rohu and Catla fish" },
  { label: "Sea Fish", sub: "Marine", image: "/images/seer-fish.webp", alt: "Marine Sea Fish Seer Vanjaram whole catch" },
  { label: "Curry Cut", sub: "Kulambu", image: "/images/cat-curry-cut.webp", alt: "Cleaned Indian fish curry cut pieces on ice" },
  { label: "Fry Slices", sub: "Tawa Steaks", image: "/images/cat-fry-slices.webp", alt: "Fresh Seer fish Vanjaram tawa fry slice steaks" },
  { label: "Prawns & Crabs", sub: "Shellfish", image: "/images/prawns-snapper.webp", alt: "Coastal wild Tiger Prawns and shellfish" },
  { label: "Whole Cleaned", sub: "Gutted", image: "/images/pomfret-crab.webp", alt: "Whole gutted Silver Pomfret and Blue Crab" },
  { label: "Boneless Fillets", sub: "Zero Bone", image: "/images/fish-fillets-cut.webp", alt: "Boneless skinless white fish fillets" },
  { label: "Marinated Packs", sub: "Ready to Cook", image: "/images/cat-marinated-pack.webp", alt: "Masala marinated ready-to-cook fish steaks" },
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
  "from-[#C2410C] via-[#B93809] to-[#9A3412]",
  "from-[#0F766E] via-[#0D9488] to-[#0F2942]",
  "from-[#1E3A8A] via-[#0F2942] to-[#C2410C]",
];

const CLIENT_CACHE_TTL_MS = 20_000;
const QUICK_AREA_OPTIONS = [
  { label: "Gandhipuram, Coimbatore", pincode: "641012", lat: 11.01827, lng: 76.96777 },
  { label: "RS Puram, Coimbatore", pincode: "641002", lat: 11.0082, lng: 76.9496 },
  { label: "Peelamedu, Coimbatore", pincode: "641004", lat: 11.0289, lng: 77.0029 },
  { label: "Saibaba Colony, Coimbatore", pincode: "641011", lat: 11.0273, lng: 76.9465 },
  { label: "Singanallur, Coimbatore", pincode: "641005", lat: 10.9999, lng: 77.0287 },
];

export function MarketplaceApp({
  initialShopSlug,
  initialData,
  initialCategories,
  initialAds,
}: {
  initialShopSlug?: string;
  initialData?: PublicMarketplaceSnapshot;
  initialCategories?: MarketplaceCategoryRow[];
  initialAds?: ShopAdRow[];
}) {
  const [shops, setShops] = useState<MarketplaceShop[]>(() => initialData?.shops ?? []);
  const [products, setProducts] = useState<MarketplaceProduct[]>(() => initialData?.products ?? []);
  const [offers, setOffers] = useState<MarketplaceOffer[]>(() => initialData?.offers ?? []);
  const [orders, setOrders] = useState<MarketplaceOrder[]>(() => initialData?.orders ?? []);
  const [reviews, setReviews] = useState<MarketplaceReview[]>(() => initialData?.reviews ?? []);
  const [savedAddresses, setSavedAddresses] = useState<CustomerSavedAddress[]>(
    () => initialData?.addresses ?? []
  );
  const [deliverySettingsList, setDeliverySettingsList] = useState<DeliverySettings[]>(
    () => initialData?.deliverySettings ?? []
  );
  const [subscriptions, setSubscriptions] = useState<CatchSubscription[]>(
    () => initialData?.subscriptions ?? []
  );
  const [shopsTotal, setShopsTotal] = useState<number>(
    () => initialData?.shopsTotal ?? initialData?.shops?.length ?? 0
  );
  const [productsTotal, setProductsTotal] = useState<number>(
    () => initialData?.productsTotal ?? initialData?.products?.length ?? 0
  );
  const [shopsHasMore, setShopsHasMore] = useState<boolean>(
    () => Boolean(initialData?.shopsHasMore)
  );
  const [productsHasMore, setProductsHasMore] = useState<boolean>(
    () => Boolean(initialData?.productsHasMore)
  );
  const [shopPage, setShopPage] = useState(1);
  const [productPage, setProductPage] = useState(1);
  const [loadingMoreShops, setLoadingMoreShops] = useState(false);
  const [loadingMoreProducts, setLoadingMoreProducts] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [loading, setLoading] = useState(() => !initialData);

  const [location, setLocation] = useState<SelectedLocation>(() => {
    const p = initialData?.customerPrefs;
    const areaLabel = p?.areaLabel || DEFAULT_LOCATION.shortLabel;
    const lat = typeof p?.lat === "number" ? p.lat : DEFAULT_LOCATION.lat;
    const lng = typeof p?.lng === "number" ? p.lng : DEFAULT_LOCATION.lng;
    return {
      label: areaLabel,
      area: areaLabel,
      pincode: p?.pincode || DEFAULT_LOCATION.pincode,
      address: p?.areaLabel || DEFAULT_LOCATION.areaLabel,
      lat,
      lng,
      mapsUrl: `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`,
      slot: "Express Delivery",
    };
  });
  const [locationPrompted, setLocationPrompted] = useState<boolean>(
    () => Boolean(initialData?.customerPrefs?.locationPrompted)
  );
  const [locationSortByNearest, setLocationSortByNearest] = useState<boolean>(
    () => Boolean(initialData?.customerPrefs?.areaLabel)
  );
  const [detectingOpenLoc, setDetectingOpenLoc] = useState(false);
  const [locationBlockedState, setLocationBlockedState] = useState<
    "denied" | "unavailable" | null
  >(null);
  const [showAreaSearchBox, setShowAreaSearchBox] = useState(false);
  const [inlineAreaQuery, setInlineAreaQuery] = useState("");
  const [inlineAreaResults, setInlineAreaResults] = useState<
    Array<{ fullAddress: string; lat?: number; lng?: number }>
  >([]);
  const [inlineSearching, setInlineSearching] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [storeCategory, setStoreCategory] = useState<"all" | ItemCategory>("all");
  const [browseAllMode, setBrowseAllMode] = useState(false);
  const [fishGuideOpen, setFishGuideOpen] = useState(false);
  const navHist = useNavigationHistory();
  const [shopFilter, setShopFilter] = useState<(typeof SHOP_FILTERS)[number]>("All Shops");
  const [waterTab, setWaterTab] = useState<"ALL" | "DAM FISH" | "SEA FISH">("ALL");
  const [selectedShopId, setSelectedShopId] = useState<string | null>(() => {
    if (!initialShopSlug || !initialData?.shops) return null;
    const found = initialData.shops.find(
      (s) => s.slug === initialShopSlug || s.id === initialShopSlug
    );
    return found ? found.id : null;
  });
  const [directionsShop, setDirectionsShop] = useState<MarketplaceShop | null>(null);

  const [selectedCuts, setSelectedCuts] = useState<Record<string, string>>({});
  const [quickWeights, setQuickWeights] = useState<Record<string, number>>({});
  const [cleaningNotes, setCleaningNotes] = useState<Record<string, string>>({});
  const [weightPickerProductId, setWeightPickerProductId] = useState<string | null>(null);
  const [customWeightInput, setCustomWeightInput] = useState<Record<string, string>>({});

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState("EARLY15");

  const [billsOpen, setBillsOpen] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<MarketplaceOrder | null>(null);
  const [resumePaymentOrder, setResumePaymentOrder] = useState<MarketplaceOrder | null>(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [notifyProduct, setNotifyProduct] = useState<MarketplaceProduct | null>(null);
  const [notifyPhone, setNotifyPhone] = useState("");
  const [customerAccountModalOpen, setCustomerAccountModalOpen] = useState(false);
  const [verifiedCustomer, setVerifiedCustomer] = useState<{
    signedIn: boolean;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null>(null);
  const [mobileNavTab, setMobileNavTab] = useState<"home" | "dam_sea" | "bills" | "shops">("home");
  const [lang, setLang] = useState<AppLang>(() => initialData?.customerPrefs?.lang ?? "en");
  const { canNativeInstall, isInstalled, env, triggerNativeInstall } = usePwaInstall();
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [installModalTab, setInstallModalTab] = useState<"android" | "ios" | "qr">("android");
  const lastFetchedRef = useRef<number>(initialData ? Date.now() : 0);

  const openInstallFor = async (preferredTab: "android" | "ios" | "qr") => {
    if (preferredTab === "android" && canNativeInstall) {
      const outcome = await triggerNativeInstall();
      if (outcome === "accepted") return;
    }
    setInstallModalTab(preferredTab);
    setInstallModalOpen(true);
  };

  const persistCustomerPrefs = useCallback(
    async (prefs: {
      lang?: AppLang;
      locationPrompted?: boolean;
      areaLabel?: string;
      lat?: number;
      lng?: number;
      pincode?: string;
    }) => {
      try {
        await fetch("/api/marketplace", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "save_customer_prefs", ...prefs }),
        });
      } catch {
        // Non-blocking preference persistence
      }
    },
    []
  );

  // Clean up legacy localStorage keys and stale SW caches on app update
  useEffect(() => {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (!k) continue;
        const val = window.localStorage.getItem(k) || "";
        if (
          k.startsWith("fv_") ||
          /location|shop_loc|partner_loc/i.test(k) && /gandhipuram|11\.0168|76\.9688|11\.01827|76\.96777/i.test(val)
        ) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage cleanup failure
    }
    const authTimer = window.setTimeout(() => {
      fetch("/api/auth/otp", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.customer) setVerifiedCustomer(d.customer);
        })
        .catch(() => {});
    }, 600);
    if (typeof window !== "undefined" && "caches" in window) {
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) => k.startsWith("fishverse-shell-v") && k !== "fishverse-shell-v5")
              .map((k) => caches.delete(k))
          )
        )
        .catch(() => {});
    }
    return () => window.clearTimeout(authTimer);
  }, []);

  const toggleLanguage = () => {
    const next: AppLang = lang === "en" ? "ta" : "en";
    setLang(next);
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
    void persistCustomerPrefs({ lang: next });
  };

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const t = UI_TEXT[lang];

  const applyAreaSelection = useCallback(
    (picked: { label: string; lat: number; lng: number; pincode?: string; street?: string }) => {
      setLocation((prev) => ({
        ...prev,
        label: picked.label,
        area: picked.label,
        pincode: picked.pincode || prev.pincode,
        street: picked.street || prev.street,
        address: picked.street ? `${picked.street}, ${picked.label}` : picked.label,
        lat: picked.lat,
        lng: picked.lng,
        mapsUrl: `https://maps.google.com/?q=${picked.lat.toFixed(6)},${picked.lng.toFixed(6)}`,
      }));
      setLocationPrompted(true);
      setLocationSortByNearest(true);
      setShowAreaSearchBox(false);
      setLocationBlockedState(null);
      void persistCustomerPrefs({
        locationPrompted: true,
        areaLabel: picked.label,
        lat: picked.lat,
        lng: picked.lng,
        pincode: picked.pincode,
      });
    },
    [persistCustomerPrefs]
  );

  const handleRequestOpenLocation = async () => {
    setLocationPrompted(true);
    void persistCustomerPrefs({ locationPrompted: true });
    setDetectingOpenLoc(true);
    const gps = await getOneTimeCurrentLocation();
    if (!gps.ok) {
      setDetectingOpenLoc(false);
      setLocationBlockedState(gps.code === "denied" ? "denied" : "unavailable");
      setShowAreaSearchBox(true);
      toast.info(gps.message);
      return;
    }
    let label = "Current Location";
    let street = "";
    let area = "";
    let pincode = "";
    try {
      const rev = await fetch(
        `/api/maps?action=reverse_geocode&lat=${encodeURIComponent(gps.lat)}&lng=${encodeURIComponent(gps.lng)}`
      );
      if (rev.ok) {
        const d = (await rev.json()) as {
          result?: { street?: string; area?: string; city?: string; pincode?: string };
        };
        if (d.result?.area || d.result?.street) {
          label =
            d.result.area ||
            d.result.street?.split(",")[0]?.trim() ||
            d.result.city ||
            "Current Location";
          area = d.result.area || label;
          pincode = d.result.pincode || "";
          street = `${d.result.street || area}${d.result.city ? `, ${d.result.city}` : ""}`;
        }
      }
    } catch {
      // Keep exact GPS coordinates if reverse geocode fails
    } finally {
      setDetectingOpenLoc(false);
      applyAreaSelection({ label, lat: gps.lat, lng: gps.lng, street, pincode });
      toast.success(`Live location set: ${label}!`);
    }
  };

  const handleInlineAreaSearch = async () => {
    const q = inlineAreaQuery.trim();
    if (!q) return;
    setInlineSearching(true);
    try {
      const res = await fetch(`/api/maps?action=autocomplete&q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ fullAddress: string; lat?: number; lng?: number }>;
        };
        setInlineAreaResults((data.results || []).filter((r) => typeof r.lat === "number"));
      }
    } catch {
      // Fallback to preset areas below
    } finally {
      setInlineSearching(false);
    }
  };

  const loadData = useCallback(
    async (force = false) => {
      if (!force && lastFetchedRef.current && Date.now() - lastFetchedRef.current < CLIENT_CACHE_TTL_MS) {
        return;
      }
      try {
        const res = await fetch("/api/marketplace?limit=20", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        lastFetchedRef.current = Date.now();
        setShops(data.shops || []);
        setProducts(data.products || []);
        setShopsTotal(data.shopsTotal ?? data.shops?.length ?? 0);
        setProductsTotal(data.productsTotal ?? data.products?.length ?? 0);
        setShopsHasMore(Boolean(data.shopsHasMore));
        setProductsHasMore(Boolean(data.productsHasMore));
        setShopPage(1);
        setProductPage(1);
        setOffers(data.offers || []);
        setOrders(data.orders || []);
        setReviews(data.reviews || []);
        if (Array.isArray(data.addresses)) {
          setSavedAddresses(data.addresses);
        }
        if (Array.isArray(data.deliverySettings)) {
          setDeliverySettingsList(data.deliverySettings);
        }
        if (Array.isArray(data.subscriptions)) {
          setSubscriptions(data.subscriptions);
        }
        setNowMs(Date.now());

        if (initialShopSlug && Array.isArray(data.shops)) {
          const found = (data.shops as MarketplaceShop[]).find(
            (s) => s.slug === initialShopSlug || s.id === initialShopSlug
          );
          if (found) setSelectedShopId(found.id);
        }
      } finally {
        setLoading(false);
      }
    },
    [initialShopSlug]
  );

  const loadMoreShops = async () => {
    if (loadingMoreShops || !shopsHasMore) return;
    setLoadingMoreShops(true);
    try {
      const nextPage = shopPage + 1;
      const res = await fetch(`/api/marketplace?catalog=1&shopPage=${nextPage}&limit=20`);
      if (!res.ok) return;
      const data = await res.json();
      setShops((prev) => {
        const seen = new Set(prev.map((s) => s.id));
        const extra = ((data.shops || []) as MarketplaceShop[]).filter((s) => !seen.has(s.id));
        return [...prev, ...extra];
      });
      setShopPage(nextPage);
      setShopsHasMore(Boolean(data.shopsHasMore));
      if (typeof data.shopsTotal === "number") setShopsTotal(data.shopsTotal);
    } finally {
      setLoadingMoreShops(false);
    }
  };

  const loadMoreProducts = async () => {
    if (loadingMoreProducts || !productsHasMore) return;
    setLoadingMoreProducts(true);
    try {
      const nextPage = productPage + 1;
      const shopParam = selectedShopId ? `&shopId=${encodeURIComponent(selectedShopId)}` : "";
      const res = await fetch(
        `/api/marketplace?catalog=1&productPage=${nextPage}&limit=20${shopParam}`
      );
      if (!res.ok) return;
      const data = await res.json();
      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const extra = ((data.products || []) as MarketplaceProduct[]).filter((p) => !seen.has(p.id));
        return [...prev, ...extra];
      });
      setProductPage(nextPage);
      setProductsHasMore(Boolean(data.productsHasMore));
      if (typeof data.productsTotal === "number") setProductsTotal(data.productsTotal);
    } finally {
      setLoadingMoreProducts(false);
    }
  };

  const ordersRef = useRef<MarketplaceOrder[]>(orders);
  ordersRef.current = orders;
  const invoiceLinkedRef = useRef(false);

  useEffect(() => {
    attachGtagConsentListener();
    setNowMs(Date.now());
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("install") === "1") {
        setInstallModalOpen(true);
      }
    }
    let hydrateTimer: number | undefined;
    if (!initialData) {
      void loadData(true);
    } else if (initialData.isPublicCachedSnapshot) {
      // Edge-cached SSR painted immediately; hydrate private customer state after first paint
      hydrateTimer = window.setTimeout(() => void loadData(true), 250);
    }
    const onFocus = () => void loadData(false);
    window.addEventListener("focus", onFocus);
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel("fishverse-marketplace");
      ch.onmessage = () => void loadData(true);
    } catch {
      // Ignore
    }
    // Live Supabase Realtime subscription on public.shops (no manual refresh needed)
    const rtChannel = subscribeToShopsRealtime(() => {
      void loadData(true);
    });
    // Tick clock every 30s so scheduled opens/auto-reopens flip automatically
    const ticker = setInterval(() => setNowMs(Date.now()), 30000);
    return () => {
      if (hydrateTimer) window.clearTimeout(hydrateTimer);
      window.removeEventListener("focus", onFocus);
      ch?.close();
      rtChannel?.unsubscribe();
      clearInterval(ticker);
    };
  }, [initialData, loadData]);

  useEffect(() => {
    if (invoiceLinkedRef.current || typeof window === "undefined" || orders.length === 0) return;
    const invParam = new URLSearchParams(window.location.search).get("invoice")?.trim().toUpperCase();
    if (!invParam) return;
    const matchedOrder = ordersRef.current.find((o) => o.invoiceNumber.toUpperCase() === invParam);
    if (matchedOrder) {
      invoiceLinkedRef.current = true;
      setActiveInvoice(matchedOrder);
    }
  }, [orders]);

  const lastTrackedSearchRef = useRef("");
  useEffect(() => {
    const q = search.trim();
    if (q.length < 3 || q === lastTrackedSearchRef.current) return;
    const tmr = window.setTimeout(() => {
      lastTrackedSearchRef.current = q;
      trackSeoEvent("search_query", { searchTerm: q });
      trackGa4Ecommerce("search", { search_term: q });
    }, 900);
    return () => window.clearTimeout(tmr);
  }, [search]);

  const deepLinkAddedRef = useRef(false);
  useEffect(() => {
    if (deepLinkAddedRef.current || typeof window === "undefined" || products.length === 0) return;
    const qs = new URLSearchParams(window.location.search);
    const addId = qs.get("add")?.trim();
    if (!addId) return;
    const prod = products.find((p) => p.id === addId);
    if (!prod || !prod.inStock) return;
    deepLinkAddedRef.current = true;
    const wt = Math.max(100, Number(qs.get("weight")) || 500);
    const cut = qs.get("cut")?.trim() || prod.cutOptions[0] || "Standard Cut";
    setCart([{ product: prod, cutStyle: cut, weightGrams: wt }]);
    if (qs.get("checkout") === "1") setCartOpen(true);
    toast.success(`Added ${prod.name} to your cart!`);
  }, [products]);

  const activeShop = shops.find((s) => s.id === selectedShopId) ?? null;

  // Smart LIFO history-synced overlay stack + exact scroll position restoration
  const openShopWithScrollSave = (shopId: string) => {
    navHist?.saveScroll("home-shops");
    setSelectedShopId(shopId);
    trackSeoEvent("storefront_visit", { shopId });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "auto" });
  };
  const closeShopWithScrollRestore = () => {
    setSelectedShopId(null);
    if (
      typeof window !== "undefined" &&
      (window.location.pathname.startsWith("/shop/") || window.location.pathname.startsWith("/s/"))
    ) {
      window.history.replaceState(null, "", "/");
      document.title = "FissoFish (Fisso) — Fresh Fish, Seafood, Chicken, Mutton & Eggs Delivery";
    }
    navHist?.restoreScroll("home-shops");
  };
  useHistoryOverlay(Boolean(selectedShopId), closeShopWithScrollRestore, "customer-shop-view");
  useHistoryOverlay(locationModalOpen, () => setLocationModalOpen(false), "customer-location-modal");
  useHistoryOverlay(cartOpen, () => setCartOpen(false), "customer-cart-drawer");
  useHistoryOverlay(Boolean(directionsShop), () => setDirectionsShop(null), "customer-directions-modal");
  useHistoryOverlay(reviewModalOpen, () => setReviewModalOpen(false), "customer-review-modal");
  useHistoryOverlay(
    customerAccountModalOpen,
    () => setCustomerAccountModalOpen(false),
    "customer-account-modal"
  );

  const getCut = (p: MarketplaceProduct) => selectedCuts[p.id] ?? p.cutOptions[0] ?? "Curry Cut";

  const getCartEntry = (productId: string, cutStyle: string) =>
    cart.find((c) => c.product.id === productId && c.cutStyle === cutStyle);

  const addOrSetCartItem = (product: MarketplaceProduct, weightGrams: number) => {
    if (!product.inStock) return;
    const prodShop = shops.find((s) => s.id === product.shopId);
    if (prodShop) {
      if (prodShop.subscriptionExpired) {
        toast.error(
          lang === "ta"
            ? `${prodShop.name} தற்காலிகமாக கிடைக்கவில்லை. வேறு கடையைத் தேர்ந்தெடுக்கவும்.`
            : `${prodShop.name} is temporarily unavailable. Please choose another shop.`
        );
        return;
      }
      const avail = computeShopAvailability(prodShop, new Date(nowMs));
      const canPreorderClosed =
        prodShop.allowTomorrowPreorder !== false && prodShop.allowPreorderWhenClosed !== false;
      if (!avail.isOpen && !canPreorderClosed) {
        toast.error(
          `${prodShop.name} is currently closed (${avail.nextOpenLabel}). Browse menu or pick an open shop.`
        );
        return;
      }
    }
    const cutStyle = getCut(product);
    const cleaningNote = cleaningNotes[product.id];
    // Keep cart single-shop cleanly like Swiggy (warn and reset if switching shops)
    if (cart.length > 0 && cart[0].product.shopId !== product.shopId) {
      toast.info(`Switched basket to ${shops.find((s) => s.id === product.shopId)?.name}`);
      setCart([{ product, cutStyle, cleaningNote, weightGrams }]);
    } else {
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.product.id === product.id && c.cutStyle === cutStyle);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], weightGrams, cleaningNote };
          return next;
        }
        return [...prev, { product, cutStyle, cleaningNote, weightGrams }];
      });
    }
    setWeightPickerProductId(null);
    trackAddToCart({
      productId: product.id,
      shopId: product.shopId,
      name: product.name,
      category: product.itemCategory || "fish",
      price: computePackLineTotal(product, weightGrams),
      weightGrams,
      shopName: prodShop?.name,
    });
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
      avail: computeShopAvailability(shop, new Date(nowMs)),
      ...calculateEtaAndFee(shop, location.lat, location.lng),
      shopOffer: offers.find((o) => o.shopId === shop.id && o.active),
    }))
    .filter(({ shop, shopOffer }) => {
      if (storeCategory !== "all") {
        const shopCats = getShopCategoriesList(shop);
        const hasShopCat = shopCats.includes(storeCategory);
        const hasProdCat = products.some(
          (p) => p.shopId === shop.id && (p.itemCategory || "fish") === storeCategory
        );
        if (!hasShopCat && !hasProdCat) return false;
      }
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
    .sort((a, b) => {
      // Always sort OPEN shops first, followed by CLOSED shops at the bottom
      if (a.avail.isOpen !== b.avail.isOpen) return a.avail.isOpen ? -1 : 1;
      if (shopFilter === "Fastest Delivery") return a.etaMins - b.etaMins;
      if (locationSortByNearest) {
        if (a.coordsAvailable !== b.coordsAvailable) return a.coordsAvailable ? -1 : 1;
        if (a.coordsAvailable && b.coordsAvailable) return a.distanceKm - b.distanceKm;
      }
      return b.shop.rating - a.shop.rating;
    });

  // Filter menu items (for active shop or global search/category view)
  const visibleProducts = products.filter((p) => {
    if (selectedShopId && p.shopId !== selectedShopId) return false;
    if (storeCategory !== "all" && (p.itemCategory || "fish") !== storeCategory) return false;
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
    (s, c) => s + computePackLineTotal(c.product, c.weightGrams),
    0
  );
  const activeOfferObj = offers.find(
    (o) => o.active && o.couponCode.toUpperCase() === selectedCoupon.toUpperCase()
  );
  const cartSavings = computeOfferDiscount(activeOfferObj, cartSubtotal, 25);

  const visibleReviews = reviews.filter((r) =>
    selectedShopId ? r.shopId === selectedShopId : true
  );

  const openShopsSorted = shops
    .filter((s) => s.status === "active" && !s.isDemo)
    .map((s) => ({ shop: s, avail: computeShopAvailability(s, new Date(nowMs)) }))
    .sort((a, b) => Number(b.avail.isOpen) - Number(a.avail.isOpen));
  const firstOpenShop = openShopsSorted.find((x) => x.avail.isOpen)?.shop;
  const todaysCatchProducts = products
    .filter((p) => {
      if (!p.inStock) return false;
      const sh = shops.find((s) => s.id === p.shopId);
      if (!sh || sh.subscriptionExpired) return false;
      return true;
    })
    .sort((a, b) => {
      const aOpen = shops.find((s) => s.id === a.shopId);
      const bOpen = shops.find((s) => s.id === b.shopId);
      const aIsOpen = aOpen ? Number(computeShopAvailability(aOpen, new Date(nowMs)).isOpen) : 0;
      const bIsOpen = bOpen ? Number(computeShopAvailability(bOpen, new Date(nowMs)).isOpen) : 0;
      return bIsOpen - aIsOpen;
    })
    .slice(0, 8);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FAF8F5] text-[#14283F] pb-36 md:pb-16 flex flex-col">
      {/* A. COMPACT SWIGGY-STYLE HEADER (Logo + Location + Search + Account + Cart) */}
      <header className="sticky top-0 z-40 border-b border-[#EAE4DC] bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 py-2.5 flex flex-wrap lg:flex-nowrap items-center gap-2 sm:gap-3 justify-between">
          {/* Left: Brand + Location Selector */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
            <Link href="/" className="group flex items-center gap-2 shrink-0 min-h-[42px]">
              <div className="relative h-10 w-10 overflow-hidden rounded-xl bg-[#14283F] ring-1 ring-[#F36A21]/40 shadow-xs">
                <Image
                  src="/icons/customer-logo.webp"
                  alt="FissoFish"
                  width={40}
                  height={40}
                  priority
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="hidden sm:flex flex-col leading-none">
                <span className="font-display text-base font-extrabold tracking-tight text-[#14283F]">
                  Fisso<span className="text-[#F36A21]">Fish</span>
                </span>
                <span className="mt-0.5 text-[10px] font-bold tracking-wider text-[#16865B] uppercase">
                  Fresh Daily Cuts
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="flex min-h-[42px] items-center gap-1 rounded-full bg-[#FAF8F5] px-3 py-1.5 text-left ring-1 ring-[#EAE4DC] hover:bg-orange-50 max-w-[165px] sm:max-w-[210px] cursor-pointer"
            >
              <MapPin className="h-4 w-4 text-[#F36A21] shrink-0" />
              <span className="truncate text-xs font-extrabold text-[#14283F]">
                <span className="hidden sm:inline font-semibold text-slate-500">Deliver to </span>
                {location.label}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            </button>
          </div>

          {/* Center: Wide Rounded Search Bar */}
          <div className="order-3 w-full lg:order-2 lg:flex-1 lg:max-w-lg">
            <div className="relative">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === "ta" ? "மீன், இறால், சிக்கன் தேடுக..." : "Search fish, prawns, chicken..."}
                className="w-full min-h-[42px] rounded-full bg-[#FAF8F5] pl-10 pr-4 py-2 text-xs sm:text-sm text-[#14283F] ring-1 ring-[#EAE4DC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F36A21]"
              />
            </div>
          </div>

          {/* Right: Minimal High-Signal Controls (Language, Account, Cart) */}
          <div className="order-2 lg:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label="Switch Tamil or English language"
              className="inline-flex min-h-[42px] items-center gap-1 rounded-full bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-bold text-[#14283F] ring-1 ring-[#EAE4DC] hover:bg-slate-100 cursor-pointer"
            >
              <Languages className="h-3.5 w-3.5 text-[#F36A21]" />
              <span>{lang === "en" ? "தமிழ்" : "EN"}</span>
            </button>
            <button
              type="button"
              onClick={() => setCustomerAccountModalOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#FAF8F5] px-3 py-1.5 text-xs font-bold text-[#14283F] ring-1 ring-[#EAE4DC] hover:bg-slate-100 cursor-pointer"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#16865B]" />
              <span className="hidden sm:inline truncate max-w-[84px]">
                {verifiedCustomer?.signedIn
                  ? verifiedCustomer.name || "Account"
                  : "Account"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (cart.length > 0) {
                  setCartOpen(true);
                } else {
                  setBillsOpen(true);
                }
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#14283F] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#1e3a5c] cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-[#F36A21]" />
              <span>{cart.length > 0 ? `₹${cartSubtotal}` : "Cart"}</span>
              {cart.length > 0 && (
                <span className="rounded-full bg-[#F36A21] px-1.5 text-[10px] font-extrabold text-white">
                  {cart.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 space-y-7">
        {/* SWIGGY-STYLE ACTIVE CATEGORY CHIPS (Only active categories on first screen) */}
        {!activeShop && (
          <CategoryHubSection
            lang={lang}
            shops={shops}
            products={products}
            initialCategories={initialCategories}
            initialAds={initialAds}
            onSelectCategory={(cat) => setStoreCategory(cat)}
          />
        )}

        {/* LOCATION PROMPT — Shown ONLY when user has NOT already set a location, or explicitly asked/blocked */}
        {((!locationPrompted && !location.label) || showAreaSearchBox || Boolean(locationBlockedState)) && (
          <section
            aria-label="Customer Delivery Location Prompt"
            className="rounded-3xl bg-white p-4 sm:p-5 ring-1 ring-slate-200 shadow-xs space-y-3"
          >
            {!locationPrompted && !locationBlockedState && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-[#C2410C] ring-1 ring-orange-200">
                    <LocateFixed className="h-5 w-5" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-display text-sm font-extrabold text-[#0F2942]">
                      Find the nearest fresh fish shops in your area
                    </p>
                    <p className="text-xs text-slate-600">
                      Allow location access once so we can sort shops by distance and show accurate delivery times.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={detectingOpenLoc}
                    onClick={handleRequestOpenLocation}
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#C2410C] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#9A3412] cursor-pointer"
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                    {detectingOpenLoc ? "Detecting..." : "Allow Location"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLocationPrompted(true);
                      setShowAreaSearchBox(true);
                      void persistCustomerPrefs({ locationPrompted: true });
                    }}
                    className="min-h-[44px] inline-flex items-center rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-200 cursor-pointer"
                  >
                    Choose your area
                  </button>
                </div>
              </div>
            )}

            {locationBlockedState && (
              <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-xs text-amber-950 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-extrabold flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-[#C2410C] shrink-0" />
                    {locationBlockedState === "denied"
                      ? "Location access is blocked in your browser"
                      : "Location detection is unavailable right now"}
                  </p>
                  <button
                    type="button"
                    aria-label="Dismiss location notice"
                    onClick={() => setLocationBlockedState(null)}
                    className="rounded-full p-1 text-amber-900 hover:bg-amber-200/60 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-[11px]">
                  You can still browse all shops below by choosing your area — or turn Location back on:
                </p>
                <ul className="list-disc list-inside text-[11px] space-y-0.5 text-amber-900">
                  <li>
                    <strong>Android Chrome:</strong> Tap the Lock/Tune icon in the address bar →{" "}
                    <strong>Permissions</strong> → <strong>Location → Allow</strong>.
                  </li>
                  <li>
                    <strong>iPhone Safari:</strong> Open <strong>Settings → Privacy &amp; Security → Location Services → Safari Websites</strong> → select <strong>While Using the App</strong>.
                  </li>
                </ul>
              </div>
            )}

            {showAreaSearchBox && (
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-[#0F2942]">
                    Choose your area
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAreaSearchBox(false)}
                    className="text-xs font-semibold text-slate-600 hover:text-[#0F2942] cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      value={inlineAreaQuery}
                      onChange={(e) => setInlineAreaQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleInlineAreaSearch()}
                      placeholder="Search area or pincode (e.g. Gandhipuram, RS Puram, 641012)..."
                      className="w-full min-h-[44px] rounded-xl bg-slate-50 pl-10 pr-3 py-2 text-xs text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleInlineAreaSearch}
                    disabled={inlineSearching}
                    className="min-h-[44px] rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    {inlineSearching ? "..." : "Find"}
                  </button>
                </div>
                {inlineAreaResults.length > 0 && (
                  <div className="rounded-xl bg-slate-50 p-2 ring-1 ring-slate-200 space-y-1">
                    {inlineAreaResults.slice(0, 5).map((r, i) => (
                      <button
                        key={`${r.fullAddress}-${i}`}
                        type="button"
                        onClick={() => {
                          applyAreaSelection({
                            label: r.fullAddress.split(",")[0]?.trim() || r.fullAddress,
                            lat: r.lat!,
                            lng: r.lng!,
                            street: r.fullAddress,
                          });
                          setInlineAreaResults([]);
                        }}
                        className="w-full text-left rounded-lg px-3 py-2 text-xs text-[#0F2942] hover:bg-white cursor-pointer"
                      >
                        {r.fullAddress}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_AREA_OPTIONS.map((areaItem) => (
                    <button
                      key={areaItem.label}
                      type="button"
                      onClick={() => applyAreaSelection(areaItem)}
                      className="min-h-[44px] rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-[#0F2942] hover:bg-orange-50 hover:text-[#C2410C] cursor-pointer"
                    >
                      {areaItem.label} ({areaItem.pincode})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* HOME: SWIGGY-STYLE TODAY'S FRESH CATCH (Quick Add Cards) + POPULAR NEAR YOU + OFFERS */}
        {!activeShop && search.trim().length === 0 && !browseAllMode && (
          <div className="space-y-8">
            {/* 🔥 Today's Fresh Catch — Quick Add Directly from Product Cards */}
            <section aria-label="Today's Fresh Catch" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#14283F] flex items-center gap-1.5">
                    <Flame className="h-5 w-5 text-[#F36A21]" />
                    {lang === "ta" ? "இன்றைய புதிய பிடிப்பு" : "Today's Fresh Catch"}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {lang === "ta"
                      ? "எடை & வெட்டும் வகையைத் தேர்வு செய்து உடனே சேர்க்கவும்."
                      : "Pick weight & cut, then tap ADD — see cleaned weight before checkout."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBrowseAllMode(true);
                    setTimeout(() => document.getElementById("shops-grid")?.scrollIntoView({ behavior: "smooth" }), 50);
                  }}
                  className="text-xs font-extrabold text-[#F36A21] hover:underline shrink-0 cursor-pointer"
                >
                  {lang === "ta" ? "அனைத்துக் கடைகள் →" : "All Shops →"}
                </button>
              </div>

              {todaysCatchProducts.length === 0 ? (
                <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-[#EAE4DC] text-xs text-slate-600">
                  {lang === "ta"
                    ? "தற்போது புதிய பொருட்கள் பதிவேற்றப்படுகின்றன."
                    : "Fresh catches are updating — browse all partner shops below."}
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  {todaysCatchProducts.map((product) => {
                    const shop = shops.find((s) => s.id === product.shopId);
                    const avail = shop ? computeShopAvailability(shop, new Date(nowMs)) : null;
                    const shopClosed = Boolean(avail && !avail.isOpen);
                    const allowClosedPre =
                      shop?.allowTomorrowPreorder !== false &&
                      shop?.allowPreorderWhenClosed !== false;
                    const packs = getProductEnabledPacks(product);
                    const front = getProductDisplayPrice(product);
                    const selectedGrams = quickWeights[product.id] ?? packs[0]?.grams ?? 500;
                    const cutStyle = getCut(product);
                    const inCart = getCartEntry(product.id, cutStyle);
                    const estNet =
                      product.cleanedYieldPct && product.cleanedYieldPct > 0
                        ? Math.round((selectedGrams * product.cleanedYieldPct) / 100)
                        : estimateNetYield(cutStyle, selectedGrams).netGrams;
                    const unitLineTotal = computePackLineTotal(product, selectedGrams);
                    const deliveryText =
                      shop?.deliveryEnabled !== false
                        ? `Delivery ₹${Math.max(0, Number(shop?.deliveryBaseFee || 0))}`
                        : "Pickup only";

                    return (
                      <div
                        key={product.id}
                        className="overflow-hidden rounded-2xl bg-white ring-1 ring-[#EAE4DC] shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
                      >
                        <div>
                          <Link href={`/product/${encodeURIComponent(product.id)}`} className="block">
                            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#FAF8F5]">
                              <Image
                                src={product.imageUrl || "/images/seer-fish.webp"}
                                alt={product.name}
                                fill
                                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px"
                                className={`object-cover ${shopClosed ? "grayscale opacity-65" : ""}`}
                              />
                              <span
                                className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold shadow-xs ${
                                  shopClosed
                                    ? "bg-[#14283F]/90 text-amber-200"
                                    : "bg-[#16865B] text-white"
                                }`}
                              >
                                {shopClosed ? "Currently closed" : "Open now"}
                              </span>
                            </div>
                          </Link>

                          <div className="p-2.5 sm:p-3 space-y-1.5">
                            <Link href={`/product/${encodeURIComponent(product.id)}`} className="block">
                              <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#14283F] line-clamp-1">
                                {product.name}
                              </h3>
                              <p className="text-[11px] font-semibold text-[#16865B] line-clamp-1">
                                {product.tamilName}
                              </p>
                            </Link>
                            <p className="text-[10px] text-slate-600 line-clamp-1">
                              {shop?.name} • {deliveryText}
                            </p>
                            <p className="font-mono text-xs sm:text-sm font-extrabold text-[#14283F]">
                              ₹{front.price}/{lang === "ta" ? front.unitTa : front.unitEn}
                            </p>

                            {/* Inline Weight & Cut Selectors */}
                            <div className="grid grid-cols-1 gap-1 pt-0.5">
                              {packs.length > 0 && (
                                <select
                                  aria-label={`Weight for ${product.name}`}
                                  value={selectedGrams}
                                  onChange={(e) =>
                                    setQuickWeights((prev) => ({
                                      ...prev,
                                      [product.id]: Number(e.target.value),
                                    }))
                                  }
                                  className="w-full min-h-[36px] rounded-xl bg-[#FAF8F5] px-2 text-[11px] font-bold text-[#14283F] ring-1 ring-slate-200"
                                >
                                  {packs.map((pk) => (
                                    <option key={pk.grams} value={pk.grams}>
                                      {pk.label} — ₹{pk.price}
                                    </option>
                                  ))}
                                </select>
                              )}
                              {product.cutOptions.length > 0 && (
                                <select
                                  aria-label={`Cut style for ${product.name}`}
                                  value={cutStyle}
                                  onChange={(e) =>
                                    setSelectedCuts((prev) => ({
                                      ...prev,
                                      [product.id]: e.target.value,
                                    }))
                                  }
                                  className="w-full min-h-[36px] rounded-xl bg-[#FAF8F5] px-2 text-[11px] font-semibold text-[#14283F] ring-1 ring-slate-200"
                                >
                                  {product.cutOptions.map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>

                            <p className="text-[10px] font-semibold text-teal-800 leading-tight">
                              {selectedGrams}g whole → ~{estNet}g cleaned
                            </p>
                          </div>
                        </div>

                        <div className="px-2.5 pb-2.5 sm:px-3 sm:pb-3 space-y-1.5">
                          {shopClosed && !allowClosedPre ? (
                            <div className="space-y-1">
                              <button
                                type="button"
                                disabled
                                className="w-full min-h-[40px] rounded-xl bg-slate-200 text-[11px] font-extrabold text-slate-600 cursor-not-allowed"
                              >
                                Currently Closed
                              </button>
                              {firstOpenShop && firstOpenShop.id !== shop?.id && (
                                <Link
                                  href={`/shop/${encodeURIComponent(firstOpenShop.slug)}`}
                                  className="block text-center text-[10px] font-extrabold text-[#F36A21] hover:underline"
                                >
                                  Open: {firstOpenShop.name} →
                                </Link>
                              )}
                            </div>
                          ) : inCart ? (
                            <div className="flex min-h-[40px] items-center justify-between rounded-xl bg-[#16865B] px-1 text-white">
                              <button
                                type="button"
                                aria-label={`Decrease ${product.name}`}
                                onClick={() =>
                                  inCart.weightGrams <= 250
                                    ? removeCartItem(product.id, cutStyle)
                                    : updateCartWeight(product.id, cutStyle, inCart.weightGrams - 250)
                                }
                                className="min-h-[38px] min-w-[36px] flex items-center justify-center cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="font-mono text-xs font-extrabold">
                                {inCart.weightGrams >= 1000
                                  ? `${inCart.weightGrams / 1000}kg`
                                  : `${inCart.weightGrams}g`}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase ${product.name}`}
                                onClick={() =>
                                  updateCartWeight(product.id, cutStyle, inCart.weightGrams + 250)
                                }
                                className="min-h-[38px] min-w-[36px] flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => addOrSetCartItem(product, selectedGrams)}
                              className="w-full min-h-[40px] rounded-xl bg-[#F36A21] text-xs font-extrabold text-white hover:bg-[#D95614] cursor-pointer"
                            >
                              {shopClosed ? `PRE-BOOK • ₹${unitLineTotal}` : `ADD • ₹${unitLineTotal}`}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* ⭐ Popular Near You */}
            {openShopsSorted.length > 0 && (
              <section aria-label="Popular shops near you" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#14283F] flex items-center gap-1.5">
                    <Star className="h-5 w-5 text-[#F36A21] fill-[#F36A21]" />
                    {lang === "ta" ? "அருகிலுள்ள பிரபல கடைகள்" : "Popular Near You"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setBillsOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-[#14283F] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#16865B]" />
                    {lang === "ta" ? "மீண்டும் ஆர்டர் / பில்கள்" : "My Bills & Reorder"}
                  </button>
                </div>
                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {openShopsSorted.slice(0, 6).map(({ shop, avail }) => (
                    <Link
                      key={shop.id}
                      href={`/shop/${encodeURIComponent(shop.slug)}`}
                      className="rounded-2xl bg-white p-3.5 ring-1 ring-[#EAE4DC] shadow-xs hover:shadow-md flex items-center gap-3.5 transition"
                    >
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#FAF8F5]">
                        <Image
                          src={shop.coverImage || "/images/seer-fish.webp"}
                          alt={shop.name}
                          fill
                          sizes="64px"
                          className={`object-cover ${!avail.isOpen ? "grayscale opacity-65" : ""}`}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="font-display text-sm font-extrabold text-[#14283F] truncate">
                          {shop.name}
                        </p>
                        <p className="text-[11px] text-slate-600 truncate">
                          {shop.area || "Coimbatore"} •{" "}
                          {shop.deliveryEnabled !== false
                            ? `Delivery ₹${Math.max(0, Number(shop.deliveryBaseFee || 0))}`
                            : "Pickup only"}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-extrabold ${
                            avail.isOpen ? "text-[#16865B]" : "text-amber-800"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              avail.isOpen ? "bg-[#16865B]" : "bg-amber-600"
                            }`}
                          />
                          {avail.isOpen
                            ? "Open • Slots available"
                            : `Currently closed · ${avail.nextOpenLabel}`}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* 🎁 Today's Offers & Delivery Slots Strip */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setBrowseAllMode(true);
                  setShopFilter("Active Offers");
                  setTimeout(() => document.getElementById("promo-carousel")?.scrollIntoView({ behavior: "smooth" }), 60);
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-orange-50 px-4 text-xs font-extrabold text-[#F36A21] ring-1 ring-orange-200 hover:bg-orange-100 cursor-pointer"
              >
                <Tag className="h-3.5 w-3.5" /> Today&apos;s Offers
              </button>
              <button
                type="button"
                onClick={() => setBulkModalOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white px-4 text-xs font-extrabold text-[#14283F] ring-1 ring-[#EAE4DC] hover:bg-slate-50 cursor-pointer"
              >
                <ChefHat className="h-3.5 w-3.5 text-[#F36A21]" /> Catering / Bulk (5kg+)
              </button>
              <button
                type="button"
                onClick={() => setWalletModalOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-emerald-50 px-4 text-xs font-extrabold text-[#16865B] ring-1 ring-emerald-200 hover:bg-emerald-100 cursor-pointer"
              >
                <Gift className="h-3.5 w-3.5" /> Referral Rewards
              </button>
              <Link
                href="/track/search"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white px-4 text-xs font-extrabold text-[#14283F] ring-1 ring-[#EAE4DC] hover:bg-slate-50"
              >
                <Clock className="h-3.5 w-3.5 text-[#16865B]" /> Track Order
              </Link>
              <Link
                href="/refund-policy"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white px-4 text-xs font-bold text-slate-700 ring-1 ring-[#EAE4DC] hover:bg-slate-50"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#16865B]" /> Refund &amp; Freshness Guarantee
              </Link>
            </div>

            {/* Subtle Coming Soon Strip (Moved BELOW shopping content) */}
            <ComingSoonCategoriesStrip
              lang={lang}
              categories={initialCategories}
              shops={shops}
              products={products}
            />
          </div>
        )}

        {/* B. TOP PROMOTIONAL OFFER CAROUSEL TILES (Shown only after clicking into a shop, searching, or Offers) */}
        {(Boolean(activeShop) || search.trim().length > 0 || browseAllMode) && (
          <>
        {activeShop?.rushModeUntil &&
          new Date(activeShop.rushModeUntil).getTime() > nowMs && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-900">
              <span className="font-bold">
                {activeShop.name} is temporarily paused in Rush Mode to clear cutting orders — try Pre-Ordering Tomorrow&apos;s Morning Catch in Cart or browse another shop!
              </span>
            </div>
          )}

        {!selectedShopId && (
          <section id="promo-carousel" aria-label="Promotional Offers" className="space-y-3">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#0F2942]">
                Fresh Morning Catch &amp; Early-Bird Offers
              </h1>
              <span className="text-xs font-semibold text-[#15803D]">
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F2942]">
              {t.categoriesHeading}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFishGuideOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-cyan-50 px-3.5 text-xs font-extrabold text-[#0F2942] ring-1 ring-cyan-200 hover:bg-cyan-100 cursor-pointer"
              >
                <BookOpen className="h-4 w-4 text-[#0F766E]" />
                {lang === "ta" ? "மீன் விவரம்" : "Fish Guide"}
              </button>
              {activeCategory !== "All" && (
                <button
                  type="button"
                  onClick={() => setActiveCategory("All")}
                  className="min-h-[44px] px-2 text-xs font-bold text-[#C2410C] hover:underline cursor-pointer"
                >
                  {t.clearFilter} ({activeCategory})
                </button>
              )}
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar" aria-label="Main Store Categories">
            {(["all", "fish", "chicken", "mutton", "eggs_marinades"] as const).map((cat) => {
              const selected = storeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setStoreCategory(cat)}
                  className={`shrink-0 inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl px-4 text-sm font-extrabold cursor-pointer transition ${
                    selected
                      ? "bg-[#0F2942] text-white shadow-sm"
                      : "bg-white text-[#0F2942] ring-1 ring-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {cat === "all" ? (
                    <span>{lang === "ta" ? "அனைத்தும்" : "All / அனைத்தும்"}</span>
                  ) : (
                    <>
                      <span>{ITEM_CATEGORY_META[cat].emoji}</span>
                      <span>
                        {lang === "ta"
                          ? ITEM_CATEGORY_META[cat].labelTa
                          : `${ITEM_CATEGORY_META[cat].labelEn.split(" ")[0]} / ${ITEM_CATEGORY_META[cat].labelTa}`}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
            {CATEGORY_TILES.map((cat) => {
              const selected = activeCategory === cat.label;
              const tr = CATEGORY_TRANSLATIONS[cat.label];
              const displayLabel = lang === "ta" && tr ? tr.taLabel : cat.label;
              const displaySub = lang === "ta" && tr ? tr.taSub : cat.sub;
              return (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => setActiveCategory(selected ? "All" : cat.label)}
                  className="group flex flex-col items-center gap-2 shrink-0 w-24 sm:w-28 min-h-[44px] cursor-pointer"
                >
                  <div
                    className={`relative h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-3xl ring-2 transition-all ${
                      selected
                        ? "ring-[#FC8019] scale-105 shadow-md"
                        : "ring-slate-200 group-hover:ring-[#FC8019]/60"
                    }`}
                  >
                    <Image
                      src={cat.image}
                      alt={cat.alt}
                      width={96}
                      height={96}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="text-center leading-tight">
                    <p
                      className={`text-xs font-bold ${
                        selected ? "text-[#C2410C]" : "text-[#0F2942]"
                      }`}
                    >
                      {displayLabel}
                    </p>
                    <p className="text-[10px] text-slate-600">{displaySub}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 1-TAP "ORDER AGAIN" & QUICK TRUST / CATERING STRIP */}
        {!selectedShopId && orders.length > 0 && (
          <section aria-label="Order Again and Bulk Catering" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#0F2942] flex items-center gap-1.5">
                <RotateCcw className="h-4 w-4 text-[#FC8019]" />
                {t.orderAgainHeading}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWalletModalOpen(true)}
                  className="sm:hidden inline-flex min-h-[44px] items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200 cursor-pointer"
                >
                  <Gift className="h-3 w-3" /> FISH-9840
                </button>
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-white px-3.5 py-2 text-[11px] font-bold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ChefHat className="h-3.5 w-3.5 text-[#FC8019]" />
                  {lang === "ta" ? "விருந்து / ஹோட்டல் (5kg+)" : "Hotel / Event Catering (5kg+)"}
                </button>
              </div>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {orders.slice(0, 6).map((ord) => {
                const firstLine = ord.items[0];
                const matchingProduct = firstLine
                  ? products.find((p) => p.id === firstLine.productId)
                  : undefined;
                if (!firstLine || !matchingProduct) return null;
                return (
                  <div
                    key={ord.id}
                    className="min-w-[235px] shrink-0 rounded-2xl bg-white p-3.5 ring-1 ring-slate-200/80 shadow-xs flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase text-teal-700 truncate">
                        {ord.shopName}
                      </p>
                      <p className="text-xs font-extrabold text-[#0F2942] truncate">
                        {matchingProduct.name}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {(firstLine.weightGrams / 1000).toFixed(2)}kg • {firstLine.cutStyle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCuts((prev) => ({
                          ...prev,
                          [matchingProduct.id]: firstLine.cutStyle,
                        }));
                        addOrSetCartItem(matchingProduct, firstLine.weightGrams);
                      }}
                      className="shrink-0 min-h-[44px] rounded-xl bg-[#C2410C] px-3.5 py-2 text-[11px] font-extrabold text-white hover:bg-[#9A3412] cursor-pointer"
                    >
                      {t.reorder}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* D. MULTI-SHOP DISCOVERY GRID (when no single shop is open) */}
        {!activeShop && (
          <section id="shops-grid" className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2942]">
                {t.shopsHeading}
              </h2>
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {SHOP_FILTERS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setShopFilter(chip)}
                    className={`shrink-0 min-h-[44px] rounded-full px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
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
                  <div
                    key={n}
                    className="rounded-3xl bg-white ring-1 ring-slate-200 overflow-hidden animate-pulse"
                  >
                    <div className="h-44 bg-slate-200" />
                    <div className="p-4 space-y-2.5">
                      <div className="h-4 w-3/4 rounded bg-slate-200" />
                      <div className="h-3 w-1/2 rounded bg-slate-100" />
                      <div className="h-3 w-5/6 rounded bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredShops.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-slate-200 space-y-3">
                <p className="font-display text-base font-extrabold text-[#0F2942]">
                  {t.noShopsYet.replace("{area}", location.label)}
                </p>
                <p className="text-xs text-slate-500">
                  Try switching your delivery neighborhood or clearing active category filters.
                </p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setLocation({
                        label: DEFAULT_LOCATION.shortLabel,
                        area: DEFAULT_LOCATION.shortLabel,
                        pincode: DEFAULT_LOCATION.pincode,
                        address: DEFAULT_LOCATION.areaLabel,
                        lat: DEFAULT_LOCATION.lat,
                        lng: DEFAULT_LOCATION.lng,
                        mapsUrl: `https://maps.google.com/?q=${DEFAULT_LOCATION.lat.toFixed(6)},${DEFAULT_LOCATION.lng.toFixed(6)}`,
                        slot: "Express Delivery",
                      });
                      setShopFilter("All Shops");
                      setActiveCategory("All");
                      setSearch("");
                    }}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                  >
                    Change Location to Gandhipuram
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShopFilter("All Shops");
                      setActiveCategory("All");
                      setSearch("");
                    }}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-[#C2410C] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                  >
                    {t.resetFilters}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {filteredShops.map(({ shop, avail, coordsAvailable, distanceKm, etaMins, outOfZone, shopOffer }, idx) => {
                  const canDeliver = shop.deliveryEnabled !== false;
                  const isLcpShop = idx === 0;
                  const isShopExpired = Boolean(shop.subscriptionExpired);
                  const isShopClosed = isShopExpired || !avail.isOpen;
                  return (
                    <div
                      key={shop.id}
                      className={`group overflow-hidden rounded-3xl bg-white ring-1 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between ${
                        isShopClosed ? "ring-rose-200/80" : "ring-slate-200/90"
                      }`}
                    >
                      <div
                        onClick={() => openShopWithScrollSave(shop.id)}
                        className="cursor-pointer"
                      >
                        <div className="relative h-44 w-full overflow-hidden">
                          <Image
                            src={shop.coverImage}
                            alt={shop.name}
                            fill
                            priority={isLcpShop}
                            fetchPriority={isLcpShop ? "high" : undefined}
                            loading={idx < 2 ? "eager" : "lazy"}
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 310px"
                            className={`object-cover transition-transform duration-500 group-hover:scale-105 ${
                              isShopClosed ? "grayscale opacity-65" : ""
                            }`}
                          />
                          <div className={`absolute inset-0 ${isShopClosed ? "bg-[#031628]/55" : "bg-gradient-to-t from-[#0F2942]/90 via-transparent to-transparent"}`} />
                          {isShopClosed && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center gap-1.5">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3.5 py-1 text-xs font-extrabold tracking-wide text-white shadow-lg">
                                <span className="h-2 w-2 rounded-full bg-white" />
                                {isShopExpired
                                  ? lang === "ta"
                                    ? "தற்காலிகமாக கிடைக்கவில்லை"
                                    : "TEMPORARILY UNAVAILABLE"
                                  : shop.allowTomorrowPreorder !== false && shop.allowPreorderWhenClosed !== false
                                  ? "CLOSED NOW · PRE-BOOK TOMORROW"
                                  : "CLOSED"}
                              </span>
                              <span className="rounded-full bg-[#031628]/90 px-3 py-0.5 text-[11px] font-bold text-white shadow">
                                {isShopExpired
                                  ? lang === "ta"
                                    ? "ஆர்டர்கள் நிறுத்தப்பட்டுள்ளன"
                                    : "Orders paused for renewal"
                                  : avail.reopensInLabel || avail.nextOpenLabel}
                              </span>
                              {!isShopExpired && avail.reason && (
                                <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                                  {avail.reason}
                                </span>
                              )}
                            </div>
                          )}
                          {shopOffer && !isShopClosed && (
                            <span className="absolute bottom-3 left-3 rounded-lg bg-[#C2410C] px-2.5 py-1 text-[11px] font-extrabold text-white shadow">
                              {shopOffer.title}
                            </span>
                          )}
                          <div className="absolute top-3 left-3 flex flex-wrap gap-1">
                            {shop.isSample && (
                              <span className="rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[10px] font-bold text-slate-100">
                                {t.sampleBadge}
                              </span>
                            )}
                            {shop.isVerified && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#15803D] px-2.5 py-0.5 text-[10px] font-bold text-white">
                                <CheckCircle2 className="h-3 w-3" /> {t.verifiedBadge}
                              </span>
                            )}
                            {shop.halalCertified && (
                              <span className="rounded-full bg-emerald-950/90 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                                HALAL ✓
                              </span>
                            )}
                            <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                              {getShopCategoriesList(shop)
                                .map((c) => ITEM_CATEGORY_META[c].emoji)
                                .join(" ")}
                            </span>
                          </div>
                          {!isShopClosed && (
                            <span
                              className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold shadow ${
                                !canDeliver
                                  ? "text-[#0F2942]"
                                  : outOfZone
                                  ? "text-rose-700"
                                  : "text-[#15803D]"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  !canDeliver
                                    ? "bg-[#C2410C]"
                                    : outOfZone
                                    ? "bg-rose-700"
                                    : "bg-[#15803D]"
                                }`}
                              />
                              {!canDeliver ? t.pickupOnly : outOfZone ? "Outside Zone" : t.openNow}
                            </span>
                          )}
                        </div>

                        <div className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-base font-extrabold text-[#0F2942] group-hover:text-[#C2410C] transition-colors">
                              {shop.name}
                            </h3>
                            <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#15803D] px-1.5 py-0.5 text-[11px] font-bold text-white shrink-0">
                              <Star className="h-3 w-3 fill-white" /> {shop.rating}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#0F2942]/80 flex items-center gap-1.5">
                            {canDeliver ? (
                              <>
                                {outOfZone && <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />}
                                <span>
                                  {coordsAvailable
                                    ? `${t.expressDelivery} • ${etaMins} mins • ${distanceKm} km`
                                    : `${t.expressDelivery} • ${shop.area || shop.city || shop.address}`}
                                </span>
                              </>
                            ) : (
                              <span className="text-[#C2410C] font-bold">
                                {coordsAvailable
                                  ? `${t.pickupOnly} • ${distanceKm} km`
                                  : `${t.pickupOnly} • ${shop.area || shop.city || shop.address}`}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-600 truncate">{shop.specialty}</p>
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedShopId(shop.id)}
                          className="min-h-[44px] px-2 text-xs font-bold text-[#C2410C] hover:underline cursor-pointer"
                        >
                          Browse Menu →
                        </button>
                        <button
                          type="button"
                          onClick={() => setDirectionsShop(shop)}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                        >
                          <Navigation className="h-3 w-3 text-[#FC8019]" /> Directions
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {loadingMoreShops && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 pt-2">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-64 rounded-3xl bg-white ring-1 ring-slate-200 animate-pulse" />
                ))}
              </div>
            )}

            {!loading && shopsHasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={loadingMoreShops}
                  onClick={loadMoreShops}
                  className="min-h-[44px] rounded-2xl bg-white px-5 py-2.5 text-xs font-extrabold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  {loadingMoreShops
                    ? "Loading next 20 shops..."
                    : `Load More Shops (Showing ${shops.length} of ${shopsTotal})`}
                </button>
              </div>
            )}
          </section>
        )}

        {/* E. SWIGGY-STYLE FISH PRODUCT MENU TILES (Shop View or Global Menu) */}
        <section id="fish-menu" className="space-y-5">
          {activeShop ? (
            (() => {
              const activeAvail = computeShopAvailability(activeShop, new Date(nowMs));
              return (
                <>
                  {!activeAvail.isOpen && (
                    <div
                      role="status"
                      className="sticky top-[74px] z-20 rounded-2xl bg-rose-600 text-white px-4 py-3 shadow-lg flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 text-sm font-extrabold">
                        <Clock className="h-4 w-4 shrink-0" />
                        <span>
                          This shop is currently closed · {activeAvail.reopensInLabel || activeAvail.nextOpenLabel}
                          {activeAvail.reason ? ` (${activeAvail.reason})` : ""}
                        </span>
                      </div>
                      <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
                        Browsing only
                      </span>
                    </div>
                  )}
                  <div className="rounded-3xl bg-white p-5 sm:p-6 ring-1 ring-slate-200 shadow-sm space-y-4">
              <div className="-mx-5 -mt-5 sm:-mx-6 sm:-mt-6 overflow-hidden rounded-t-3xl">
                <AppBackBar
                  title={activeShop.name}
                  subtitle={activeShop.area || "Fresh Local Store"}
                  onBack={closeShopWithScrollRestore}
                  backLabel={lang === "ta" ? "பின்செல்" : "All Shops"}
                  showHome
                  homeHref="/"
                  lang={lang}
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setDirectionsShop(activeShop)}
                      className="inline-flex min-h-[42px] items-center gap-1 rounded-xl bg-slate-100 px-3 text-xs font-bold text-[#0F2942] cursor-pointer whitespace-nowrap"
                    >
                      <Navigation className="h-3.5 w-3.5 text-[#FC8019]" /> Maps
                    </button>
                  }
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-2 text-xs font-bold text-[#15803D] ring-1 ring-[#15803D]/25 cursor-pointer"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" /> Write a Review
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 pt-4">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-[#0F2942]">
                    {activeShop.name}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">{activeShop.tagline}</p>
                  <p className="text-xs font-medium text-slate-600 mt-1">
                    {activeShop.address} • {activeShop.hours}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="text-[11px] font-bold text-[#031628]">
                      {lang === "ta" ? "கடை ஆர்டர் உதவி:" : "Shop Order Support:"}{" "}
                      {formatIndianPhone(activeShop.customerCarePhone || activeShop.phone)}
                      {activeShop.customerCareHours ? ` (${activeShop.customerCareHours})` : ""}
                    </span>
                    <a
                      href={buildTelHref(activeShop.customerCarePhone || activeShop.phone)}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#031628] px-3 text-[11px] font-bold text-white"
                    >
                      <Phone className="h-3 w-3" /> Call
                    </a>
                    <a
                      href={buildWhatsAppHref(
                        activeShop.customerCareWhatsapp || activeShop.customerCarePhone || activeShop.whatsapp || activeShop.phone,
                        `Hi ${activeShop.name}, I have a question about fresh fish orders on FissoFish.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#047857] px-3 text-xs font-bold text-white"
                    >
                      WhatsApp
                    </a>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#F8FAFC] px-4 py-3 ring-1 ring-slate-200 self-start sm:self-center text-left sm:text-right shrink-0">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-2 py-0.5 text-xs font-bold text-white">
                    <Star className="h-3.5 w-3.5 fill-white" /> {activeShop.rating}
                  </span>
                  <p className="text-[11px] text-slate-600 mt-1">
                    {activeShop.reviewCount} {activeShop.reviewCount === 1 ? "rating" : "ratings"}
                    {activeShop.isSample ? ` • ${t.sampleBadge}` : ""}
                    {activeShop.deliveryEnabled === false ? ` • ${t.pickupOnly}` : ""}
                  </p>
                </div>
              </div>
            </div>
                </>
              );
            })()
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2942]">
                  {t.menuHeading}
                </h2>
                <p className="text-xs text-slate-500">
                  {t.estimatedWeightNote}
                </p>
              </div>
            </div>
          )}

          {/* Dam Fish vs Sea Fish Tabs */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "ALL", label: t.allCatch },
                { id: "DAM FISH", label: t.damTab },
                { id: "SEA FISH", label: t.seaTab },
              ] as const
            ).map((tItem) => (
              <button
                key={tItem.id}
                type="button"
                onClick={() => setWaterTab(tItem.id)}
                className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  waterTab === tItem.id
                    ? "bg-[#C2410C] text-white shadow-sm"
                    : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {tItem.label}
              </button>
            ))}
          </div>

          {/* Swiggy-Style Fish Product Tiles */}
          {loading ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 animate-pulse flex justify-between gap-4"
                >
                  <div className="flex-1 space-y-2.5">
                    <div className="h-4 w-24 rounded bg-slate-200" />
                    <div className="h-5 w-48 rounded bg-slate-200" />
                    <div className="h-3 w-full rounded bg-slate-100" />
                    <div className="h-8 w-36 rounded bg-slate-100" />
                  </div>
                  <div className="h-32 w-32 rounded-2xl bg-slate-200 shrink-0" />
                </div>
              ))}
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-slate-200 space-y-3">
              <p className="font-display text-base font-extrabold text-[#0F2942]">
                {t.noProductsYet.replace("{area}", location.label)}
              </p>
              <button
                type="button"
                onClick={() => {
                  setWaterTab("ALL");
                  setActiveCategory("All");
                  setSearch("");
                }}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#C2410C] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
              >
                {t.resetFilters}
              </button>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {visibleProducts.map((product) => {
                const cutStyle = getCut(product);
                const inCart = getCartEntry(product.id, cutStyle);
                const shop = shops.find((s) => s.id === product.shopId);
                const prodShopAvail = shop ? computeShopAvailability(shop, new Date(nowMs)) : null;
                const isProdShopClosed = Boolean(prodShopAvail && !prodShopAvail.isOpen);
                const showWeightPicker = weightPickerProductId === product.id && !isProdShopClosed;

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
                        {product.isSample && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200">
                            {t.sampleBadge}
                          </span>
                        )}
                        {product.caughtToday && product.inStock && (
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#15803D] ring-1 ring-emerald-200">
                            CAUGHT TODAY
                          </span>
                        )}
                        {product.inStock && product.stockGrams > 0 && product.stockGrams <= 4000 && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 ring-1 ring-amber-200">
                            <Flame className="h-2.5 w-2.5 text-[#FC8019]" />
                            Only {(product.stockGrams / 1000).toFixed(1)}kg left today!
                          </span>
                        )}
                        {!product.inStock && (
                          <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-rose-600">
                            {t.soldOut}
                          </span>
                        )}
                      </div>

                    {/* Licious / FreshToHome Trust & Catch Origin Strip */}
                    <p className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-700 bg-teal-50/60 px-2 py-0.5 rounded-md">
                      <ShieldCheck className="h-3 w-3 shrink-0" />
                      {product.caughtTimeNote || "5:30 AM Catch • 0–4°C Ice-Packed • Zero Chemicals"}
                      {product.catchOrigin ? ` • ${product.catchOrigin}` : ""}
                    </p>

                    <div>
                      <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0F2942]">
                        {product.name}
                      </h3>
                      <p className="text-xs font-medium text-slate-500">
                        {product.tamilName} {!selectedShopId && shop ? `• ${shop.name}` : ""}
                      </p>
                    </div>

                    {(() => {
                      const front = getProductDisplayPrice(product);
                      const enabledPacks = getProductEnabledPacks(product);
                      return (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-0.5 font-bold text-[#15803D]">
                              <Star className="h-3.5 w-3.5 fill-[#15803D]" /> {product.rating}
                            </span>
                            <span className="text-slate-600">({product.ratingCount})</span>
                            <span className="font-mono text-sm font-extrabold text-[#0F2942] ml-1">
                              ₹{front.price} / {lang === "ta" ? front.unitTa : front.unitEn}
                            </span>
                          </div>
                          {enabledPacks.length > 1 && (
                            <div className="flex flex-wrap gap-1.5">
                              {enabledPacks.map((pk) => (
                                <span
                                  key={pk.grams}
                                  className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0F2942]"
                                >
                                  {pk.label}: ₹{pk.price}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    {(product.morningPricePerKg || product.eveningPricePerKg || product.tomorrowPricePerKg) && (
                      <p className="text-[11px] font-bold text-sky-800 bg-sky-50 px-2 py-0.5 rounded-md inline-block">
                        {product.morningPricePerKg != null ? `Morning ₹${product.morningPricePerKg}` : ""}
                        {product.morningPricePerKg != null && product.eveningPricePerKg != null ? " · " : ""}
                        {product.eveningPricePerKg != null ? `Evening ₹${product.eveningPricePerKg}` : ""}
                        {product.tomorrowPricePerKg != null ? ` · Tomorrow ₹${product.tomorrowPricePerKg}` : ""}
                      </p>
                    )}

                    <p className="text-xs text-slate-600 line-clamp-2">{product.description}</p>

                    {/* Cut Type & Cleaning Preference Pills */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {product.cutOptions.map((cut) => (
                        <button
                          key={cut}
                          type="button"
                          onClick={() =>
                            setSelectedCuts((prev) => ({ ...prev, [product.id]: cut }))
                          }
                          className={`min-h-[42px] sm:min-h-[34px] rounded-xl px-3.5 py-2 sm:py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                            cutStyle === cut
                              ? "bg-[#0F2942] text-white"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                          }`}
                        >
                          {cut}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-teal-800 font-semibold">
                      <span>
                        500g gross → ~
                        {product.cleanedYieldPct && product.cleanedYieldPct > 0
                          ? Math.round((500 * product.cleanedYieldPct) / 100)
                          : estimateNetYield(cutStyle, 500).netGrams}
                        g net • {t.estimatedWeightNote}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {["Include Head & Tail", "Skinless"].map((pref) => {
                          const activePref = cleaningNotes[product.id] === pref;
                          return (
                            <button
                              key={pref}
                              type="button"
                              onClick={() =>
                                setCleaningNotes((prev) => ({
                                  ...prev,
                                  [product.id]: activePref ? "" : pref,
                                }))
                              }
                              className={`min-h-[40px] sm:min-h-[32px] rounded-xl px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                                activePref
                                  ? "bg-teal-700 text-white"
                                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                              }`}
                            >
                              {pref}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                      {/* Quick Subscription Trigger */}
                      {product.inStock && (
                        <button
                          type="button"
                          onClick={() => {
                            addOrSetCartItem(product, 1000);
                            setCartOpen(true);
                            toast.info("Choose 'Every Sunday' or 'Twice a Week' inside Cart for 5% OFF!");
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-teal-50 px-3 py-1.5 text-[11px] font-bold text-teal-800 ring-1 ring-teal-200 hover:bg-teal-100 cursor-pointer"
                        >
                          Subscribe (Every Sunday • 5% OFF)
                        </button>
                      )}

                    {/* Quick Weight Selector Popover */}
                    {showWeightPicker && (
                      <div className="mt-2 rounded-2xl bg-[#F8FAFC] p-3 ring-1 ring-[#FC8019]/40 space-y-2">
                        <p className="text-[11px] font-bold text-[#0F2942]">
                          Choose Pack Weight:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {getProductEnabledPacks(product).map((pk) => (
                            <button
                              key={pk.grams}
                              type="button"
                              onClick={() => addOrSetCartItem(product, pk.grams)}
                              className="min-h-[42px] rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-[#0F2942] ring-1 ring-slate-200 hover:bg-[#FC8019] hover:text-white cursor-pointer"
                            >
                              {pk.label} (₹{pk.price})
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
                            className="rounded-lg bg-[#C2410C] px-3 py-1 text-xs font-bold text-white cursor-pointer"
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
                        width={144}
                        height={144}
                        loading="lazy"
                        className={`h-full w-full object-cover ${!product.inStock ? "grayscale opacity-55" : ""}`}
                      />
                    </div>

                    <div className="-mt-5 relative z-10">
                      {isProdShopClosed &&
                      !(
                        shop?.allowTomorrowPreorder !== false &&
                        shop?.allowPreorderWhenClosed !== false
                      ) ? (
                        <button
                          type="button"
                          disabled
                          className="min-h-[44px] rounded-xl bg-slate-200 px-3.5 py-2 text-[11px] font-extrabold text-slate-600 shadow ring-1 ring-slate-300 cursor-not-allowed"
                        >
                          Currently Closed
                        </button>
                      ) : !product.inStock ? (
                        <button
                          type="button"
                          onClick={() => {
                            setNotifyProduct(product);
                            setNotifyPhone("");
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-amber-100 px-3 py-1.5 text-[11px] font-extrabold text-amber-900 shadow ring-1 ring-amber-300 hover:bg-amber-200 cursor-pointer"
                        >
                          <BellRing className="h-3 w-3" /> {t.notifyMe}
                        </button>
                      ) : inCart ? (
                        <div className="inline-flex items-center rounded-xl bg-white shadow-lg ring-1 ring-[#15803D]/40">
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
                            className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[#15803D] font-bold cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-1 font-mono text-xs font-extrabold text-[#15803D]">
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
                            className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[#15803D] font-bold cursor-pointer"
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
                          className="min-h-[44px] rounded-xl bg-white px-5 py-2 text-xs font-extrabold text-[#C2410C] shadow-lg ring-1 ring-slate-200 hover:bg-[#C2410C] hover:text-white transition-colors cursor-pointer"
                        >
                          {t.addBtn}
                        </button>
                      )}
                    </div>

                    {inCart && (
                      <p className="mt-1 font-mono text-[11px] font-bold text-[#0F2942]">
                        Est. ₹{computePackLineTotal(product, inCart.weightGrams)}
                      </p>
                    )}
                  </div>
                </div>
              );
              })}
            </div>
          )}

          {loadingMoreProducts && (
            <div className="grid gap-4 lg:grid-cols-2 pt-2">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-44 rounded-3xl bg-white ring-1 ring-slate-200 animate-pulse" />
              ))}
            </div>
          )}

          {!loading && productsHasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loadingMoreProducts}
                onClick={loadMoreProducts}
                className="min-h-[44px] rounded-2xl bg-white px-6 py-2.5 text-xs font-extrabold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                {loadingMoreProducts
                  ? "Loading next 20 items..."
                  : `Load More Catch (Showing ${products.length} of ${productsTotal})`}
              </button>
            </div>
          )}
        </section>

        {/* CUSTOMER REVIEWS & RATINGS SECTION */}
        <section id="reviews" className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#0F2942]">
                {t.reviewsHeading}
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
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <MessageSquarePlus className="h-4 w-4 text-[#FC8019]" /> {t.writeReview}
            </button>
          </div>

          {loading ? (
            <div className="grid gap-4 md:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-32 rounded-2xl bg-white p-4 ring-1 ring-slate-200 animate-pulse"
                />
              ))}
            </div>
          ) : visibleReviews.length === 0 ? (
            <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200 text-xs text-slate-500">
              {t.noReviewsYet}
            </div>
          ) : (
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
                      <div className="flex flex-wrap items-center gap-1.5">
                        {rev.isSample && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                            {t.sampleBadge}
                          </span>
                        )}
                        {rev.verifiedBuyer && (
                          <span className="text-[10px] text-[#15803D] font-semibold inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> {t.verifiedBadge}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-600">{rev.createdAt}</span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#15803D] px-2 py-0.5 text-xs font-bold text-white">
                      <Star className="h-3 w-3 fill-white" /> {rev.rating}
                    </span>
                  </div>
                  {rev.productName && (
                    <p className="text-[11px] font-semibold text-[#C2410C]">{rev.productName}</p>
                  )}
                  <p className="text-xs text-slate-700 leading-relaxed">{rev.comment}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {rev.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-[#15803D]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
          </>
        )}
      </main>

      {/* SUBTLE FOOTER WITH ANDROID/IOS APP DOWNLOAD & PARTNER LOGIN */}
      <footer className="border-t border-slate-200 bg-[#0F2942] text-slate-300 mt-10">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
          {/* Android & iOS Mobile App Download Strip */}
          <div className="rounded-3xl bg-white/8 border border-white/15 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-[#031628] ring-1 ring-sky-400/55 shadow-lg">
                <Image
                  src="/icons/customer-logo.webp"
                  alt="Fisso Icon"
                  width={56}
                  height={56}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-300">
                  <Smartphone className="h-4 w-4" /> Mobile Apps Available
                </p>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-white">
                  Install Fisso &amp; Fisso Partner on Android &amp; iPhone
                </h2>
                <p className="text-xs text-slate-300">
                  Separate home-screen apps for customers and shop owners — instant launch, live GPS ETA, and digital bills.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/get-apps"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#0EA5E9] px-4 py-2.5 text-xs font-extrabold text-[#031628] shadow hover:bg-sky-400"
              >
                <Download className="h-4 w-4" />
                Download Hub &amp; QR
              </Link>
              <button
                type="button"
                onClick={() => openInstallFor("android")}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#10B981] px-4 py-2.5 text-xs font-extrabold text-[#031628] shadow hover:bg-emerald-400 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Android
              </button>
              <button
                type="button"
                onClick={() => openInstallFor("ios")}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#031628] shadow hover:bg-slate-100 cursor-pointer"
              >
                <Smartphone className="h-4 w-4 text-[#0369A1]" />
                iPhone / iOS
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 border-t border-white/10 pt-6">
            <div className="flex items-center gap-3">
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-[#031628] ring-1 ring-sky-400/50 shadow">
                <Image
                  src="/icons/customer-logo.webp"
                  alt="Fisso"
                  width={40}
                  height={40}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="space-y-0.5">
                <p className="font-display text-base font-extrabold text-white">
                  Fisso
                </p>
                <p className="text-xs text-slate-300">
                  Fresh Dam &amp; Sea fish delivered from trusted local shops in Coimbatore
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
              <Link href="/get-apps" className="hover:text-white">
                Install App
              </Link>
              <Link href="/track/search" className="hover:text-white">
                Track Order
              </Link>
              <Link href="/terms" className="hover:text-white">
                Terms
              </Link>
              <Link href="/privacy" className="hover:text-white">
                Privacy Policy
              </Link>
              <Link href="/partner-terms" className="hover:text-white">
                Partner Agreement
              </Link>
              <Link href="/contact" className="hover:text-white">
                Contact
              </Link>
              <Link
                href="/partner/"
                className="rounded-full bg-emerald-500/20 px-4 py-2 text-emerald-300 ring-1 ring-emerald-400/35 hover:bg-emerald-500/30 font-bold"
              >
                Own a fish shop? Join Fisso Partner →
              </Link>
            </div>
          </div>
          <LegalFooterBar lang={lang} theme="dark" />
        </div>
      </footer>

      {/* F. FLOATING STICKY BOTTOM CART BAR */}
      {cart.length > 0 && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 inset-x-0 z-40 px-4 pointer-events-none">
          <div className="mx-auto max-w-2xl pointer-events-auto rounded-2xl bg-[#16865B] px-4 py-2.5 text-white shadow-2xl flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-extrabold">
                {cart.length} {cart.length === 1 ? "Item" : "Items"} • ₹{cartSubtotal}
              </p>
              <p className="text-[11px] text-emerald-100">
                {cartSavings > 0
                  ? `Extra ₹${cartSavings} ${selectedCoupon} savings ready!`
                  : t.estimatedWeightNote}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (cart.length > 0) {
                  trackBeginCheckout({
                    shopId: cart[0].product.shopId,
                    value: cartSubtotal,
                    items: cart.map((c) => ({
                      id: c.product.id,
                      name: c.product.name,
                      category: c.product.itemCategory || "fish",
                      price: computePackLineTotal(c.product, c.weightGrams),
                    })),
                  });
                }
                setCartOpen(true);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-[#14283F] shadow hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#F36A21]" />
              View Cart • ₹{cartSubtotal}
            </button>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION BAR (44px+ targets & iPhone home bar safe area) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden grid grid-cols-4 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
      >
        {[
          { id: "home", label: t.homeNav, icon: Home },
          { id: "dam_sea", label: t.damSeaNav, icon: Fish },
          { id: "bills", label: t.billsNav, icon: FileText },
          { id: "shops", label: t.shopsNav, icon: Store },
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
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer ${
                active ? "text-[#C2410C]" : "text-slate-600"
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
                className="rounded-xl bg-[#C2410C] py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                Open Shop Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALS & DRAWERS (lazy-loaded on demand to keep initial JS tiny) */}
      {locationModalOpen && (
        <LocationPickerModal
          open={locationModalOpen}
          onClose={() => setLocationModalOpen(false)}
          location={location}
          onSelect={(loc) => {
            setLocation(loc);
            setLocationSortByNearest(true);
            setLocationPrompted(true);
            setLocationBlockedState(null);
            void persistCustomerPrefs({
              locationPrompted: true,
              areaLabel: loc.area || loc.label,
              lat: loc.lat,
              lng: loc.lng,
              pincode: loc.pincode,
            });
          }}
          shops={shops}
          savedAddresses={savedAddresses}
          onAddressesUpdated={setSavedAddresses}
        />
      )}

      {cartOpen && (
        <CartAndCheckoutDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          lang={lang}
          cart={cart}
          shop={
            cartShop ??
            shops.find((s) => s.id === resumePaymentOrder?.shopId)
          }
          deliverySettings={deliverySettingsList.find(
            (d) =>
              d.shopId ===
              (cartShop?.id ?? resumePaymentOrder?.shopId)
          )}
          location={location}
          savedAddresses={savedAddresses}
          onAddressesUpdated={setSavedAddresses}
          onSelectLocation={(loc) => {
            setLocation(loc);
            setLocationSortByNearest(true);
          }}
          onOpenLocationPicker={() => {
            setCartOpen(false);
            setLocationModalOpen(true);
          }}
          offers={offers}
          selectedCoupon={selectedCoupon}
          onSelectCoupon={setSelectedCoupon}
          onUpdateWeight={updateCartWeight}
          onRemoveItem={removeCartItem}
          onClearCart={() => setCart([])}
          onOrderCreated={(newOrder) => {
            setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrder.id)]);
            setActiveInvoice(newOrder);
          }}
          resumePaymentOrder={resumePaymentOrder}
          onClearResumePayment={() => setResumePaymentOrder(null)}
          onShopClosedRefresh={() => void loadData(true)}
        />
      )}

      {billsOpen && (
        <MyBillsModal
          open={billsOpen}
          onClose={() => setBillsOpen(false)}
          lang={lang}
          orders={orders}
          shops={shops}
          subscriptions={subscriptions}
          onReorder={(ord) => {
            const shopProds = products.filter((p) => p.shopId === ord.shopId);
            const rebuilt: CartEntry[] = [];
            for (const item of ord.items) {
              const p = shopProds.find((x) => x.id === item.productId);
              if (p && p.inStock) {
                rebuilt.push({
                  product: p,
                  cutStyle: item.cutStyle,
                  cleaningNote: item.cleaningNote,
                  weightGrams: item.weightGrams,
                });
              }
            }
            if (rebuilt.length === 0) {
              toast.info("Items from that order are currently sold out — choose another fresh catch.");
              return;
            }
            setCart(rebuilt);
            setSelectedShopId(ord.shopId);
            setCartOpen(true);
            toast.success(`Loaded ${rebuilt.length} item(s) from ${ord.invoiceNumber} into Cart!`);
          }}
          onToggleSubscription={async (subscriptionId, status) => {
            const res = await fetch("/api/marketplace", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "toggle_subscription", subscriptionId, status }),
            });
            const data = await res.json();
            if (res.ok && Array.isArray(data.subscriptions)) {
              setSubscriptions(data.subscriptions);
              toast.success("Subscription schedule updated!");
            }
          }}
          onCreateClaim={async (payload) => {
            const res = await fetch("/api/marketplace", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "create_quality_claim", ...payload }),
            });
            if (res.ok) {
              toast.success("2-Hour Freshness Guarantee claim submitted to shop owner!");
            }
          }}
          onOpenInvoice={(ord) => {
            setBillsOpen(false);
            setActiveInvoice(ord);
          }}
          onPayOrder={(ord) => {
            setBillsOpen(false);
            setResumePaymentOrder(ord);
          }}
          onUnlockedOrder={(ord) => {
            setOrders((prev) => [ord, ...prev.filter((o) => o.id !== ord.id)]);
          }}
        />
      )}

      {walletModalOpen && (
        <WalletReferralModal
          open={walletModalOpen}
          onClose={() => setWalletModalOpen(false)}
        />
      )}

      {bulkModalOpen && (
        <BulkCateringModal
          open={bulkModalOpen}
          onClose={() => setBulkModalOpen(false)}
          shops={shops}
          defaultShopId={selectedShopId || shops[0]?.id}
        />
      )}

      {notifyProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="WhatsApp Stock Restock Alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/65 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-[#0F2942]">
                Notify on WhatsApp When Back in Stock
              </h3>
              <button
                type="button"
                aria-label="Close restock alert"
                onClick={() => setNotifyProduct(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              We&apos;ll ping you on WhatsApp as soon as fresh{" "}
              <strong>{notifyProduct.name}</strong> is unloaded at dawn.
            </p>
            <input
              value={notifyPhone}
              onChange={(e) => setNotifyPhone(e.target.value)}
              placeholder="Enter 10-digit WhatsApp number"
              className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 py-2.5 text-base sm:text-xs ring-1 ring-slate-200"
            />
            <button
              type="button"
              onClick={async () => {
                const res = await fetch("/api/marketplace", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "request_stock_alert",
                    shopId: notifyProduct.shopId,
                    productId: notifyProduct.id,
                    productName: notifyProduct.name,
                    customerPhone: notifyPhone,
                  }),
                });
                const data = await res.json();
                if (!res.ok) {
                  toast.error(data.error || "Enter a valid 10-digit WhatsApp number.");
                  return;
                }
                toast.success(`Alert saved! We will notify you when ${notifyProduct.name} arrives.`);
                setNotifyProduct(null);
              }}
              className="w-full rounded-xl bg-[#C2410C] py-2.5 text-xs font-extrabold text-white cursor-pointer"
            >
              Alert Me on WhatsApp
            </button>
          </div>
        </div>
      )}

      {activeInvoice && (
        <InvoiceModal
          order={activeInvoice}
          shop={shops.find((s) => s.id === activeInvoice?.shopId)}
          onClose={() => setActiveInvoice(null)}
          onPayOrSubmitUtr={(ord) => {
            setActiveInvoice(null);
            setResumePaymentOrder(ord);
          }}
        />
      )}

      {reviewModalOpen && (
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
      )}

      {installModalOpen && (
        <InstallAppModal
          open={installModalOpen}
          onClose={() => setInstallModalOpen(false)}
          initialTab={installModalTab}
          canNativeInstall={canNativeInstall}
          isInstalled={isInstalled}
          env={env}
          onTriggerNativeInstall={triggerNativeInstall}
        />
      )}

      {customerAccountModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Customer OTP Sign In"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F2942]/75 sm:p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl space-y-4 text-[#0F2942]">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-display text-xl font-extrabold">
                  {verifiedCustomer?.signedIn ? "Your Verified Account" : "Sign In / Verify Account"}
                </h2>
                <p className="text-sm text-slate-600">
                  Sync orders, bills &amp; saved addresses via Email or Mobile OTP.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Sign In"
                onClick={() => setCustomerAccountModalOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {verifiedCustomer?.signedIn ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200 space-y-1">
                  <p className="text-base font-extrabold text-emerald-950">
                    {verifiedCustomer.name || "Verified Customer"}
                  </p>
                  {verifiedCustomer.email && (
                    <p className="text-sm font-mono text-emerald-800">{verifiedCustomer.email}</p>
                  )}
                  {verifiedCustomer.phone && (
                    <p className="text-sm font-mono text-emerald-800">+91 {verifiedCustomer.phone}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/auth/otp", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "logout_customer" }),
                    });
                    setVerifiedCustomer(null);
                    setCustomerAccountModalOpen(false);
                    toast.info("Signed out.");
                  }}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-50 text-rose-700 font-extrabold ring-1 ring-rose-200 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              </div>
            ) : (
              <OtpAuthWidget
                purpose="customer_login"
                showNameField
                submitLabel="Verify & Sign In"
                onSuccess={(payload) => {
                  if (payload.customer) {
                    setVerifiedCustomer({
                      signedIn: true,
                      name: payload.customer.name,
                      email: payload.customer.email,
                      phone: payload.customer.phone,
                    });
                  }
                  setCustomerAccountModalOpen(false);
                  void loadData();
                }}
              />
            )}
          </div>
        </div>
      )}

      <FishGuideModal
        open={fishGuideOpen}
        lang={lang}
        initialQuery={search}
        onClose={() => setFishGuideOpen(false)}
      />
    </div>
  );
}
