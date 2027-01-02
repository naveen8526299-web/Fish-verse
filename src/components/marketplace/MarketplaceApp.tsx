"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { BackButton } from "@/components/BackButton";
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
  ChevronUp,
  Scissors,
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
const CustomerAuthPanel = dynamic(
  () => import("@/components/auth/CustomerAuthPanel").then((m) => m.CustomerAuthPanel),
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
  estimateNetYield,
  getShopCategoriesList,
  isApiMediaUrl,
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
import { MultiCategoryHeroSlider } from "./MultiCategoryHeroSlider";
import { CategoryHubSection } from "./CategoryHubSection";
import { HomepageShowcaseSections } from "./HomepageShowcaseSections";
import { readPersistedCart, writeShopItemsIntoPersistedCart } from "@/lib/cart-storage";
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
  "from-[#102B2E] via-[#173D3F] to-[#205651]",
  "from-[#205651] via-[#194542] to-[#102B2E]",
  "from-[#4E3D28] via-[#3F3120] to-[#102B2E]",
  "from-[#163638] via-[#205651] to-[#2B665F]",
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
  topBannerSlot,
}: {
  initialShopSlug?: string;
  initialData?: PublicMarketplaceSnapshot;
  initialCategories?: MarketplaceCategoryRow[];
  initialAds?: ShopAdRow[];
  topBannerSlot?: React.ReactNode;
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
    const hasSaved = Boolean(p?.areaLabel && typeof p?.lat === "number" && typeof p?.lng === "number");
    const areaLabel = hasSaved ? String(p!.areaLabel) : "Choose your location";
    const lat = hasSaved ? Number(p!.lat) : undefined;
    const lng = hasSaved ? Number(p!.lng) : undefined;
    return {
      label: areaLabel,
      area: hasSaved ? areaLabel : "",
      pincode: hasSaved ? p?.pincode || "" : "",
      address: hasSaved ? areaLabel : "",
      lat: lat ?? 0,
      lng: lng ?? 0,
      mapsUrl: hasSaved && lat !== undefined && lng !== undefined
        ? `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`
        : "",
      slot: "Express Delivery",
    };
  });
  const [hasUserLocation, setHasUserLocation] = useState<boolean>(() =>
    Boolean(
      initialData?.customerPrefs?.areaLabel &&
        typeof initialData?.customerPrefs?.lat === "number" &&
        typeof initialData?.customerPrefs?.lng === "number"
    )
  );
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
  const [cleaningNotes, setCleaningNotes] = useState<Record<string, string>>({});
  const [openCutProductId, setOpenCutProductId] = useState<string | null>(null);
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
      setHasUserLocation(true);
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

  const cartHydratedRef = useRef(false);
  useEffect(() => {
    if (cartHydratedRef.current || typeof window === "undefined") return;
    const qs = new URLSearchParams(window.location.search);
    if (qs.get("add")?.trim()) {
      cartHydratedRef.current = true;
      return;
    }
    const persisted = readPersistedCart();
    if (persisted.items.length > 0) {
      if (initialShopSlug) {
        // Multi-shop safe: load ONLY the active shop's items for single-shop checkout
        const shopMatch = persisted.items.filter((i) => {
          const meta = persisted.shopMetaById?.[i.product.shopId];
          return meta?.slug === initialShopSlug || i.product.shopId === initialShopSlug;
        });
        setCart(shopMatch);
        if (qs.get("checkout") === "1" && shopMatch.length > 0) {
          setCartOpen(true);
        }
      } else {
        // Keep first shop loaded on main page without erasing other shops stored in Cart
        const firstShopId = persisted.shopId;
        const firstGroup = firstShopId
          ? persisted.items.filter((i) => i.product.shopId === firstShopId)
          : persisted.items;
        setCart(firstGroup);
        if (qs.get("checkout") === "1" && firstGroup.length > 0) {
          setCartOpen(true);
        }
      }
    }
    cartHydratedRef.current = true;
  }, [initialShopSlug]);

  useEffect(() => {
    if (!cartHydratedRef.current) return;
    const activeShopObj =
      (initialShopSlug ? shops.find((s) => s.slug === initialShopSlug || s.id === initialShopSlug) : undefined) ||
      (cart.length > 0 ? shops.find((s) => s.id === cart[0].product.shopId) : undefined) ||
      (selectedShopId ? shops.find((s) => s.id === selectedShopId) : undefined);
    const targetShopId = activeShopObj?.id || (cart.length > 0 ? cart[0].product.shopId : null);
    if (!targetShopId) return;
    const matchingItems = cart.filter((i) => i.product.shopId === targetShopId);
    writeShopItemsIntoPersistedCart(targetShopId, matchingItems, {
      shopSlug: activeShopObj?.slug ?? null,
      shopName: activeShopObj?.name ?? null,
    });
  }, [cart, shops, initialShopSlug, selectedShopId]);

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
    const cut = qs.get("cut")?.trim() || "";
    const prodShop = shops.find((s) => s.id === prod.shopId);
    const nextCart = [{ product: prod, cutStyle: cut, weightGrams: wt }];
    setCart(nextCart);
    writeShopItemsIntoPersistedCart(prod.shopId, nextCart, {
      shopSlug: prodShop?.slug ?? null,
      shopName: prodShop?.name ?? null,
    });
    if (qs.get("checkout") === "1") setCartOpen(true);
    toast.success(`Added ${prod.name} to your cart!`);
  }, [products, shops]);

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

  const getCut = (p: MarketplaceProduct): string | null => {
    const val = selectedCuts[p.id];
    return val ? val : null;
  };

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
    const selectedCut = getCut(product);
    if (product.requireCutSelection && product.cutOptions.length > 0 && !selectedCut) {
      setOpenCutProductId(product.id);
      toast.info(
        lang === "ta"
          ? "தயவுசெய்து வெட்டும் வகையை தேர்வு செய்யவும்."
          : "Please select how to cut before adding to basket."
      );
      return;
    }
    const cutStyle = selectedCut || "";
    const cleaningNote = cleaningNotes[product.id];
    // Keep cart single-shop cleanly like Swiggy (confirm before replacing another shop's basket)
    if (cart.length > 0 && cart[0].product.shopId !== product.shopId) {
      const prevShopName = shops.find((s) => s.id === cart[0].product.shopId)?.name || "another shop";
      const nextShopName = shops.find((s) => s.id === product.shopId)?.name || "this shop";
      const confirmed =
        typeof window === "undefined"
          ? true
          : window.confirm(
              lang === "ta"
                ? `உங்கள் கூடையில் ${prevShopName} பொருட்கள் உள்ளன. அதை அழித்துவிட்டு ${nextShopName} பொருளைச் சேர்க்கவா?`
                : `Your basket has items from ${prevShopName}. Clear it and start a new order from ${nextShopName}?`
            );
      if (!confirmed) return;
      toast.info(`Switched basket to ${nextShopName}`);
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

  // Swiggy-style silent auto-location detect ONLY if browser permission is ALREADY granted
  const autoDetectAttemptedRef = useRef(false);
  useEffect(() => {
    if (hasUserLocation || autoDetectAttemptedRef.current) return;
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;
    autoDetectAttemptedRef.current = true;
    navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((perm) => {
        if (perm.state === "granted") {
          void handleRequestOpenLocation();
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasUserLocation]);

  // Separate genuine Shop ratings vs Product ratings (NEVER show fake default 4.8!)
  const realReviewStats = (() => {
    const shopMap = new Map<string, { sum: number; count: number }>();
    const prodMap = new Map<string, { sum: number; count: number }>();
    for (const rev of reviews) {
      if (rev.isSample || !rev.rating || rev.rating <= 0) continue;
      if (rev.shopId) {
        const cur = shopMap.get(rev.shopId) || { sum: 0, count: 0 };
        cur.sum += Number(rev.rating);
        cur.count += 1;
        shopMap.set(rev.shopId, cur);
      }
      if (rev.productId) {
        const cur = prodMap.get(rev.productId) || { sum: 0, count: 0 };
        cur.sum += Number(rev.rating);
        cur.count += 1;
        prodMap.set(rev.productId, cur);
      }
    }
    return { shopMap, prodMap };
  })();

  const getShopRatingInfo = (shopId: string) => {
    const st = realReviewStats.shopMap.get(shopId);
    if (!st || st.count === 0) return { avg: null as number | null, count: 0 };
    return { avg: Math.round((st.sum / st.count) * 10) / 10, count: st.count };
  };

  const getProductRatingInfo = (productId: string) => {
    const st = realReviewStats.prodMap.get(productId);
    if (!st || st.count === 0) return { avg: null as number | null, count: 0 };
    return { avg: Math.round((st.sum / st.count) * 10) / 10, count: st.count };
  };

  // Filter shops
  const filteredShops = shops
    .map((shop) => {
      const eta = hasUserLocation
        ? calculateEtaAndFee(shop, location.lat, location.lng)
        : {
            distanceKm: 0,
            etaMins: 0,
            deliveryFee: shop.deliveryBaseFee,
            outOfZone: false,
            freeDeliveryApplied: false,
            coordsAvailable: false,
            pickupOnly: shop.deliveryEnabled === false,
          };
      return {
        shop,
        avail: computeShopAvailability(shop, new Date(nowMs)),
        ...eta,
        shopOffer: offers.find((o) => o.shopId === shop.id && o.active),
      };
    })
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
      if (shopFilter === "Rating 4.5+") {
        const sr = getShopRatingInfo(shop.id);
        if (!sr.avg || sr.avg < 4.5) return false;
      }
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
      return (getShopRatingInfo(b.shop.id).avg || 0) - (getShopRatingInfo(a.shop.id).avg || 0);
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

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F8F7F2] text-[#102B2E] pb-20 md:pb-0 flex flex-col">
      {/* A. STICKY SWIGGY-STYLE TOP HEADER */}
      <header className="sticky top-0 z-40 border-b border-[#DCE3DD] bg-[#F8F7F2]/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 py-2.5 flex flex-wrap items-center gap-2 sm:gap-3 justify-between">
          {/* Left: Brand + Location Selector */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {initialShopSlug && <BackButton fallbackHref="/" label="Back" compact />}
            <Link href="/" className="group flex items-center gap-2.5 shrink-0 min-h-[44px]">
              <div className="relative h-11 w-11 sm:h-12 sm:w-12 overflow-hidden rounded-2xl bg-[#102B2E] ring-1 ring-[#E7EFE9]/35 shadow-[0_6px_18px_rgba(3,22,40,0.25)]">
                <Image
                  src="/icons/customer-logo.webp"
                  alt="Fisso"
                  width={48}
                  height={48}
                  priority
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="hidden sm:flex flex-col leading-none">
                <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#102B2E]">
                  Fisso
                </span>
                <span className="mt-0.5 text-xs font-bold tracking-wider text-[#205651] uppercase">
                  Fresh Local Marketplace
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              aria-label={location.label}
              className="flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#F8F7F2] px-3 py-2 text-left ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9]/70 max-w-[165px] sm:max-w-xs cursor-pointer"
            >
              <MapPin className="h-4 w-4 text-[#205651] shrink-0" />
              <span className="truncate text-xs font-bold text-[#102B2E]">
                <span className="sm:hidden">{location.label === "Choose your location" ? "Set area" : location.label}</span>
                <span className="hidden sm:inline">{location.label}</span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#2E4649] shrink-0" />
            </button>
          </div>

          {/* Center: Wide Rounded Search Bar */}
          <div className="order-3 w-full lg:order-2 lg:flex-1 lg:max-w-xs xl:max-w-sm lg:min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#2E4649]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full min-h-[44px] rounded-full bg-white pl-10 pr-4 py-2 text-xs sm:text-sm text-[#102B2E] ring-1 ring-[#DCE3DD] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#205651]"
              />
            </div>
          </div>

          {/* Right: Language Switch, Get App, Rewards, Offers % & My Bills */}
          <div className="order-2 lg:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0 whitespace-nowrap">
            {!isInstalled && (
              <button
                type="button"
                onClick={() => openInstallFor(env.os === "ios" ? "ios" : "android")}
                aria-label="Get App — Download for Android and iOS"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-full bg-[#E7EFE9] px-2.5 sm:px-3 py-2 text-xs font-bold text-[#205651] ring-1 ring-[#DCE3DD] hover:bg-[#d8e5dc] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline 2xl:hidden">App</span>
                <span className="hidden 2xl:inline">Get App</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={lang === "en" ? "தமிழ் — Switch to Tamil" : "EN — Switch to English"}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#E7EFE9]/70 px-2.5 xl:px-3 py-2 text-xs font-bold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#DCE6DF] cursor-pointer"
            >
              <Languages className="h-3.5 w-3.5 text-[#205651]" />
              <span>{lang === "en" ? "தமிழ்" : "EN"}</span>
            </button>
            <Link
              href="/rewards"
              aria-label={lang === "en" ? "Rewards — FissoFish Wallet" : "ரிவார்ட்ஸ் — FissoFish வாலட்"}
              title="FissoFish Rewards Wallet"
              className="hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-full bg-[#E7EFE9] px-2.5 2xl:px-3 py-2 text-xs font-bold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#d8e5dc]"
            >
              <Gift className="h-3.5 w-3.5 text-[#205651]" />
              <span className="hidden 2xl:inline">{t.rewards}</span>
            </Link>
            <button
              type="button"
              onClick={() => setBulkModalOpen(true)}
              aria-label={t.bulkOrders}
              title={t.bulkOrders}
              className="hidden 2xl:inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#E7EFE9]/70 px-3 py-2 text-xs font-bold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#DCE6DF] cursor-pointer"
            >
              <ChefHat className="h-3.5 w-3.5 text-[#205651]" />
              <span>{t.bulkOrders}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedShopId(null);
                setShopFilter("Active Offers");
                document.getElementById("promo-carousel")?.scrollIntoView({ behavior: "smooth" });
              }}
              aria-label={t.offers}
              title={t.offers}
              className="hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full bg-[#F2EAE0] px-2.5 2xl:px-3 py-2 text-xs font-bold text-[#4E3D28] ring-1 ring-[#DFD3C3] hover:bg-[#E9DECF] cursor-pointer"
            >
              <Tag className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">{t.offers}</span>
            </button>
            <button
              type="button"
              onClick={() => setCustomerAccountModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#E7EFE9]/70 px-3 py-2 text-xs font-bold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#DCE6DF] cursor-pointer"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#205651]" />
              <span className="truncate max-w-[92px]">
                {verifiedCustomer?.signedIn
                  ? verifiedCustomer.name || "Account"
                  : "Sign In"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setBillsOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#102B2E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#183C3E] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-[#E7EFE9]" />
              <span>{t.myBills}</span>
              {orders.length > 0 && (
                <span className="rounded-full bg-[#F2EAE0] px-1.5 text-xs text-[#102B2E]">
                  {orders.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {topBannerSlot}

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 space-y-8">
        {/* LOCATION PERMISSION BANNER (ASK ONCE, NON-BLOCKING) + INLINE AREA PICKER / BLOCKED HELP */}
        {(!locationPrompted || showAreaSearchBox || locationBlockedState) && (
          <section
            aria-label="Customer Delivery Location Prompt"
            className="rounded-3xl bg-white p-4 sm:p-5 ring-1 ring-[#DCE3DD] shadow-xs space-y-3"
          >
            {!locationPrompted && !locationBlockedState && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F2EAE0] text-[#205651] ring-1 ring-[#DFD3C3]">
                    <LocateFixed className="h-5 w-5" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-display text-sm font-extrabold text-[#102B2E]">
                      Find the nearest fresh fish shops in your area
                    </p>
                    <p className="text-xs text-[#2E4649]">
                      Allow location access once so we can sort shops by distance and show accurate delivery times.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={detectingOpenLoc}
                    onClick={handleRequestOpenLocation}
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#205651] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#18423E] cursor-pointer"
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
                    className="min-h-[44px] inline-flex items-center rounded-xl bg-[#E7EFE9]/70 px-3.5 py-2 text-xs font-bold text-[#102B2E] hover:bg-[#DCE6DF] cursor-pointer"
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
                    <AlertTriangle className="h-4 w-4 text-[#205651] shrink-0" />
                    {locationBlockedState === "denied"
                      ? "Location access is blocked in your browser"
                      : "Location detection is unavailable right now"}
                  </p>
                  <button
                    type="button"
                    aria-label="Dismiss location notice"
                    onClick={() => setLocationBlockedState(null)}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-amber-900 hover:bg-amber-200/60 cursor-pointer shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-xs">
                  You can still browse all shops below by choosing your area — or turn Location back on:
                </p>
                <ul className="list-disc list-inside text-xs space-y-0.5 text-amber-900">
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
                  <label className="text-xs font-extrabold text-[#102B2E]">
                    Choose your area
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAreaSearchBox(false)}
                    className="text-xs font-semibold text-[#2E4649] hover:text-[#102B2E] cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#2E4649]" />
                    <input
                      value={inlineAreaQuery}
                      onChange={(e) => setInlineAreaQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleInlineAreaSearch()}
                      placeholder="Search area or pincode (e.g. Gandhipuram, RS Puram, 641012)..."
                      className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] pl-10 pr-3 py-2 text-xs text-[#102B2E] ring-1 ring-[#DCE3DD] focus:outline-none focus:ring-2 focus:ring-[#205651]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleInlineAreaSearch}
                    disabled={inlineSearching}
                    className="min-h-[44px] rounded-xl bg-[#102B2E] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    {inlineSearching ? "..." : "Find"}
                  </button>
                </div>
                {inlineAreaResults.length > 0 && (
                  <div className="rounded-xl bg-[#F8F7F2] p-2 ring-1 ring-[#DCE3DD] space-y-1">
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
                        className="w-full text-left rounded-lg px-3 py-2 text-xs text-[#102B2E] hover:bg-white cursor-pointer"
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
                      className="min-h-[44px] rounded-full bg-[#E7EFE9]/70 px-3 py-1.5 text-xs font-bold text-[#102B2E] hover:bg-[#F2EAE0] hover:text-[#205651] cursor-pointer"
                    >
                      {areaItem.label} ({areaItem.pincode})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* B. TOP PROMOTIONAL OFFER CAROUSEL TILES */}
        {activeShop?.rushModeUntil &&
          new Date(activeShop.rushModeUntil).getTime() > nowMs && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-900">
              <span className="font-bold">
                {activeShop.name} is temporarily paused in Rush Mode to clear cutting orders — try Pre-Ordering Tomorrow&apos;s Morning Catch in Cart or browse another shop!
              </span>
            </div>
          )}

        {!selectedShopId && (
          <div className="space-y-6">
            <MultiCategoryHeroSlider lang={lang} ads={initialAds} />
            <CategoryHubSection
              lang={lang}
              shops={shops}
              products={products}
              initialCategories={initialCategories}
              initialAds={initialAds}
              onSelectCategory={(cat) => setStoreCategory(cat)}
            />
          </div>
        )}

        {!selectedShopId && (
          <section id="promo-carousel" aria-label="Promotional Offers" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#102B2E]">
                Fresh Morning Catch &amp; Early-Bird Offers
              </h2>
              <span className="text-xs font-semibold text-[#205651]">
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
                        <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 font-mono text-xs font-bold tracking-wider">
                          CODE: {off.couponCode}
                        </span>
                        <h2 className="mt-2.5 font-display text-lg font-extrabold leading-snug">
                          {off.title}
                        </h2>
                        <p className="mt-1 text-xs text-white/85">{off.subtitle}</p>
                      </div>
                      <div className="mt-4 flex items-center justify-between text-xs font-bold text-white/95 pt-2 border-t border-white/15">
                        <span>{shop?.name ?? "Eligible Shops"}</span>
                        <span>Tap to Apply →</span>
                      </div>
                    </button>
                  );
                })}
            </div>
          </section>
        )}

        {/* C. SUB-CATEGORY FILTER TILES (Shown inside Shop Storefront or active Search) */}
        {(selectedShopId || search.trim().length > 0) && (
        <section id="categories" aria-label="Catch Categories" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#102B2E]">
              {t.categoriesHeading}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFishGuideOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#E7EFE9] px-3.5 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#d8e5dc] cursor-pointer"
              >
                <BookOpen className="h-4 w-4 text-[#205651]" />
                {lang === "ta" ? "மீன் விவரம்" : "Fish Guide"}
              </button>
              {activeCategory !== "All" && (
                <button
                  type="button"
                  onClick={() => setActiveCategory("All")}
                  className="min-h-[44px] px-2 text-xs font-bold text-[#205651] hover:underline cursor-pointer"
                >
                  {t.clearFilter} ({activeCategory})
                </button>
              )}
            </div>
          </div>

          <nav className="flex gap-2 overflow-x-auto pb-1 no-scrollbar" aria-label="Main Store Categories">
            {(
              [
                "all",
                ...Array.from(
                  new Set([
                    "fish",
                    ...(initialCategories || [])
                      .filter((c) => c.enabled_global)
                      .map((c) => String(c.item_category)),
                    ...shops
                      .filter((s) => s.status === "active" && !s.isDemo)
                      .flatMap((s) => getShopCategoriesList(s)),
                  ])
                ).filter((k) => k in ITEM_CATEGORY_META),
              ] as Array<"all" | ItemCategory>
            ).map((cat) => {
              const selected = storeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setStoreCategory(cat)}
                  className={`shrink-0 inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl px-4 text-sm font-extrabold cursor-pointer transition ${
                    selected
                      ? "bg-[#102B2E] text-white shadow-sm"
                      : "bg-white text-[#102B2E] ring-1 ring-[#CBD5CD] hover:bg-[#F8F7F2]"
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
          </nav>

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
                        ? "ring-[#205651] scale-105 shadow-md"
                        : "ring-[#DCE3DD] group-hover:ring-[#205651]/60"
                    }`}
                  >
                    <Image
                      src={cat.image}
                      alt={cat.alt}
                      width={96}
                      height={96}
                      loading="lazy"
                      unoptimized={isApiMediaUrl(cat.image)}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="text-center leading-tight">
                    <p
                      className={`text-xs font-bold ${
                        selected ? "text-[#205651]" : "text-[#102B2E]"
                      }`}
                    >
                      {displayLabel}
                    </p>
                    <p className="text-xs text-[#2E4649]">{displaySub}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
        )}

        {/* 1-TAP "ORDER AGAIN" & QUICK TRUST / CATERING STRIP */}
        {!selectedShopId && orders.length > 0 && (
          <section aria-label="Order Again and Bulk Catering" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#102B2E] flex items-center gap-1.5">
                <RotateCcw className="h-4 w-4 text-[#205651]" />
                {t.orderAgainHeading}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWalletModalOpen(true)}
                  className="sm:hidden inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#E7EFE9] px-3 py-1.5 text-xs font-bold text-[#102B2E] ring-1 ring-[#DCE3DD] cursor-pointer"
                >
                  <Gift className="h-3 w-3" /> FISH-9840
                </button>
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#F8F7F2] cursor-pointer"
                >
                  <ChefHat className="h-3.5 w-3.5 text-[#205651]" />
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
                    className="min-w-[235px] shrink-0 rounded-2xl bg-white p-3.5 ring-1 ring-[#DCE3DD] shadow-xs flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase text-[#205651] truncate">
                        {ord.shopName}
                      </p>
                      <p className="text-xs font-extrabold text-[#102B2E] truncate">
                        {matchingProduct.name}
                      </p>
                      <p className="text-xs text-[#2E4649]">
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
                      className="shrink-0 min-h-[44px] rounded-xl bg-[#205651] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#18423E] cursor-pointer"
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
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#102B2E]">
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
                        ? "bg-[#102B2E] text-white"
                        : "bg-white text-slate-700 ring-1 ring-[#DCE3DD] hover:bg-[#F8F7F2]"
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
                    className="rounded-3xl bg-white ring-1 ring-[#DCE3DD] overflow-hidden animate-pulse"
                  >
                    <div className="h-44 bg-slate-200" />
                    <div className="p-4 space-y-2.5">
                      <div className="h-4 w-3/4 rounded bg-slate-200" />
                      <div className="h-3 w-1/2 rounded bg-[#E7EFE9]/70" />
                      <div className="h-3 w-5/6 rounded bg-[#E7EFE9]/70" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredShops.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#DCE3DD] space-y-3">
                <p className="font-display text-base font-extrabold text-[#102B2E]">
                  {t.noShopsYet.replace("{area}", location.label)}
                </p>
                <p className="text-xs text-[#2E4649]">
                  Try switching your delivery neighborhood or clearing active category filters.
                </p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setLocationModalOpen(true)}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-[#102B2E] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                  >
                    {lang === "ta" ? "இருப்பிடத்தைத் தேர்ந்தெடு" : "Choose Your Location"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShopFilter("All Shops");
                      setActiveCategory("All");
                      setSearch("");
                    }}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-[#205651] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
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
                        isShopClosed ? "ring-rose-200/80" : "ring-[#DCE3DD]"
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
                            unoptimized={isApiMediaUrl(shop.coverImage)}
                            className={`object-cover transition-transform duration-500 group-hover:scale-105 ${
                              isShopClosed ? "grayscale opacity-65" : ""
                            }`}
                          />
                          <div className={`absolute inset-0 ${isShopClosed ? "bg-[#102B2E]/55" : "bg-gradient-to-t from-[#0F2942]/90 via-transparent to-transparent"}`} />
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
                              <span className="rounded-full bg-[#102B2E]/90 px-3 py-0.5 text-xs font-bold text-white shadow">
                                {isShopExpired
                                  ? lang === "ta"
                                    ? "ஆர்டர்கள் நிறுத்தப்பட்டுள்ளன"
                                    : "Orders paused for renewal"
                                  : avail.reopensInLabel || avail.nextOpenLabel}
                              </span>
                              {!isShopExpired && avail.reason && (
                                <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold text-rose-800">
                                  {avail.reason}
                                </span>
                              )}
                            </div>
                          )}
                          {shopOffer && !isShopClosed && (
                            <span className="absolute bottom-3 left-3 rounded-lg bg-[#F2EAE0] px-2.5 py-1 text-xs font-extrabold text-[#4E3D28] shadow">
                              {shopOffer.title}
                            </span>
                          )}
                          <div className="absolute top-3 left-3 flex flex-wrap gap-1">
                            {shop.isSample && (
                              <span className="rounded-full bg-slate-900/85 px-2.5 py-0.5 text-xs font-bold text-slate-100">
                                {t.sampleBadge}
                              </span>
                            )}
                            {shop.isVerified && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#205651] px-2.5 py-0.5 text-xs font-bold text-white">
                                <CheckCircle2 className="h-3 w-3" /> {t.verifiedBadge}
                              </span>
                            )}
                            {shop.halalCertified && (
                              <span className="rounded-full bg-emerald-950/90 px-2.5 py-0.5 text-xs font-extrabold text-[#E7EFE9]">
                                HALAL ✓
                              </span>
                            )}
                            <span className="rounded-full bg-[#F8F7F2]/95 px-2.5 py-0.5 text-xs font-extrabold text-[#102B2E]">
                              {getShopCategoriesList(shop)
                                .map((c) => ITEM_CATEGORY_META[c].emoji)
                                .join(" ")}
                            </span>
                          </div>
                          {!isShopClosed && (
                            <span
                              className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#F8F7F2]/95 px-2.5 py-0.5 text-xs font-bold shadow ${
                                !canDeliver
                                  ? "text-[#102B2E]"
                                  : outOfZone
                                  ? "text-rose-700"
                                  : "text-[#205651]"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  !canDeliver
                                    ? "bg-[#205651]"
                                    : outOfZone
                                    ? "bg-rose-700"
                                    : "bg-[#205651]"
                                }`}
                              />
                              {!canDeliver ? t.pickupOnly : outOfZone ? "Outside Zone" : t.openNow}
                            </span>
                          )}
                        </div>

                        <div className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-base font-extrabold text-[#102B2E] group-hover:text-[#205651] transition-colors">
                              {shop.name}
                            </h3>
                            {(() => {
                              const sr = getShopRatingInfo(shop.id);
                              if (!sr.avg) {
                                return (
                                  <span className="inline-flex items-center rounded-lg bg-[#E7EFE9] px-2 py-0.5 text-xs font-bold text-[#205651] shrink-0">
                                    New
                                  </span>
                                );
                              }
                              return (
                                <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#205651] px-1.5 py-0.5 text-xs font-bold text-white shrink-0">
                                  <Star className="h-3 w-3 fill-white" /> {sr.avg}
                                </span>
                              );
                            })()}
                          </div>
                          <p className="text-xs font-semibold text-[#102B2E]/80 flex items-center gap-1.5">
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
                              <span className="text-[#205651] font-bold">
                                {coordsAvailable
                                  ? `${t.pickupOnly} • ${distanceKm} km`
                                  : `${t.pickupOnly} • ${shop.area || shop.city || shop.address}`}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-[#2E4649] truncate">{shop.specialty}</p>
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-2 border-t border-[#E7EFE9] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedShopId(shop.id)}
                          className="min-h-[44px] px-2 text-xs font-bold text-[#205651] hover:underline cursor-pointer"
                        >
                          Browse Menu →
                        </button>
                        <button
                          type="button"
                          onClick={() => setDirectionsShop(shop)}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#E7EFE9]/70 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-[#DCE6DF] cursor-pointer"
                        >
                          <Navigation className="h-3 w-3 text-[#205651]" /> Directions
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
                  <div key={n} className="h-64 rounded-3xl bg-white ring-1 ring-[#DCE3DD] animate-pulse" />
                ))}
              </div>
            )}

            {!loading && shopsHasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={loadingMoreShops}
                  onClick={loadMoreShops}
                  className="min-h-[44px] rounded-2xl bg-white px-5 py-2.5 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#F8F7F2] cursor-pointer"
                >
                  {loadingMoreShops
                    ? "Loading next 20 shops..."
                    : `Load More Shops (Showing ${shops.length} of ${shopsTotal})`}
                </button>
              </div>
            )}
          </section>
        )}

        {/* E. CURATED HOMEPAGE SHOWCASE on / (NOT full catalog dump) — FULL MENU on /shop/[slug] or Search */}
        {!selectedShopId && !search.trim() ? (
          <HomepageShowcaseSections
            lang={lang}
            shops={shops}
            products={products}
            ads={initialAds}
            offers={offers}
          />
        ) : (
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
                  <div className="rounded-3xl bg-white p-5 sm:p-6 ring-1 ring-[#DCE3DD] shadow-sm space-y-4">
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
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[#E7EFE9]/70 px-3 text-xs font-bold text-[#102B2E] cursor-pointer whitespace-nowrap"
                    >
                      <Navigation className="h-3.5 w-3.5 text-[#205651]" /> Maps
                    </button>
                  }
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#E7EFE9] px-3.5 py-2 text-xs font-bold text-[#205651] ring-1 ring-[#15803D]/25 cursor-pointer"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" /> Write a Review
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#E7EFE9] pt-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-2xl font-extrabold text-[#102B2E]">
                      {activeShop.name}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                        activeAvail.isOpen
                          ? "bg-[#E7EFE9] text-[#14532D] ring-1 ring-[#15803D]/30"
                          : "bg-rose-100 text-rose-900 ring-1 ring-rose-300"
                      }`}
                    >
                      {activeAvail.isOpen
                        ? lang === "ta"
                          ? "திறந்துள்ளது"
                          : "OPEN NOW"
                        : lang === "ta"
                        ? "மூடப்பட்டுள்ளது"
                        : "CLOSED"}
                    </span>
                  </div>
                  <p className="text-xs text-[#2E4649] mt-0.5">
                    {activeShop.deliveryEnabled === false
                      ? lang === "ta"
                        ? "நேரடி சேகரிப்பு (Pickup) மட்டும்"
                        : "Self Pickup Only"
                      : lang === "ta"
                      ? "டெலிவரி & நேரடி சேகரிப்பு கிடைக்கும்"
                      : "Home Delivery & Self Pickup available"}
                    {activeShop.fssaiNumber ? ` • FSSAI: ${activeShop.fssaiNumber}` : ""}
                  </p>
                  <p className="text-xs font-medium text-[#2E4649] mt-1">
                    {activeShop.address} • {activeShop.hours}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="text-xs font-bold text-[#102B2E]">
                      {lang === "ta" ? "கடை ஆர்டர் உதவி:" : "Shop Order Support:"}{" "}
                      {formatIndianPhone(activeShop.customerCarePhone || activeShop.phone)}
                      {activeShop.customerCareHours ? ` (${activeShop.customerCareHours})` : ""}
                    </span>
                    <a
                      href={buildTelHref(activeShop.customerCarePhone || activeShop.phone)}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#102B2E] px-3 text-xs font-bold text-white"
                    >
                      <Phone className="h-3 w-3" /> Call
                    </a>
                    <a
                      href={buildWhatsAppHref(
                        activeShop.customerCareWhatsapp || activeShop.customerCarePhone || activeShop.whatsapp || activeShop.phone,
                        `Hi ${activeShop.name}, I have a question about fresh fish orders on FissoFish.`
                      )}
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#047857] px-3 text-xs font-bold text-white"
                    >
                      WhatsApp
                    </a>
                  </div>
                </div>
                {(() => {
                  const sr = getShopRatingInfo(activeShop.id);
                  return (
                    <div className="rounded-2xl bg-[#F8F7F2] px-4 py-3 ring-1 ring-[#DCE3DD] self-start sm:self-center text-left sm:text-right shrink-0">
                      {sr.avg ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#205651] px-2 py-0.5 text-xs font-bold text-white">
                          <Star className="h-3.5 w-3.5 fill-white" /> {sr.avg}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-lg bg-[#E7EFE9] px-2 py-0.5 text-xs font-bold text-[#205651]">
                          {lang === "ta" ? "புதிய கடை" : "No reviews yet"}
                        </span>
                      )}
                      <p className="text-xs text-[#2E4649] mt-1">
                        {sr.count > 0
                          ? `${sr.count} ${sr.count === 1 ? "verified shop rating" : "verified shop ratings"}`
                          : lang === "ta"
                          ? "முதல் மதிப்பீட்டைப் பகிரவும்"
                          : "Be the first to review"}
                        {activeShop.isSample ? ` • ${t.sampleBadge}` : ""}
                        {activeShop.deliveryEnabled === false ? ` • ${t.pickupOnly}` : ""}
                      </p>
                    </div>
                  );
                })()}
              </div>
            </div>
                </>
              );
            })()
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#102B2E]">
                  {t.menuHeading}
                </h2>
                <p className="text-xs text-[#2E4649]">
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
                    ? "bg-[#205651] text-white shadow-sm"
                    : "bg-white text-slate-700 ring-1 ring-[#DCE3DD] hover:bg-[#F8F7F2]"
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
                  className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] animate-pulse flex justify-between gap-4"
                >
                  <div className="flex-1 space-y-2.5">
                    <div className="h-4 w-24 rounded bg-slate-200" />
                    <div className="h-5 w-48 rounded bg-slate-200" />
                    <div className="h-3 w-full rounded bg-[#E7EFE9]/70" />
                    <div className="h-8 w-36 rounded bg-[#E7EFE9]/70" />
                  </div>
                  <div className="h-32 w-32 rounded-2xl bg-slate-200 shrink-0" />
                </div>
              ))}
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#DCE3DD] space-y-3">
              <p className="font-display text-base font-extrabold text-[#102B2E]">
                {t.noProductsYet.replace("{area}", location.label)}
              </p>
              <button
                type="button"
                onClick={() => {
                  setWaterTab("ALL");
                  setActiveCategory("All");
                  setSearch("");
                }}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#205651] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
              >
                {t.resetFilters}
              </button>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {visibleProducts.map((product) => {
                const selectedCut = getCut(product);
                const cutStyle = selectedCut || "";
                const inCart = getCartEntry(product.id, cutStyle);
                const shop = shops.find((s) => s.id === product.shopId);
                const prodShopAvail = shop ? computeShopAvailability(shop, new Date(nowMs)) : null;
                const isProdShopClosed = Boolean(prodShopAvail && !prodShopAvail.isOpen);
                const canPreorderProductClosed =
                  !shop ||
                  (shop.allowTomorrowPreorder !== false && shop.allowPreorderWhenClosed !== false);
                const showWeightPicker =
                  weightPickerProductId === product.id &&
                  (!isProdShopClosed || canPreorderProductClosed);
                const showCutOptions = openCutProductId === product.id;
                const isFishItem = !product.itemCategory || product.itemCategory === "fish";
                const categoryBadgeText = isFishItem
                  ? product.waterType
                  : lang === "ta"
                    ? ITEM_CATEGORY_META[product.itemCategory!].labelTa
                    : ITEM_CATEGORY_META[product.itemCategory!].labelEn;
                const cleaningPrefChoices = isFishItem
                  ? ["Include Head & Tail", "Skinless"]
                  : product.itemCategory === "eggs_marinades"
                  ? ["Standard Pack", "Less Spice (Marinade)"]
                  : product.itemCategory === "mutton" || product.itemCategory === "pork"
                  ? ["Less Fat", "Medium Pieces", "Extra Bones for Soup"]
                  : ["Skinless", "With Skin", "Less Fat"];

                return (
                  <div
                    key={product.id}
                    className="rounded-3xl bg-white p-4 sm:p-5 ring-1 ring-[#DCE3DD] shadow-xs hover:shadow-md transition-shadow flex flex-col gap-3"
                  >
                    <div className="flex justify-between gap-4">
                    {/* Left Info Column */}
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-extrabold uppercase tracking-wider ${
                            isFishItem && product.waterType === "DAM FISH"
                              ? "bg-[#E7EFE9] text-[#205651] ring-1 ring-[#DCE3DD]"
                              : "bg-[#102B2E] text-white"
                          }`}
                        >
                          {categoryBadgeText}
                        </span>
                        {product.isSample && (
                          <span className="rounded-md bg-[#E7EFE9]/70 px-2 py-0.5 text-xs font-bold text-[#2E4649] ring-1 ring-[#DCE3DD]">
                            {t.sampleBadge}
                          </span>
                        )}
                        {product.caughtToday && product.caughtTimeNote && product.inStock && (
                          <span className="rounded-md bg-[#E7EFE9] px-2 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#205651] ring-1 ring-[#DCE3DD]">
                            CAUGHT TODAY
                          </span>
                        )}
                        {product.inStock && product.stockGrams > 0 && product.stockGrams <= 4000 && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-extrabold text-amber-800 ring-1 ring-amber-200">
                            <Flame className="h-2.5 w-2.5 text-[#205651]" />
                            Only {(product.stockGrams / 1000).toFixed(1)}kg left today!
                          </span>
                        )}
                        {!product.inStock && (
                          <span className="rounded-md bg-rose-50 px-2 py-0.5 text-xs font-extrabold uppercase text-rose-600">
                            {t.soldOut}
                          </span>
                        )}
                      </div>

                    {/* Seller-supplied batch freshness note ONLY (never hardcoded generic claims) */}
                    {(product.caughtTimeNote || product.catchOrigin) && (
                      <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#205651] bg-[#E7EFE9]/75 px-2 py-0.5 rounded-md">
                        <ShieldCheck className="h-3 w-3 shrink-0" />
                        {[product.caughtTimeNote, product.catchOrigin].filter(Boolean).join(" • ")}
                      </p>
                    )}

                    <div>
                      <h3 className="font-display text-base sm:text-lg font-extrabold text-[#102B2E]">
                        <Link
                          href={`/product/${encodeURIComponent(product.id)}`}
                          className="hover:underline"
                        >
                          {product.name}
                        </Link>
                      </h3>
                      <p className="text-xs font-medium text-[#2E4649]">
                        {product.tamilName} {!selectedShopId && shop ? `• ${shop.name}` : ""}
                      </p>
                    </div>

                    {(() => {
                      const front = getProductDisplayPrice(product);
                      const enabledPacks = getProductEnabledPacks(product);
                      const pr = getProductRatingInfo(product.id);
                      return (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {pr.avg ? (
                              <>
                                <span className="inline-flex items-center gap-0.5 font-bold text-[#205651]">
                                  <Star className="h-3.5 w-3.5 fill-[#205651]" /> {pr.avg}
                                </span>
                                <span className="text-[#2E4649]">({pr.count})</span>
                              </>
                            ) : (
                              <span className="rounded bg-[#F8F7F2] px-1.5 py-0.5 text-xs font-semibold text-[#2E4649] ring-1 ring-[#DCE3DD]">
                                {lang === "ta" ? "புதியது" : "No reviews yet"}
                              </span>
                            )}
                            <span className="font-mono text-sm font-extrabold text-[#102B2E] ml-1">
                              ₹{front.price} / {lang === "ta" ? front.unitTa : front.unitEn}
                            </span>
                          </div>
                          {enabledPacks.length > 1 && (
                            <div className="flex flex-wrap gap-1.5">
                              {enabledPacks.map((pk) => (
                                <span
                                  key={pk.grams}
                                  className="rounded-lg bg-[#E7EFE9]/70 px-2 py-0.5 font-mono text-xs font-bold text-[#102B2E]"
                                >
                                  {pk.label}: ₹{pk.price}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="text-xs text-[#2E4649]">
                            {lang === "ta"
                              ? "சுத்தம் செய்த பின் நிகர எடை கட்டிங் அடிப்படையில் மாறுபடும் (~65–75%)."
                              : "Cleaned net weight varies ~65–75% by cut; bill is based on selected gross pack."}
                          </p>
                        </div>
                      );
                    })()}
                    {(product.morningPricePerKg || product.eveningPricePerKg || product.tomorrowPricePerKg) && (
                      <p className="text-xs font-bold text-sky-800 bg-sky-50 px-2 py-0.5 rounded-md inline-block">
                        {product.morningPricePerKg != null ? `Morning ₹${product.morningPricePerKg}` : ""}
                        {product.morningPricePerKg != null && product.eveningPricePerKg != null ? " · " : ""}
                        {product.eveningPricePerKg != null ? `Evening ₹${product.eveningPricePerKg}` : ""}
                        {product.tomorrowPricePerKg != null ? ` · Tomorrow ₹${product.tomorrowPricePerKg}` : ""}
                      </p>
                    )}

                    <p className="text-xs text-[#2E4649] line-clamp-2">{product.description}</p>
                  </div>

                  {/* Right Photo Tile + Overlapping ADD + / Stepper */}
                  <div className="relative w-32 sm:w-36 shrink-0 flex flex-col items-center">
                    <div className="relative h-32 w-32 sm:h-36 sm:w-36 overflow-hidden rounded-2xl ring-1 ring-[#DCE3DD]">
                      <Image
                        src={product.imageUrl}
                        alt={product.name}
                        width={144}
                        height={144}
                        loading="lazy"
                        unoptimized={isApiMediaUrl(product.imageUrl)}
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
                          className="min-h-[44px] rounded-xl bg-slate-200 px-3.5 py-2 text-xs font-extrabold text-[#2E4649] shadow ring-1 ring-[#CBD5CD] cursor-not-allowed"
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
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-extrabold text-amber-900 shadow ring-1 ring-amber-300 hover:bg-amber-200 cursor-pointer"
                        >
                          <BellRing className="h-3 w-3" /> {t.notifyMe}
                        </button>
                      ) : inCart ? (
                        <div className="inline-flex items-center rounded-xl bg-white shadow-lg ring-1 ring-[#205651]/40">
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
                            className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[#205651] font-bold cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-1 font-mono text-xs font-extrabold text-[#205651]">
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
                            className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[#205651] font-bold cursor-pointer"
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
                          className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-extrabold shadow-lg ring-1 transition-colors cursor-pointer ${
                            isProdShopClosed
                              ? "bg-[#F2EAE0] text-[#4E3D28] ring-[#DFD3C3] hover:bg-[#102B2E] hover:text-white"
                              : "bg-white text-[#205651] ring-[#DCE3DD] hover:bg-[#205651] hover:text-white"
                          }`}
                        >
                          {isProdShopClosed
                            ? lang === "ta"
                              ? "முன்பதிவு"
                              : "Pre-Order"
                            : t.addBtn}
                        </button>
                      )}
                    </div>

                    {inCart && (
                      <p className="mt-1 font-mono text-xs font-bold text-[#102B2E]">
                        Est. ₹{computePackLineTotal(product, inCart.weightGrams)}
                      </p>
                    )}
                  </div>
                    </div>

                    {/* Full-Width Compact "How to cut" Toggle & Expandable Options */}
                    <div className="space-y-2">
                      <button
                        type="button"
                        aria-expanded={showCutOptions}
                        aria-controls={`cut-options-${product.id}`}
                        onClick={() =>
                          setOpenCutProductId(showCutOptions ? null : product.id)
                        }
                        className={`inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ring-1 ${
                          showCutOptions
                            ? "bg-[#102B2E] text-white ring-[#102B2E]"
                            : selectedCut
                              ? "bg-[#E7EFE9] text-[#102B2E] ring-[#205651]/40 hover:bg-[#DCE6DF]"
                              : "bg-[#F8F7F2] text-[#2E4649] ring-[#DCE3DD] hover:bg-[#E7EFE9]"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Scissors className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {product.cutOptions.length > 0
                              ? selectedCut
                                ? `${lang === "ta" ? "வெட்டும் வகை: " : "How to cut: "}${selectedCut}`
                                : product.requireCutSelection
                                  ? lang === "ta"
                                    ? "வெட்டும் வகை (தேவை)"
                                    : "How to cut (Required)"
                                  : lang === "ta"
                                    ? "வெட்டும் வகை (விருப்பம்)"
                                    : "How to cut (Optional)"
                              : lang === "ta"
                                ? "தயாரிப்பு விருப்பங்கள்"
                                : "Prep options (Optional)"}
                          </span>
                        </span>
                        {showCutOptions ? (
                          <ChevronUp className="h-4 w-4 shrink-0" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0" />
                        )}
                      </button>

                      {showCutOptions && (
                        <div
                          id={`cut-options-${product.id}`}
                          className="rounded-2xl bg-[#F8F7F2] p-3 ring-1 ring-[#DCE3DD] space-y-2.5"
                        >
                          {product.cutOptions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {!product.requireCutSelection && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedCuts((prev) => ({ ...prev, [product.id]: "" }))
                                  }
                                  className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                                    !selectedCut
                                      ? "bg-[#102B2E] text-white"
                                      : "bg-white text-slate-700 ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9]"
                                  }`}
                                >
                                  {lang === "ta"
                                    ? "விருப்பம் இல்லை (இயல்பு)"
                                    : "None / Standard"}
                                </button>
                              )}
                              {product.cutOptions.map((cut) => (
                                <button
                                  key={cut}
                                  type="button"
                                  onClick={() =>
                                    setSelectedCuts((prev) => ({
                                      ...prev,
                                      [product.id]:
                                        prev[product.id] === cut && !product.requireCutSelection
                                          ? ""
                                          : cut,
                                    }))
                                  }
                                  className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                                    selectedCut === cut
                                      ? "bg-[#102B2E] text-white"
                                      : "bg-white text-slate-700 ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9]"
                                  }`}
                                >
                                  {cut}
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="space-y-2 text-xs text-[#205651] font-semibold">
                            <p>
                              500g gross → ~
                              {product.cleanedYieldPct && product.cleanedYieldPct > 0
                                ? Math.round((500 * product.cleanedYieldPct) / 100)
                                : estimateNetYield(selectedCut || "Curry Cut", 500).netGrams}
                              g net • {t.estimatedWeightNote}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {cleaningPrefChoices.map((pref) => {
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
                                    className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                                      activePref
                                        ? "bg-[#205651] text-white"
                                        : "bg-white text-slate-700 ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9]"
                                    }`}
                                  >
                                    {pref}
                                  </button>
                                );
                              })}
                              {product.inStock && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    addOrSetCartItem(product, 1000);
                                    setCartOpen(true);
                                    toast.info("Choose 'Every Sunday' or 'Twice a Week' inside Cart for 5% OFF!");
                                  }}
                                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[#E7EFE9] px-3 py-2 text-xs font-bold text-[#205651] ring-1 ring-[#DCE3DD] hover:bg-teal-100 cursor-pointer"
                                >
                                  Subscribe (Every Sunday • 5% OFF)
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setOpenCutProductId(null)}
                                className="min-h-[44px] rounded-xl bg-[#102B2E] px-4 py-2 text-xs font-bold text-white cursor-pointer ml-auto"
                              >
                                {lang === "ta" ? "சரி" : "Done"}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Quick Weight Selector Popover */}
                      {showWeightPicker && (
                        <div className="rounded-2xl bg-[#F8F7F2] p-3 ring-1 ring-[#205651]/40 space-y-2">
                          <p className="text-xs font-bold text-[#102B2E]">
                            Choose Pack Weight:
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {getProductEnabledPacks(product).map((pk) => (
                              <button
                                key={pk.grams}
                                type="button"
                                onClick={() => addOrSetCartItem(product, pk.grams)}
                                className="min-h-[44px] rounded-xl bg-white px-3 py-2 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#205651] hover:text-white cursor-pointer"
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
                              className="w-40 min-h-[44px] rounded-lg bg-white px-3 py-2 text-base sm:text-xs ring-1 ring-[#DCE3DD]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const kg = Number(customWeightInput[product.id] || 0);
                                if (kg >= 0.2) addOrSetCartItem(product, Math.round(kg * 1000));
                              }}
                              className="min-h-[44px] min-w-[56px] rounded-lg bg-[#205651] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                            >
                              Set
                            </button>
                          </div>
                        </div>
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
                <div key={n} className="h-44 rounded-3xl bg-white ring-1 ring-[#DCE3DD] animate-pulse" />
              ))}
            </div>
          )}

          {!loading && productsHasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loadingMoreProducts}
                onClick={loadMoreProducts}
                className="min-h-[44px] rounded-2xl bg-white px-6 py-2.5 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#F8F7F2] cursor-pointer"
              >
                {loadingMoreProducts
                  ? "Loading next 20 items..."
                  : `Load More Catch (Showing ${products.length} of ${productsTotal})`}
              </button>
            </div>
          )}
        </section>
        )}

        {/* CUSTOMER REVIEWS & RATINGS SECTION */}
        <section id="reviews" className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#102B2E]">
                {t.reviewsHeading}
              </h2>
              <p className="text-xs text-[#2E4649]">
                Real buyer feedback on cut cleanliness, freshness, and delivery speed
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!selectedShopId && shops[0]) setSelectedShopId(shops[0].id);
                setReviewModalOpen(true);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#F8F7F2] cursor-pointer"
            >
              <MessageSquarePlus className="h-4 w-4 text-[#205651]" /> {t.writeReview}
            </button>
          </div>

          {loading ? (
            <div className="grid gap-4 md:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-32 rounded-2xl bg-white p-4 ring-1 ring-[#DCE3DD] animate-pulse"
                />
              ))}
            </div>
          ) : visibleReviews.length === 0 ? (
            <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-[#DCE3DD] text-xs text-[#2E4649]">
              {t.noReviewsYet}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {visibleReviews.slice(0, 6).map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl bg-white p-4 ring-1 ring-[#DCE3DD] shadow-xs space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-display text-sm font-bold text-[#102B2E]">
                        {rev.customerName}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {rev.isSample && (
                          <span className="rounded bg-[#E7EFE9]/70 px-1.5 py-0.5 text-xs font-bold text-[#2E4649]">
                            {t.sampleBadge}
                          </span>
                        )}
                        {rev.verifiedBuyer && (
                          <span className="text-xs text-[#205651] font-semibold inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> {t.verifiedBadge}
                          </span>
                        )}
                        <span className="text-xs text-[#2E4649]">{rev.createdAt}</span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#205651] px-2 py-0.5 text-xs font-bold text-white">
                      <Star className="h-3 w-3 fill-white" /> {rev.rating}
                    </span>
                  </div>
                  {rev.productName && (
                    <p className="text-xs font-semibold text-[#205651]">{rev.productName}</p>
                  )}
                  <p className="text-xs text-slate-700 leading-relaxed">{rev.comment}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {rev.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#E7EFE9] px-2.5 py-0.5 text-xs font-semibold text-[#205651]"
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
      </main>

      {/* SUBTLE FOOTER WITH ANDROID/IOS APP DOWNLOAD & PARTNER LOGIN */}
      <footer className="border-t border-[#DCE3DD] bg-[#102B2E] text-slate-300 mt-10">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
          {/* Android & iOS Mobile App Download Strip */}
          <div className="rounded-3xl bg-white/8 border border-white/15 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-[#102B2E] ring-1 ring-[#E7EFE9]/35 shadow-lg">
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
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#E7EFE9]">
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
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#E7EFE9] px-4 py-2.5 text-xs font-extrabold text-[#102B2E] shadow hover:bg-[#d8e5dc]"
              >
                <Download className="h-4 w-4" />
                Download Hub &amp; QR
              </Link>
              <button
                type="button"
                onClick={() => openInstallFor("android")}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#205651] px-4 py-2.5 text-xs font-extrabold text-[#F8F7F2] shadow hover:bg-[#286B64] cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Android
              </button>
              <button
                type="button"
                onClick={() => openInstallFor("ios")}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#102B2E] shadow hover:bg-[#E7EFE9]/70 cursor-pointer"
              >
                <Smartphone className="h-4 w-4 text-[#205651]" />
                iPhone / iOS
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 border-t border-white/10 pt-6">
            <div className="flex items-center gap-3">
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-[#102B2E] ring-1 ring-[#E7EFE9]/30 shadow">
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
                  FissoFish
                </p>
                <p className="text-xs text-slate-300">
                  Fresh fish, chicken, mutton &amp; eggs from trusted local shops in Coimbatore
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold">
              <Link href="/get-apps" className="inline-flex min-h-[44px] items-center hover:text-white">
                Install App
              </Link>
              <Link href="/track/search" className="inline-flex min-h-[44px] items-center hover:text-white">
                Track Order
              </Link>
              <Link href="/terms" className="inline-flex min-h-[44px] items-center hover:text-white">
                Terms
              </Link>
              <Link href="/privacy" className="inline-flex min-h-[44px] items-center hover:text-white">
                Privacy Policy
              </Link>
              <Link href="/partner-terms" className="inline-flex min-h-[44px] items-center hover:text-white">
                Partner Agreement
              </Link>
              <Link href="/contact" className="inline-flex min-h-[44px] items-center hover:text-white">
                Contact
              </Link>
              <Link
                href="/partner/"
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#205651]/45 px-4 py-2 text-[#E7EFE9] ring-1 ring-[#E7EFE9]/35 hover:bg-[#205651]/70 font-bold"
              >
                Own a fresh food shop? Join FissoFish Partner →
              </Link>
            </div>
          </div>
          <LegalFooterBar lang={lang} theme="dark" />
        </div>
      </footer>

      {/* F. FLOATING STICKY BOTTOM CART BAR */}
      {cart.length > 0 && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 inset-x-0 z-40 px-4 pointer-events-none">
          <div className="mx-auto max-w-2xl pointer-events-auto rounded-2xl bg-[#102B2E] px-4 py-2.5 text-[#F8F7F2] shadow-2xl flex items-center justify-between gap-4 border border-[#E7EFE9]/20">
            <div>
              <p className="text-sm font-extrabold">
                {cart.length} {cart.length === 1 ? "Item" : "Items"} | Est. ₹{cartSubtotal}
              </p>
              <p className="text-xs text-[#E7EFE9]">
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
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-[#102B2E] shadow hover:bg-[#F8F7F2] cursor-pointer shrink-0"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#205651]" />
              {t.viewCartBill}
            </button>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION BAR (44px+ targets & iPhone home bar safe area) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-[#DCE3DD] bg-[#F8F7F2]/95 backdrop-blur-md md:hidden grid grid-cols-4 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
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
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-xs font-bold cursor-pointer ${
                active ? "text-[#205651]" : "text-[#2E4649]"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102B2E]/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#102B2E]">
                  {directionsShop.name}
                </h3>
                <p className="text-xs text-[#2E4649]">{directionsShop.specialty}</p>
              </div>
              <button
                type="button"
                aria-label="Close shop details"
                onClick={() => setDirectionsShop(null)}
                className="rounded-full bg-[#E7EFE9]/70 p-1.5 text-[#2E4649] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F8F7F2] p-4 ring-1 ring-[#DCE3DD] text-xs space-y-2">
              <p className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-[#205651] shrink-0" />
                <span>{directionsShop.address}</span>
              </p>
              <p className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#205651] shrink-0" />
                <span>{directionsShop.hours}</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#102B2E] shrink-0" />
                <span>{directionsShop.phone}</span>
              </p>
              <p className="flex items-center gap-2 text-[#2E4649]">
                <Smartphone className="h-4 w-4 shrink-0" />
                <span>FSSAI: {directionsShop.fssaiNumber}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={directionsShop.mapsUrl}
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#102B2E] py-2.5 text-xs font-bold text-white"
              >
                <Navigation className="h-3.5 w-3.5" /> Google Maps
              </a>
              <button
                type="button"
                onClick={() => {
                  setSelectedShopId(directionsShop.id);
                  setDirectionsShop(null);
                }}
                className="rounded-xl bg-[#205651] py-2.5 text-xs font-bold text-white cursor-pointer"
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
            setHasUserLocation(true);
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
            setHasUserLocation(true);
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102B2E]/65 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-[#102B2E]">
                Notify on WhatsApp When Back in Stock
              </h3>
              <button
                type="button"
                aria-label="Close restock alert"
                onClick={() => setNotifyProduct(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-[#E7EFE9]/70 text-[#2E4649] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#2E4649]">
              We&apos;ll ping you on WhatsApp as soon as fresh{" "}
              <strong>{notifyProduct.name}</strong> is unloaded at dawn.
            </p>
            <input
              value={notifyPhone}
              onChange={(e) => setNotifyPhone(e.target.value)}
              placeholder="Enter 10-digit WhatsApp number"
              className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 py-2.5 text-base sm:text-xs ring-1 ring-[#DCE3DD]"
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
              className="w-full rounded-xl bg-[#205651] py-2.5 text-xs font-extrabold text-white cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#102B2E]/75 sm:p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl space-y-4 text-[#102B2E]">
            <div className="flex items-center justify-between border-b border-[#DCE3DD] pb-3">
              <div>
                <h2 className="font-display text-xl font-extrabold">
                  {verifiedCustomer?.signedIn ? "Your Verified Account" : "Sign In / Verify Account"}
                </h2>
                <p className="text-sm text-[#2E4649]">
                  Sync orders, bills &amp; saved addresses via Email or Mobile OTP.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Sign In"
                onClick={() => setCustomerAccountModalOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-[#E7EFE9]/70 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {verifiedCustomer?.signedIn ? (
              <div className="space-y-3">
                <div className="rounded-2xl bg-[#E7EFE9] p-4 ring-1 ring-[#DCE3DD] space-y-1">
                  <p className="text-base font-extrabold text-emerald-950">
                    {verifiedCustomer.name || "Customer"}
                  </p>
                  {verifiedCustomer.email && (
                    <p className="text-sm font-mono text-[#102B2E]">{verifiedCustomer.email}</p>
                  )}
                  {verifiedCustomer.phone && (
                    <p className="text-sm font-mono text-[#102B2E]">+91 {verifiedCustomer.phone}</p>
                  )}
                </div>
                <Link
                  href="/orders"
                  onClick={() => setCustomerAccountModalOpen(false)}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#102B2E] text-sm font-extrabold text-white"
                >
                  <FileText className="h-4 w-4" /> View My Orders &amp; Live Status →
                </Link>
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
              <CustomerAuthPanel
                defaultTab="signup"
                onSuccess={(next) => {
                  setVerifiedCustomer(next);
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
