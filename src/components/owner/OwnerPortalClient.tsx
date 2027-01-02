"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import {
  Fish,
  ArrowLeft,
  Tag,
  Sparkles,
  LogOut,
  ExternalLink,
  Plus,
  Trash2,
  Download,
  Share2,
  Printer,
  Lock,
  ShoppingBag,
  ShieldCheck,
  MapPin,
  Wallet,
  Truck,
  TrendingUp,
  ChefHat,
  PauseCircle,
  PlayCircle,
  Megaphone,
  Volume2,
  VolumeX,
  Bike,
  Clock,
  CalendarCheck2,
  Package,
  Receipt,
  Store,
  Languages,
  Edit3,
  Copy,
  Search,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Users,
  BellRing,
  Repeat,
  CalendarDays,
  Phone,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  BarChart3,
  Eye,
  EyeOff,
  Mail,
  RefreshCw,
  Settings,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useDashboardTheme } from "@/components/ui/dashboard-theme";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type {
  BulkInquiry,
  DeliveryBooking,
  DeliveryEventLog,
  DeliverySettings,
  DiscountType,
  FishLibraryItem,
  FreshnessClaim,
  MarketplaceOffer,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceShop,
  OrderStatus,
  PaymentEventLog,
  StaffMember,
  StaffRole,
  WaterType,
  WholesaleProfitBatch,
} from "@/lib/marketplace-types";
import {
  ALL_ITEM_CATEGORIES,
  extractIndian10Digits,
  ITEM_CATEGORY_META,
  LIVE_SITE_URL,
  PROVIDER_DISPLAY,
  toWaMeDigits,
  type ItemCategory,
} from "@/lib/marketplace-types";
import type { AppLang } from "@/lib/i18n";
import { OWNER_TEXT } from "@/lib/owner-i18n";
import {
  buildSecureBillUrl,
  formatWhatsAppBillUrl,
  InvoiceModal,
  paymentBadgeClasses,
  printOrDownloadBill,
  shareOrderBill,
} from "@/components/marketplace/InvoiceAndBillsModal";
import { OwnerAddItemModal } from "./OwnerAddItemModal";
import { OtpAuthWidget } from "@/components/auth/OtpAuthWidget";
import { ForgotPasswordWidget } from "@/components/auth/ForgotPasswordWidget";
import { ShopLocationPicker, type ShopLocationValue } from "@/components/shared/ShopLocationPicker";
import { NotificationBell } from "@/components/shared/NotificationBell";
import { PartnerSubscriptionAndOfferBanners } from "./PartnerOpsPanels";
import { useHistoryOverlay } from "@/components/navigation/NavigationHistoryProvider";
import {
  OwnerAnalyticsDashboard,
  OwnerDeliveryZonesManager,
  OwnerLiveStockAndRateCardPanel,
} from "./OwnerAnalyticsAndStockPanels";
import { OwnerSeoPanel } from "./OwnerSeoPanel";
import { OwnerAdsPanel } from "./OwnerAdsPanel";
import { ShopCategorySelector } from "@/components/catalog/ShopCategorySelector";
import { PartnerProductVariantEditor } from "./PartnerProductVariantEditor";
import { PartnerStoreDesignPanel } from "./PartnerStoreDesignPanel";
import { PartnerOverviewAndOnboarding } from "./PartnerOverviewAndOnboarding";
import { PartnerCollectionsPanel } from "./PartnerCollectionsPanel";
import { PartnerBusinessAssistant } from "./PartnerBusinessAssistant";
import { hasValidCoords, isApiMediaUrl } from "@/lib/marketplace-types";
import {
  OwnerPaymentSettingsTab,
  OwnerShopLocationTab,
  OwnerStaffTeamTab,
  OwnerVerifyPaymentsTab,
} from "./OwnerV2Panels";
import {
  MorningCatchBroadcastModal,
  OwnerBulkAndClaimsTab,
  OwnerDeliveryPartnersTab,
  OwnerProfitLedgerTab,
  ParcelGateAndDispatchModal,
  printCuttingStationSlip,
} from "./OwnerDeliveryAndProfitPanels";
import { OwnerDailyMonthlyView, OwnerRepeatCustomersTab } from "./OwnerOrdersAnalyticsAndRepeats";
import { PartnerGrowthPanel } from "./PartnerGrowthPanel";
import { OwnerMessagingHub } from "./OwnerMessagingHub";
import { LegalFooterBar } from "@/components/legal/LegalFooterBar";
import { DeleteAccountCard } from "@/components/legal/DeleteAccountCard";
import { PolicyReaderModal } from "@/components/legal/PolicyReaderModal";
import {
  OwnerSlotsAndTokenSettingsTab,
  ProductSlotPricingEditor,
  TomorrowPrepSummaryCard,
} from "./OwnerSlotsAndPrepPanels";
import {
  CloseShopModal,
  OwnerOperatingHoursTab,
  ShopPausedBanner,
  ShopStatusHeaderSwitch,
} from "./ShopAvailabilityControls";
import type {
  OperatingHours,
  ShopOpenMode,
  ShopStatusLog,
} from "@/lib/shop-availability";

interface OwnerUser {
  id: string;
  shopId: string;
  name: string;
  email: string;
  role?: StaffRole;
}

type OwnerTab = "today" | "items" | "orders" | "bills" | "shop";
type OrdersSubTab =
  | "new"
  | "live"
  | "completed"
  | "analytics"
  | "daily_monthly"
  | "repeats"
  | "verify"
  | "delivery"
  | "profit"
  | "leads";
type ShopSubTab = "location" | "hours" | "slots" | "payments" | "team" | "offers" | "poster" | "messaging" | "seo" | "ads";
type PosterTemplate = "ocean_blue" | "coral_flash" | "golden_feast";

const POSTER_THEMES: Record<
  PosterTemplate,
  { name: string; bgClass: string; badgeClass: string; hexBg: string; hexAccent: string }
> = {
  ocean_blue: {
    name: "Ocean Catch Blue",
    bgClass: "from-[#0F2942] via-[#133B5C] to-[#0F766E]",
    badgeClass: "bg-[#22E4F5] text-[#0F2942]",
    hexBg: "#0F2942",
    hexAccent: "#22E4F5",
  },
  coral_flash: {
    name: "Coral Flash Deal",
    bgClass: "from-[#FC8019] via-[#EA580C] to-[#0F2942]",
    badgeClass: "bg-white text-[#C2410C]",
    hexBg: "#FC8019",
    hexAccent: "#FFFFFF",
  },
  golden_feast: {
    name: "Golden Weekend Feast",
    bgClass: "from-[#1E293B] via-[#0F2942] to-[#B45309]",
    badgeClass: "bg-[#F59E0B] text-[#0F2942]",
    hexBg: "#1E293B",
    hexAccent: "#F59E0B",
  },
};

function notifyStorefront() {
  try {
    const ch = new BroadcastChannel("fishverse-marketplace");
    ch.postMessage({ type: "updated", at: Date.now() });
    ch.close();
  } catch {
    // Ignore
  }
}

export function OwnerPortalClient() {
  const [owner, setOwner] = useState<OwnerUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "otp" | "signup" | "reset">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authShopName, setAuthShopName] = useState("");
  const [authCarePhone, setAuthCarePhone] = useState("");
  const [authCareWhatsapp, setAuthCareWhatsapp] = useState("");
  const [authCareHours, setAuthCareHours] = useState("6:30 AM – 8:30 PM IST");
  const [authSameCarePhone, setAuthSameCarePhone] = useState(true);
  const [authShopCategories, setAuthShopCategories] = useState<ItemCategory[]>(["fish"]);
  const [authDeliveryRadius, setAuthDeliveryRadius] = useState("10");
  const [authDeliveryEnabled, setAuthDeliveryEnabled] = useState(true);
  const [authAllowPickup, setAuthAllowPickup] = useState(true);
  const [authFssai, setAuthFssai] = useState("");
  const [authLocation, setAuthLocation] = useState<ShopLocationValue>({
    lat: null,
    lng: null,
    locationConfirmed: false,
    address: "",
    area: "",
    landmark: "",
    city: "",
    pincode: "",
    mapsUrl: "",
  });
  const [authLocationError, setAuthLocationError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [signupOtpCode, setSignupOtpCode] = useState("");
  const [signupOtpSent, setSignupOtpSent] = useState(false);
  const [signupOtpSending, setSignupOtpSending] = useState(false);
  const [signupOtpCooldown, setSignupOtpCooldown] = useState(0);
  const [signupOtpError, setSignupOtpError] = useState<string | null>(null);
  const [signupOtpMasked, setSignupOtpMasked] = useState("");

  useEffect(() => {
    if (signupOtpCooldown <= 0) return;
    const t = setTimeout(() => setSignupOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [signupOtpCooldown]);

  const sendShopSignupEmailOtp = async () => {
    const emailClean = authEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean)) {
      const msg = "Enter a valid shop email address first.";
      setSignupOtpError(msg);
      toast.error(msg);
      return;
    }
    setSignupOtpError(null);
    setSignupOtpSending(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          channel: "email",
          destination: emailClean,
          purpose: "owner_signup",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSignupOtpError(data.error || "Could not send email verification OTP.");
        toast.error(data.error || "Could not send OTP.");
        return;
      }
      setSignupOtpSent(true);
      setSignupOtpMasked(data.maskedDestination || emailClean);
      setSignupOtpCooldown(25);
      toast.success(`Email verification OTP sent to ${data.maskedDestination || emailClean}`);
    } catch {
      setSignupOtpError("Network error sending OTP. Please retry.");
    } finally {
      setSignupOtpSending(false);
    }
  };

  const { theme: dashTheme } = useDashboardTheme();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [tab, setTab] = useState<OwnerTab>("today");
  const [ordersSub, setOrdersSub] = useState<OrdersSubTab>("new");
  const [shopSub, setShopSub] = useState<ShopSubTab>("location");

  useEffect(() => {
    try {
      if (window.localStorage.getItem("fisso-partner-sidebar-collapsed") === "1") {
        setSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const togglePartnerSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("fisso-partner-sidebar-collapsed", next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [silencedOrderIds, setSilencedOrderIds] = useState<string[]>([]);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | "unsupported">("default");
  const lastNotifiedIdsRef = useRef<Set<string>>(new Set());
  const [lang, setLang] = useState<AppLang>("en");
  const [actionError, setActionError] = useState<string | null>(null);

  const [shops, setShops] = useState<MarketplaceShop[]>([]);
  const [products, setProducts] = useState<MarketplaceProduct[]>([]);
  const [fishLibrary, setFishLibrary] = useState<FishLibraryItem[]>([]);
  const [staffMembers, setStaffMembers] = useState<Array<Omit<StaffMember, "passwordHash">>>([]);
  const [offers, setOffers] = useState<MarketplaceOffer[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [paymentEvents, setPaymentEvents] = useState<PaymentEventLog[]>([]);
  const [deliverySettingsList, setDeliverySettingsList] = useState<DeliverySettings[]>([]);
  const [deliveryBookings, setDeliveryBookings] = useState<DeliveryBooking[]>([]);
  const [deliveryEvents, setDeliveryEvents] = useState<DeliveryEventLog[]>([]);
  const [wholesaleBatches, setWholesaleBatches] = useState<WholesaleProfitBatch[]>([]);
  const [freshnessClaims, setFreshnessClaims] = useState<FreshnessClaim[]>([]);
  const [bulkInquiries, setBulkInquiries] = useState<BulkInquiry[]>([]);
  const [dispatchModalOrder, setDispatchModalOrder] = useState<MarketplaceOrder | null>(null);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [audioDingOn, setAudioDingOn] = useState(true);
  const audioDingRef = useRef(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [shopStatusLogs, setShopStatusLogs] = useState<ShopStatusLog[]>([]);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [partnerGateOpen, setPartnerGateOpen] = useState(false);
  const [partnerAcceptedVer, setPartnerAcceptedVer] = useState<string | null>(null);
  const prevOrderCountRef = useRef<number | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<MarketplaceOrder | null>(null);
  const [creatingLinkOrderId, setCreatingLinkOrderId] = useState<string | null>(null);

  // Easy Senior-Friendly Controls: Today Rates, Items Search, Modals, Bulk Update
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  const [itemSearch, setItemSearch] = useState("");
  const [ownerCatFilter, setOwnerCatFilter] = useState<"all" | ItemCategory>("all");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<MarketplaceProduct | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkCategory, setBulkCategory] = useState<"ALL" | WaterType>("ALL");
  const [bulkDelta, setBulkDelta] = useState("20");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [otpPromptState, setOtpPromptState] = useState<{
    orderId: string;
    orderStatus: OrderStatus;
    otp: string;
  } | null>(null);
  const [collectBalanceState, setCollectBalanceState] = useState<{
    order: MarketplaceOrder;
    method: "cash" | "upi_qr" | "razorpay";
  } | null>(null);
  const [cancelModalState, setCancelModalState] = useState<{
    order: MarketplaceOrder;
    status: "Cancelled" | "Rejected";
    preset: string;
    details: string;
    busy: boolean;
  } | null>(null);

  // Sync every Partner modal & drawer with phone/browser Back (LIFO stack)
  useHistoryOverlay(addModalOpen, () => setAddModalOpen(false), "partner-add-item-modal");
  useHistoryOverlay(Boolean(invoiceOrder), () => setInvoiceOrder(null), "partner-invoice-modal");
  useHistoryOverlay(Boolean(dispatchModalOrder), () => setDispatchModalOrder(null), "partner-dispatch-modal");
  useHistoryOverlay(closeModalOpen, () => setCloseModalOpen(false), "partner-close-shop-modal");
  useHistoryOverlay(broadcastOpen, () => setBroadcastOpen(false), "partner-broadcast-modal");
  useHistoryOverlay(Boolean(otpPromptState), () => setOtpPromptState(null), "partner-otp-modal");
  useHistoryOverlay(Boolean(collectBalanceState), () => setCollectBalanceState(null), "partner-balance-modal");
  useHistoryOverlay(Boolean(cancelModalState), () => setCancelModalState(null), "partner-cancel-modal");

  // Walk-in POS Quick Bill
  const [posProductId, setPosProductId] = useState("");
  const [posWeightGrams, setPosWeightGrams] = useState(500);
  const [posCutStyle, setPosCutStyle] = useState("Curry Cut");
  const [posCustomerName, setPosCustomerName] = useState("Walk-in Buyer");
  const [posPhone, setPosPhone] = useState("");

  // Offer Creator
  const [offerTitle, setOfferTitle] = useState("Early Morning Catch 15% OFF");
  const [offerSubtitle, setOfferSubtitle] = useState("Valid 6 AM – 10 AM on bills above ₹499");
  const [offerCode, setOfferCode] = useState("MORNING15");
  const [offerType, setOfferType] = useState<DiscountType>("percent");
  const [offerValue, setOfferValue] = useState("15");
  const [offerMinBill, setOfferMinBill] = useState("499");
  const [offerWindow, setOfferWindow] = useState("6:00 AM – 10:00 AM");

  // 1-Click Offer Poster Studio
  const [posterProductId, setPosterProductId] = useState("");
  const [posterHeadline, setPosterHeadline] = useState("FRESH MORNING CATCH!");
  const [posterPrice, setPosterPrice] = useState("480");
  const [posterValidity, setPosterValidity] = useState("Today Only • Till 10:00 AM");
  const [posterTemplate, setPosterTemplate] = useState<PosterTemplate>("coral_flash");

  // Shop Customizer Draft
  const [customDraft, setCustomDraft] = useState<Partial<MarketplaceShop>>({});

  const loadMarketplace = useCallback(
    async (targetShopId?: string) => {
      const res = await fetch("/api/marketplace?scope=owner", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setShops(data.shops || []);
      setProducts(data.products || []);
      setFishLibrary(data.fishLibrary || []);
      if (Array.isArray(data.staffMembers)) setStaffMembers(data.staffMembers);
      setOffers(data.offers || []);
      setOrders(data.orders || []);
      setPaymentEvents(data.paymentEvents || []);
      setDeliverySettingsList(data.deliverySettings || []);
      setDeliveryBookings(data.deliveryBookings || []);
      setDeliveryEvents(data.deliveryEvents || []);
      setWholesaleBatches(data.wholesaleBatches || []);
      setFreshnessClaims(data.freshnessClaims || []);
      setBulkInquiries(data.bulkInquiries || []);
      if (Array.isArray(data.shopStatusLogs)) setShopStatusLogs(data.shopStatusLogs);
      setNowMs(Date.now());

      const nextCount = Array.isArray(data.orders) ? data.orders.length : 0;
      if (prevOrderCountRef.current !== null && nextCount > prevOrderCountRef.current && audioDingRef.current) {
        try {
          const ctx = new AudioContext();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(880, ctx.currentTime);
          gain.gain.setValueAtTime(0.08, ctx.currentTime);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.18);
        } catch {
          // Ignore AudioContext restriction
        }
      }
      prevOrderCountRef.current = nextCount;

      const sid = targetShopId || owner?.shopId;
      if (sid) {
        const myShop = (data.shops as MarketplaceShop[]).find((s) => s.id === sid);
        if (myShop) {
          // Preserve unsaved owner location/form edits during background refreshes
          setCustomDraft((prev) => (prev.id === myShop.id ? prev : myShop));
        }
        const myProds = (data.products as MarketplaceProduct[]).filter((p) => p.shopId === sid);
        if (myProds[0]) {
          setPosProductId((prev) => prev || myProds[0].id);
          setPosterProductId((prev) => prev || myProds[0].id);
          setPosterPrice((prev) => prev || String(myProds[0].pricePerKg));
        }
        setDraftPrices((prev) => {
          const next = { ...prev };
          for (const p of myProds) {
            if (next[p.id] === undefined) next[p.id] = String(p.pricePerKg);
          }
          return next;
        });
      }
    },
    [owner?.shopId]
  );

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("fisso-lang") || window.localStorage.getItem("fishverse-lang");
      if (saved === "ta" || saved === "en") setLang(saved);
    } catch {
      // Ignore storage access errors
    }
    fetch("/api/owner", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setOwner(d.owner);
        if (d.owner) void loadMarketplace(d.owner.shopId);
      })
      .finally(() => setCheckingAuth(false));
  }, [loadMarketplace]);

  const playLongAlertChime = useCallback(() => {
    if (!audioDingRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const notes = [880, 1174.66, 880, 1318.51];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.19);
        gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.19);
        gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + idx * 0.19 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.19 + 0.17);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.19);
        osc.stop(ctx.currentTime + idx * 0.19 + 0.18);
      });
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([350, 150, 350, 150, 500]);
      }
    } catch {
      // Ignore AudioContext restriction until user interacts
    }
  }, []);

  const requestAlertsPermission = async () => {
    setAudioDingOn(true);
    audioDingRef.current = true;
    playLongAlertChime();
    if (typeof window !== "undefined" && "Notification" in window) {
      try {
        const perm = await Notification.requestPermission();
        setNotifPermission(perm);
        if (perm === "granted") {
          toast.success("Order alarm sound & phone notifications enabled!");
        } else {
          toast.info("Alarm sound tested! Allow notifications in browser settings for background popups.");
        }
      } catch {
        toast.success("Alarm sound tested!");
      }
    } else {
      toast.success("Alarm sound tested!");
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("Notification" in window) setNotifPermission(Notification.permission);
    else setNotifPermission("unsupported");
  }, []);

  // Poll every 5s while signed in so new orders ring persistently until accepted
  useEffect(() => {
    if (!owner?.shopId) return;
    const interval = setInterval(() => {
      void loadMarketplace(owner.shopId);
    }, 5000);
    return () => clearInterval(interval);
  }, [owner?.shopId, loadMarketplace]);

  // Repeat loud alert chime until ALL new (unaccepted) orders are accepted or silenced
  useEffect(() => {
    if (!owner?.shopId) return;
    const pendingNew = orders.filter(
      (o) =>
        o.shopId === owner.shopId &&
        o.orderStatus === "Order Received" &&
        !silencedOrderIds.includes(o.id)
    );
    if (pendingNew.length === 0) return;

    // Trigger browser notification once per new order ID
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      for (const ord of pendingNew) {
        if (!lastNotifiedIdsRef.current.has(ord.id)) {
          lastNotifiedIdsRef.current.add(ord.id);
          try {
            new Notification(`New Fisso Order — ₹${ord.grandTotal}`, {
              body: `${ord.customerName}: ${ord.items.map((i) => i.name).join(", ")}`,
              icon: "/icons/partner-icon-192.png",
              tag: ord.id,
              requireInteraction: true,
            });
          } catch {
            // Ignore notification errors on restricted browsers
          }
        }
      }
    }

    if (audioDingOn) {
      playLongAlertChime();
      const ringTimer = setInterval(playLongAlertChime, 2400);
      return () => clearInterval(ringTimer);
    }
  }, [orders, owner?.shopId, silencedOrderIds, audioDingOn, playLongAlertChime]);

  const toggleLanguage = (nextLang: AppLang) => {
    setLang(nextLang);
    if (typeof document !== "undefined") {
      document.documentElement.lang = nextLang;
    }
    try {
      window.localStorage.setItem("fisso-lang", nextLang);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === "signup") {
      if (!authLocation.locationConfirmed || !hasValidCoords(authLocation.lat, authLocation.lng)) {
        const msg = "Please pin your exact shop location on the map (search your area, tap the map, or use GPS) before submitting.";
        setAuthLocationError(msg);
        toast.error(msg);
        document.getElementById("signup-location-picker")?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
        return;
      }
      if (
        !authLocation.address.trim() ||
        !authLocation.area.trim() ||
        !authLocation.city.trim() ||
        authLocation.pincode.replace(/\D/g, "").length !== 6
      ) {
        const msg = "Enter your full shop address, area/locality, city, and valid 6-digit pincode.";
        setAuthLocationError(msg);
        toast.error(msg);
        document.getElementById("signup-location-picker")?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
        return;
      }
      setAuthLocationError(null);
      if (signupOtpCode.replace(/\D/g, "").length !== 6) {
        const msg = "Please verify your shop email with the 6-digit OTP code before registering.";
        setSignupOtpError(msg);
        toast.error(msg);
        return;
      }
      setSignupOtpError(null);
    }
    setAuthBusy(true);
    try {
      const res = await fetch("/api/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          authMode === "login"
            ? { action: "login", email: authEmail, password: authPassword }
            : {
                action: "signup",
                email: authEmail,
                password: authPassword,
                name: authName,
                shopName: authShopName,
                phone: authCarePhone,
                customerCarePhone: authCarePhone,
                customerCareWhatsapp: authSameCarePhone ? authCarePhone : authCareWhatsapp,
                customerCareHours: authCareHours,
                address: authLocation.address.trim(),
                area: authLocation.area.trim(),
                landmark: authLocation.landmark.trim(),
                city: authLocation.city.trim(),
                pincode: authLocation.pincode.replace(/\D/g, "").slice(0, 6),
                lat: authLocation.lat,
                lng: authLocation.lng,
                locationConfirmed: authLocation.locationConfirmed,
                mapsUrl: authLocation.mapsUrl.trim(),
                shopCategories: authShopCategories,
                deliveryRadiusKm: Number(authDeliveryRadius) || 10,
                deliveryEnabled: authDeliveryEnabled,
                allowPickup: authAllowPickup,
                fssaiNumber: authFssai.trim(),
                emailOtpCode: signupOtpCode.replace(/\D/g, "").slice(0, 6),
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Authentication failed.");
        return;
      }
      setOwner(data.owner);
      setSignupOtpCode("");
      setSignupOtpSent(false);
      setSignupOtpMasked("");
      await loadMarketplace(data.owner.shopId);
      toast.success("Welcome to Shop Owner Portal!");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/owner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setOwner(null);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm text-slate-600">
        Loading Shop Owner Portal...
      </div>
    );
  }

  // AUTH GATE SCREEN
  if (!owner) {
    const lt = OWNER_TEXT[lang];
    return (
      <div className="min-h-screen bg-[#0F2942] flex items-center justify-center p-4 py-8">
        <div
          className={`w-full rounded-3xl bg-white p-5 sm:p-7 shadow-2xl space-y-6 transition-all ${
            authMode === "signup" ? "max-w-2xl" : "max-w-md"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="relative h-12 w-12 overflow-hidden rounded-2xl bg-[#031628] ring-1 ring-emerald-400/55 shadow-md">
                <Image src="/icons/partner-logo.webp" alt="Fisso Partner" fill sizes="48px" className="object-cover" />
              </div>
              <div>
                <h1 className="font-display text-lg font-extrabold text-[#031628]">
                  Fisso Partner
                </h1>
                <p className="text-xs font-semibold text-slate-600">{lt.loginSubtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleLanguage(lang === "en" ? "ta" : "en")}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-3 text-sm font-extrabold text-white hover:bg-[#1a3b5c] cursor-pointer"
                aria-label={lang === "en" ? "தமிழ் — Switch to Tamil" : "English — Switch to English"}
              >
                <Languages className="h-4 w-4 text-[#FC8019]" />
                {lang === "en" ? "தமிழ்" : "English"}
              </button>
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-slate-100 px-3 text-sm font-bold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-200"
              >
                <ArrowLeft className="h-4 w-4" /> {lt.backBtn}
              </Link>
            </div>
          </div>

          <a
            href="tel:+919363228912"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-50 px-4 py-2.5 text-sm font-extrabold text-emerald-900 ring-1 ring-emerald-200 hover:bg-emerald-100"
          >
            <Phone className="h-4 w-4 text-emerald-700" />
            <span>{lt.helpCallBtn}: +91 93632 28912</span>
          </a>

          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1">
            {(["login", "otp", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setAuthMode(m)}
                className={`min-h-[44px] rounded-xl px-1 py-2 text-xs sm:text-sm font-extrabold cursor-pointer ${
                  authMode === m ? "bg-white text-[#0F2942] shadow-xs" : "text-slate-700"
                }`}
              >
                {m === "login"
                  ? lt.tabPassword
                  : m === "otp"
                  ? lt.tabOtp
                  : lt.tabSignup}
              </button>
            ))}
          </div>

          {authMode === "reset" ? (
            <ForgotPasswordWidget
              scope="partner"
              tone="light"
              onCancel={() => setAuthMode("login")}
              onDone={() => setAuthMode("login")}
            />
          ) : authMode === "otp" ? (
            <OtpAuthWidget
              purpose="owner_login"
              submitLabel={lang === "ta" ? "சரிபார்த்து கடைக்குள் நுழையவும்" : "Verify & Sign In to Shop"}
              onSuccess={(payload) => {
                if (payload.owner) {
                  setOwner({
                    id: payload.owner.id,
                    shopId: payload.owner.shopId,
                    name: payload.owner.name,
                    email: payload.owner.email,
                    role: (payload.owner.role as StaffRole) || "OWNER",
                  });
                  void loadMarketplace(payload.owner.shopId);
                }
              }}
            />
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authMode === "signup" && (
                <>
                  <input
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Owner Full Name"
                    className="w-full min-h-[48px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-base text-[#0F2942] ring-1 ring-slate-200"
                  />
                  <input
                    required
                    value={authShopName}
                    onChange={(e) => setAuthShopName(e.target.value)}
                    placeholder={lang === "ta" ? "கடையின் பெயர்" : "Shop Name"}
                    className="w-full min-h-[48px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-base text-[#0F2942] ring-1 ring-slate-200"
                  />
                  {/* Multi-Category Selection during Shop Onboarding */}
                  <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 space-y-2">
                    <p className="text-xs font-extrabold text-[#0F2942]">
                      {lang === "ta"
                        ? "உங்கள் கடை விற்கும் பிரிவுகள் (பலவற்றை தேர்வு செய்யலாம்) *"
                        : "What does your shop sell? (Select 1 or more) *"}
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ALL_ITEM_CATEGORIES.map((cat) => {
                        const meta = ITEM_CATEGORY_META[cat];
                        const checked = authShopCategories.includes(cat);
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              setAuthShopCategories((prev) =>
                                prev.includes(cat)
                                  ? prev.length > 1
                                    ? prev.filter((x) => x !== cat)
                                    : prev
                                  : [...prev, cat]
                              );
                            }}
                            className={`min-h-[40px] rounded-xl px-2 py-1.5 text-[11px] font-extrabold text-left flex items-center gap-1.5 cursor-pointer ${
                              checked
                                ? "bg-[#0F2942] text-white"
                                : "bg-white text-[#0F2942] ring-1 ring-slate-300"
                            }`}
                          >
                            <span>{meta.emoji}</span>
                            <span className="truncate">{lang === "ta" ? meta.labelTa : meta.labelEn}</span>
                          </button>
                        );
                      })}
                    </div>
                    {authShopCategories.includes("pigeon") && (
                      <p className="text-[11px] font-bold text-amber-800">
                        Note: Pigeon listings require Admin legal &amp; FSSAI review before going live.
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                      <label className="flex items-center gap-1.5 font-bold text-[#0F2942]">
                        <input
                          type="checkbox"
                          checked={authDeliveryEnabled}
                          onChange={(e) => setAuthDeliveryEnabled(e.target.checked)}
                          className="h-4 w-4 accent-emerald-600"
                        />
                        Delivery
                      </label>
                      <label className="flex items-center gap-1.5 font-bold text-[#0F2942]">
                        <input
                          type="checkbox"
                          checked={authAllowPickup}
                          onChange={(e) => setAuthAllowPickup(e.target.checked)}
                          className="h-4 w-4 accent-emerald-600"
                        />
                        Self-Pickup
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={authDeliveryRadius}
                        onChange={(e) => setAuthDeliveryRadius(e.target.value)}
                        placeholder="Delivery radius (km)"
                        className="min-h-[42px] rounded-lg bg-white px-2.5 text-xs font-mono text-[#0F2942] ring-1 ring-slate-300"
                      />
                      <input
                        value={authFssai}
                        onChange={(e) => setAuthFssai(e.target.value)}
                        placeholder="FSSAI No. (optional)"
                        className="min-h-[42px] rounded-lg bg-white px-2.5 text-xs font-mono text-[#0F2942] ring-1 ring-slate-300"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5 rounded-xl bg-emerald-50/70 p-2.5 ring-1 ring-emerald-200">
                    <input
                      required
                      value={authCarePhone}
                      onChange={(e) => setAuthCarePhone(e.target.value)}
                      placeholder="Shop Customer Care Phone (10 digits) *"
                      className="w-full min-h-[44px] rounded-lg bg-white px-3 text-base sm:text-sm font-mono font-bold text-[#0F2942] ring-1 ring-slate-300"
                    />
                    <p className="text-[11px] text-slate-600 leading-tight">
                      Customers who order from your shop will see this number for cutting, timing, pickup, or delivery questions.
                    </p>
                    <label className="flex items-center gap-2 text-[11px] font-semibold text-[#0F2942] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={authSameCarePhone}
                        onChange={(e) => setAuthSameCarePhone(e.target.checked)}
                        className="h-4 w-4 accent-emerald-600"
                      />
                      Same as shop WhatsApp / primary phone
                    </label>
                    {!authSameCarePhone && (
                      <input
                        value={authCareWhatsapp}
                        onChange={(e) => setAuthCareWhatsapp(e.target.value)}
                        placeholder="Customer Care WhatsApp (10 digits)"
                        className="w-full min-h-[44px] rounded-lg bg-white px-3 text-base sm:text-xs font-mono ring-1 ring-slate-300"
                      />
                    )}
                    <input
                      value={authCareHours}
                      onChange={(e) => setAuthCareHours(e.target.value)}
                      placeholder="Support Call Hours"
                      className="w-full min-h-[44px] rounded-lg bg-white px-3 text-base sm:text-xs ring-1 ring-slate-300"
                    />
                  </div>
                  <ShopLocationPicker
                    containerId="signup-location-picker"
                    value={authLocation}
                    onChange={(patch) => {
                      setAuthLocation((prev) => ({ ...prev, ...patch }));
                      if (patch.locationConfirmed || patch.lat !== undefined) {
                        setAuthLocationError(null);
                      }
                    }}
                    pinLabel={authShopName.trim() || "Your Fish Shop"}
                    compact
                    error={authLocationError}
                  />
                </>
              )}
              <input
                required
                type="email"
                value={authEmail}
                onChange={(e) => {
                  setAuthEmail(e.target.value);
                  if (authMode === "signup" && signupOtpSent) {
                    setSignupOtpSent(false);
                    setSignupOtpCode("");
                    setSignupOtpError(null);
                  }
                }}
                placeholder={lang === "ta" ? "உரிமையாளர் அல்லது ஊழியர் மின்னஞ்சல்" : "Owner or Staff Email"}
                className="w-full min-h-[48px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-base text-[#0F2942] ring-1 ring-slate-200"
              />
              {authMode === "signup" && (
                <div className="rounded-xl bg-sky-50/80 p-3 ring-1 ring-sky-200 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F2942]">
                      <Mail className="h-4 w-4 text-[#0369A1] shrink-0" />
                      <span>
                        {lang === "ta"
                          ? "மின்னஞ்சல் OTP சரிபார்ப்பு (கட்டாயம்)"
                          : "Verify Shop Email with OTP (Required)"}
                      </span>
                    </div>
                  </div>
                  {signupOtpError && (
                    <p role="alert" className="rounded-lg bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-800 ring-1 ring-rose-200">
                      {signupOtpError}
                    </p>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      disabled={signupOtpSending || signupOtpCooldown > 0}
                      onClick={() => void sendShopSignupEmailOtp()}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0369A1] px-4 text-xs font-extrabold text-white hover:bg-[#075985] disabled:opacity-55 cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${signupOtpSending ? "animate-spin" : ""}`} />
                      {signupOtpSending
                        ? "Sending OTP..."
                        : signupOtpCooldown > 0
                        ? `Resend OTP in ${signupOtpCooldown}s`
                        : signupOtpSent
                        ? "Resend Email OTP"
                        : "Send Email OTP"}
                    </button>
                  </div>
                  {signupOtpSent && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-emerald-800">
                        6-digit code sent to <strong>{signupOtpMasked}</strong>. Enter it below to verify your email &amp; register.
                      </p>
                      <input
                        required
                        inputMode="numeric"
                        maxLength={6}
                        value={signupOtpCode}
                        onChange={(e) => setSignupOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="Enter 6-digit email OTP"
                        className="w-full min-h-[46px] rounded-xl bg-white px-3.5 text-center text-lg font-mono font-extrabold tracking-[0.3em] text-[#0F2942] ring-1 ring-sky-300"
                      />
                    </div>
                  )}
                </div>
              )}
              <div className="relative">
                <input
                  required
                  minLength={authMode === "signup" ? 8 : 1}
                  type={showAuthPassword ? "text" : "password"}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder={
                    authMode === "signup"
                      ? lang === "ta"
                        ? "கடவுச்சொல் (8+ எழுத்து & எண்கள்)"
                        : "Password (min 8 chars, letters + numbers)"
                      : lang === "ta"
                      ? "கடவுச்சொல்"
                      : "Password"
                  }
                  className="w-full min-h-[48px] rounded-xl bg-slate-50 pl-3.5 pr-12 py-2.5 text-base text-[#0F2942] ring-1 ring-slate-200"
                />
                <button
                  type="button"
                  aria-label={showAuthPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowAuthPassword((v) => !v)}
                  className="absolute right-0.5 top-0.5 min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-200/60 cursor-pointer"
                >
                  {showAuthPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {authMode === "login" && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setAuthMode("reset")}
                    className="min-h-[44px] inline-flex items-center text-xs font-extrabold text-[#C2410C] hover:underline cursor-pointer"
                  >
                    {lang === "ta" ? "கடவுச்சொல் மறந்துவிட்டதா / மாற்றவா?" : "Forgot / Reset Password?"}
                  </button>
                </div>
              )}
              {authMode === "signup" && (
                <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200 space-y-2 text-xs text-slate-700">
                  <button
                    type="button"
                    onClick={() => setPartnerGateOpen(true)}
                    className="w-full min-h-[42px] rounded-xl bg-[#031628] text-white font-extrabold cursor-pointer hover:bg-slate-800"
                  >
                    {partnerAcceptedVer
                      ? `✓ Partner Agreement (v${partnerAcceptedVer}) Read & Accepted`
                      : "Read & Accept Partner Agreement (Required)"}
                  </button>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={agreedTerms}
                      onChange={(e) => setAgreedTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-emerald-600"
                    />
                    <span>
                      I agree to the{" "}
                      <Link href="/partner-terms" target="_blank" className="font-bold text-[#0F2942] underline">
                        Fisso Partner Agreement
                      </Link>{" "}
                      and{" "}
                      <Link href="/privacy" target="_blank" className="font-bold text-[#0F2942] underline">
                        Privacy Policy
                      </Link>{" "}
                      (FSSAI &amp; chilled packing compliance).
                    </span>
                  </label>
                </div>
              )}
              <PolicyReaderModal
                open={partnerGateOpen}
                docKey="partner_terms"
                mode="partner"
                version="1.0.0"
                initialLang={lang === "ta" ? "ta" : "en"}
                onClose={() => setPartnerGateOpen(false)}
                onAccepted={(receipt) => {
                  setPartnerAcceptedVer(receipt.version);
                  setAgreedTerms(true);
                  setPartnerGateOpen(false);
                }}
              />
              <button
                type="submit"
                disabled={
                  authBusy ||
                  (authMode === "signup" &&
                    (!agreedTerms || signupOtpCode.replace(/\D/g, "").length !== 6))
                }
                className="w-full min-h-[50px] rounded-2xl bg-[#0F2942] py-3 text-base font-extrabold text-white hover:bg-[#173a5c] disabled:opacity-50 cursor-pointer"
              >
                {authMode === "login"
                  ? lang === "ta"
                    ? "உள்நுழையவும்"
                    : "Sign In"
                  : lang === "ta"
                  ? "மின்னஞ்சல் சரிபார்த்து கடை உருவாக்கவும்"
                  : "Verify Email & Create Shop"}
              </button>
            </form>
          )}

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <p className="text-xs text-center text-slate-500 flex items-center justify-center gap-1.5 font-semibold">
              <Lock className="h-3.5 w-3.5 text-emerald-600" />{" "}
              {lang === "ta"
                ? "உண்மையான கடை உரிமையாளர் & ஊழியர் கணக்குகள் மட்டுமே • தனித்தனி கடை பாதுகாப்பு"
                : "Real Partner & Staff Accounts Only • Strict Shop Isolation"}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const myShop = shops.find((s) => s.id === owner.shopId) ?? shops[0];
  const myProducts = products.filter((p) => p.shopId === myShop?.id);
  const myOffers = offers.filter((o) => o.shopId === myShop?.id);
  const myOrders = orders.filter((o) => o.shopId === myShop?.id);
  const myEvents = paymentEvents.filter((e) => e.shopId === myShop?.id);
  const myDeliverySettings = deliverySettingsList.find((d) => d.shopId === myShop?.id);
  const myBookings = deliveryBookings.filter((b) => b.shopId === myShop?.id);
  const myDeliveryEvents = deliveryEvents.filter((e) => e.shopId === myShop?.id);
  const myBatches = wholesaleBatches.filter((b) => b.shopId === myShop?.id);
  const myClaims = freshnessClaims.filter((c) => c.shopId === myShop?.id);
  const myInquiries = bulkInquiries.filter((q) => q.shopId === myShop?.id);
  const isRushActive = Boolean(
    myShop?.rushModeUntil && new Date(myShop.rushModeUntil).getTime() > nowMs
  );
  const todayDateStr = new Date().toISOString().slice(0, 10);
  const newOrders = myOrders.filter((o) => o.orderStatus === "Order Received");
  const liveOrders = myOrders.filter((o) =>
    ["Cleaning & Cutting", "Sealed & Ready", "Out for Delivery"].includes(o.orderStatus)
  );
  const completedOrders = myOrders.filter((o) => o.orderStatus === "Delivered");
  const todaysOrders = myOrders.filter((o) => o.createdAt.slice(0, 10) === todayDateStr);
  const ringingOrders = newOrders.filter((o) => !silencedOrderIds.includes(o.id));
  const todaysSales = todaysOrders.reduce((s, o) => s + o.grandTotal, 0);

  const updateShopAvailability = async (
    openMode: ShopOpenMode,
    options?: { autoReopenAt?: string | null; closedReason?: string | null }
  ) => {
    if (!myShop) return;
    const prevShops = shops;
    setStatusBusy(true);
    // Optimistic UI (no localStorage fallback)
    setShops((cur) =>
      cur.map((s) =>
        s.id !== myShop.id
          ? s
          : {
              ...s,
              openMode,
              isOpen: openMode === "force_open" ? true : openMode === "force_closed" ? false : s.isOpen,
              autoReopenAt: openMode === "force_closed" ? options?.autoReopenAt ?? null : null,
              closedReason: openMode === "force_closed" ? options?.closedReason ?? null : null,
            }
      )
    );
    try {
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_shop_availability",
          shopId: myShop.id,
          openMode,
          autoReopenAt: options?.autoReopenAt ?? null,
          closedReason: options?.closedReason ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setShops(prevShops);
        toast.error(data.error || "Could not update shop availability. Reverted.");
        return;
      }
      setShops(data.shops);
      if (Array.isArray(data.shopStatusLogs)) setShopStatusLogs(data.shopStatusLogs);
      setCloseModalOpen(false);
      notifyStorefront();
      if (openMode === "force_open") {
        toast.success("Shop is now OPEN and accepting FissoFish orders.");
      } else if (openMode === "force_closed") {
        toast.success("Shop paused. Existing orders & Walk-in POS remain active.");
      } else {
        toast.success("Shop switched to Auto daily schedule (IST).");
      }
    } catch {
      setShops(prevShops);
      toast.error("Network error updating shop status. Reverted.");
    } finally {
      setStatusBusy(false);
    }
  };

  const saveOperatingHours = async (operatingHours: OperatingHours, switchToAuto: boolean) => {
    if (!myShop) return;
    setStatusBusy(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_operating_hours",
          shopId: myShop.id,
          operatingHours,
          switchToAuto,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save operating hours.");
        return;
      }
      setShops(data.shops);
      if (Array.isArray(data.shopStatusLogs)) setShopStatusLogs(data.shopStatusLogs);
      notifyStorefront();
      toast.success("Weekly operating hours saved (IST)!");
    } catch {
      toast.error("Network error saving operating hours.");
    } finally {
      setStatusBusy(false);
    }
  };

  const handleToggleRushMode = async () => {
    if (!myShop) return;
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_rush_mode",
        shopId: myShop.id,
        pause: !isRushActive,
        minutes: 30,
      }),
    });
    const data = await res.json();
    if (res.ok && Array.isArray(data.shops)) {
      setShops(data.shops);
      notifyStorefront();
      toast.info(
        !isRushActive
          ? "Rush Mode Active: Online orders paused for 30 mins."
          : "Rush Mode Resumed: Accepting live orders!"
      );
    }
  };

  const handleGenerateRazorpayLink = async (ord: MarketplaceOrder) => {
    setCreatingLinkOrderId(ord.id);
    try {
      const res = await fetch("/api/razorpay/payment-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: ord.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.info(
          data.error ||
            "Add Razorpay server secrets in Vercel/Supabase to enable Razorpay Links — use UPI QR Reminder meanwhile."
        );
        return;
      }
      if (Array.isArray(data.orders)) {
        setOrders(data.orders);
      } else if (data.order) {
        setOrders((prev) => prev.map((o) => (o.id === ord.id ? data.order : o)));
      }
      notifyStorefront();
      toast.success(`Razorpay Payment Link created for ${ord.invoiceNumber}!`);
    } catch {
      toast.error("Network error generating Razorpay link.");
    } finally {
      setCreatingLinkOrderId(null);
    }
  };

  const updateOrderStatus = async (
    orderId: string,
    orderStatus: OrderStatus,
    proof?: { handoverOtp?: string; deliveryProofNote?: string; cancellationReason?: string }
  ) => {
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_order_status",
        orderId,
        orderStatus,
        ...(proof?.handoverOtp ? { handoverOtp: proof.handoverOtp } : {}),
        ...(proof?.deliveryProofNote ? { deliveryProofNote: proof.deliveryProofNote } : {}),
        ...(proof?.cancellationReason ? { cancellationReason: proof.cancellationReason } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (data.code === "DELIVERY_PROOF_REQUIRED") {
        setOtpPromptState({ orderId, orderStatus, otp: "" });
      }
      toast.error(data.error || "Could not update order status.");
      return;
    }
    setOrders(data.orders);
    if (Array.isArray(data.deliveryBookings)) {
      setDeliveryBookings(data.deliveryBookings);
    }
    if (Array.isArray(data.deliveryEvents)) {
      setDeliveryEvents(data.deliveryEvents);
    }
    notifyStorefront();
    toast.success(
      data.autoBookedBooking
        ? `Order moved to "${orderStatus}" & rider auto-dispatched!`
        : `Order moved to "${orderStatus}"`
    );
  };

  const generateWalkInPosBill = async () => {
    if (!myShop || !posProductId) return;
    if (posCustomerName.trim().length < 2) {
      toast.error("Please enter customer full name for walk-in billing.");
      return;
    }
    const cleanDigits = extractIndian10Digits(posPhone);
    if (!cleanDigits) {
      toast.error("Please enter a valid 10-digit mobile / WhatsApp number.");
      return;
    }
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_order",
        shopId: myShop.id,
        orderType: "Walk-In",
        customerName: posCustomerName.trim(),
        customerPhone: cleanDigits,
        paymentMethod: "UPI_QR",
        isWalkIn: true,
        items: [{ productId: posProductId, cutStyle: posCutStyle, weightGrams: posWeightGrams }],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not create walk-in bill.");
      return;
    }
    setOrders((prev) => [data.order, ...prev]);
    setInvoiceOrder(data.order);
    notifyStorefront();
    toast.success(`Walk-in bill ${data.order.invoiceNumber} created!`);
  };

  const updateProduct = async (
    productId: string,
    patch: Partial<Pick<MarketplaceProduct, "pricePerKg" | "stockGrams" | "inStock" | "caughtToday">>
  ) => {
    setActionError(null);
    setSavingProductId(productId);
    try {
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_product", productId, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.error ||
          "Could not save change. Please check your internet connection and tap Save again.";
        setActionError(msg);
        toast.error(msg);
        return;
      }
      setProducts(data.products);
      if (typeof patch.pricePerKg === "number") {
        setDraftPrices((prev) => ({ ...prev, [productId]: String(patch.pricePerKg) }));
      }
      notifyStorefront();
      toast.success("Saved! Customers see the updated rate & stock now.");
    } catch {
      const msg = "Network error while saving. Check mobile data / Wi-Fi and tap Save again.";
      setActionError(msg);
      toast.error(msg);
    } finally {
      setSavingProductId(null);
    }
  };

  const saveTodayPrice = async (p: MarketplaceProduct) => {
    const raw = Number(draftPrices[p.id] ?? p.pricePerKg);
    if (!Number.isFinite(raw) || raw < 50) {
      const msg = `Price for ${p.name} must be at least ₹50 per kg.`;
      setActionError(msg);
      toast.error(msg);
      return;
    }
    await updateProduct(p.id, { pricePerKg: Math.round(raw) });
  };

  const handleDuplicateProduct = async (productId: string) => {
    if (!myShop) return;
    setActionError(null);
    setSavingProductId(productId);
    try {
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "duplicate_product", shopId: myShop.id, productId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Could not duplicate item. Try again.");
        return;
      }
      setProducts(data.products);
      if (data.product) {
        setDraftPrices((prev) => ({
          ...prev,
          [data.product.id]: String(data.product.pricePerKg),
        }));
      }
      notifyStorefront();
      toast.success("Item duplicated! You can now edit its name or price.");
    } catch {
      setActionError("Network error while duplicating item. Check internet and try again.");
    } finally {
      setSavingProductId(null);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!myShop) return;
    setActionError(null);
    setSavingProductId(productId);
    try {
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_product", shopId: myShop.id, productId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Could not delete item. Try again.");
        return;
      }
      setProducts(data.products);
      setConfirmDeleteId(null);
      notifyStorefront();
      toast.success("Item removed from your shop.");
    } catch {
      setActionError("Network error deleting item. Please check connection and retry.");
    } finally {
      setSavingProductId(null);
    }
  };

  const handleBulkPriceUpdate = async (deltaOverride?: number) => {
    if (!myShop) return;
    const delta = typeof deltaOverride === "number" ? deltaOverride : Number(bulkDelta);
    if (!Number.isFinite(delta) || delta === 0) {
      setActionError("Enter a non-zero rupee amount (e.g., +20 or -20) for bulk update.");
      return;
    }
    setActionError(null);
    setBulkBusy(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "bulk_update_prices",
          shopId: myShop.id,
          deltaPerKg: Math.round(delta),
          ...(bulkCategory !== "ALL" ? { waterType: bulkCategory } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Bulk price update failed. Try again.");
        return;
      }
      setProducts(data.products);
      setDraftPrices((prev) => {
        const next = { ...prev };
        for (const p of data.products as MarketplaceProduct[]) {
          if (p.shopId === myShop.id) next[p.id] = String(p.pricePerKg);
        }
        return next;
      });
      notifyStorefront();
      toast.success(`Updated ${data.updatedCount} items by ${delta > 0 ? "+" : ""}₹${delta}/kg!`);
    } catch {
      setActionError("Network error updating prices. Check connection and try again.");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myShop) return;
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_offer",
        shopId: myShop.id,
        title: offerTitle,
        subtitle: offerSubtitle,
        couponCode: offerCode,
        discountType: offerType,
        discountValue: Number(offerValue) || 10,
        minBillAmount: Number(offerMinBill) || 0,
        timeWindow: offerWindow,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setOffers(data.offers);
      notifyStorefront();
      toast.success("Offer created and live on storefront!");
    }
  };

  const toggleOffer = async (offerId: string) => {
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_offer", offerId }),
    });
    const data = await res.json();
    if (res.ok) {
      setOffers(data.offers);
      notifyStorefront();
    }
  };

  const deleteOffer = async (offerId: string) => {
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_offer", offerId }),
    });
    const data = await res.json();
    if (res.ok) {
      setOffers(data.offers);
      notifyStorefront();
      toast.info("Offer deleted.");
    }
  };

  const saveShopCustomizer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myShop) return;
    const effectiveLat = "lat" in customDraft ? customDraft.lat : myShop.lat;
    const effectiveLng = "lng" in customDraft ? customDraft.lng : myShop.lng;
    if (!hasValidCoords(effectiveLat, effectiveLng)) {
      toast.error("Please pin and confirm your exact shop location before saving.");
      document.getElementById("settings-location-picker")?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_shop",
        shopId: myShop.id,
        ...customDraft,
        lat: Number(effectiveLat),
        lng: Number(effectiveLng),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Could not save shop location & details. Please check all fields.");
      return;
    }
    const nextShops = (data.shops || []) as MarketplaceShop[];
    setShops(nextShops);
    const savedShop = nextShops.find((s) => s.id === myShop.id);
    if (savedShop) {
      setCustomDraft(savedShop);
      toast.success(
        `Shop saved! Pin: ${savedShop.lat.toFixed(5)}, ${savedShop.lng.toFixed(5)}`
      );
    } else {
      toast.success("Shop branding, location & delivery rules saved live!");
    }
    notifyStorefront();
  };

  const posterProd = myProducts.find((p) => p.id === posterProductId) ?? myProducts[0];
  const posterThemeCfg = POSTER_THEMES[posterTemplate];

  const downloadPosterPng = async () => {
    if (!myShop || !posterProd) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
      grad.addColorStop(0, posterThemeCfg.hexBg);
      grad.addColorStop(1, "#0B1B2E");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1350);

      const img = await new Promise<HTMLImageElement>((res, rej) => {
        const i = new window.Image();
        i.crossOrigin = "anonymous";
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = posterProd.imageUrl;
      });

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(64, 180, 952, 560, 36);
      ctx.clip();
      const s = Math.max(952 / img.width, 560 / img.height);
      ctx.drawImage(img, 64 + (952 - img.width * s) / 2, 180 + (560 - img.height * s) / 2, img.width * s, img.height * s);
      ctx.restore();

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 38px sans-serif";
      ctx.fillText(myShop.name.toUpperCase(), 64, 106);

      ctx.fillStyle = posterThemeCfg.hexAccent;
      ctx.font = "800 54px sans-serif";
      ctx.fillText(posterHeadline.slice(0, 28), 64, 835);

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 44px sans-serif";
      ctx.fillText(`${posterProd.name} • ₹${posterPrice}/kg`, 64, 920);

      ctx.fillStyle = "#E2E8F0";
      ctx.font = "600 28px sans-serif";
      ctx.fillText(`${posterValidity}  •  Order on WhatsApp: ${myShop.phone}`, 64, 1005);

      ctx.fillStyle = "#94A3B8";
      ctx.font = "500 24px sans-serif";
      ctx.fillText(myShop.address, 64, 1260);

      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = `fisso-poster-${myShop.slug}.png`;
      link.click();
      toast.success("Offer Poster PNG downloaded!");
    } catch {
      toast.error("Could not export PNG.");
    }
  };

  const t = OWNER_TEXT[lang];
  const pendingVerifyCount = myOrders.filter(
    (o) =>
      o.paymentStatus === "PENDING_VERIFICATION" ||
      o.paymentStatus === "PENDING VERIFICATION"
  ).length;
  const filteredProducts = myProducts.filter((p) => {
    const pCat: ItemCategory = p.itemCategory || "fish";
    if (ownerCatFilter !== "all" && pCat !== ownerCatFilter) return false;
    const q = itemSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.tamilName.toLowerCase().includes(q) ||
      p.waterType.toLowerCase().includes(q) ||
      pCat.includes(q)
    );
  });

  const totalRevenue = myOrders.reduce((sum, o) => sum + Number(o.grandTotal || 0), 0);
  const inStockProductsCount = myProducts.filter((p) => p.inStock && p.stockGrams > 0).length;
  const lowStockProductsCount = myProducts.filter(
    (p) => !p.inStock || p.stockGrams <= 2000
  ).length;
  const pendingDeleteProduct = confirmDeleteId
    ? myProducts.find((p) => p.id === confirmDeleteId) ?? null
    : null;

  const sidebarGroups: Array<{
    group: string;
    items: Array<{
      id: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      active: boolean;
      badge?: number;
      badgeTone?: "default" | "warn";
      onClick: () => void;
    }>;
  }> = [
    {
      group: lang === "ta" ? "முதன்மை" : "Overview",
      items: [
        {
          id: "dashboard",
          label: t.navToday,
          icon: CalendarCheck2,
          active: tab === "today",
          onClick: () => setTab("today"),
        },
        {
          id: "products",
          label: t.navItems,
          icon: Fish,
          active: tab === "items",
          badge: lowStockProductsCount > 0 ? lowStockProductsCount : myProducts.length,
          badgeTone: lowStockProductsCount > 0 ? "warn" : "default",
          onClick: () => setTab("items"),
        },
        {
          id: "orders",
          label: t.navOrders,
          icon: Package,
          active: tab === "orders" && ["new", "live", "completed"].includes(ordersSub),
          badge: myOrders.filter((o) => o.orderStatus === "Order Received").length || myOrders.length,
          onClick: () => {
            setTab("orders");
            setOrdersSub("new");
          },
        },
        {
          id: "customers",
          label: lang === "ta" ? "வாடிக்கையாளர்கள்" : "Customers",
          icon: Users,
          active: tab === "orders" && ordersSub === "repeats",
          onClick: () => {
            setTab("orders");
            setOrdersSub("repeats");
          },
        },
      ],
    },
    {
      group: lang === "ta" ? "அறிக்கைகள் & பில்" : "Reports & Billing",
      items: [
        {
          id: "reports",
          label: lang === "ta" ? "விற்பனை அறிக்கை" : "Sales Reports",
          icon: BarChart3,
          active: tab === "orders" && (ordersSub === "daily_monthly" || ordersSub === "analytics"),
          onClick: () => {
            setTab("orders");
            setOrdersSub("daily_monthly");
          },
        },
        {
          id: "bills",
          label: t.navBills,
          icon: Receipt,
          active: tab === "bills",
          onClick: () => setTab("bills"),
        },
        {
          id: "payments",
          label: lang === "ta" ? "கட்டண சரிபார்ப்பு" : "Payments",
          icon: Wallet,
          active: tab === "orders" && ordersSub === "verify",
          onClick: () => {
            setTab("orders");
            setOrdersSub("verify");
          },
        },
      ],
    },
    {
      group: lang === "ta" ? "கடை & அமைப்புகள்" : "Shop & Settings",
      items: [
        {
          id: "profile",
          label: lang === "ta" ? "கடை விவரம்" : "Shop Profile",
          icon: Store,
          active: tab === "shop" && (shopSub === "location" || shopSub === "hours" || shopSub === "slots"),
          onClick: () => {
            setTab("shop");
            setShopSub("location");
          },
        },
        {
          id: "offers",
          label: lang === "ta" ? "சலுகை & விளம்பரம்" : "Offers & Ads",
          icon: Tag,
          active: tab === "shop" && (shopSub === "offers" || shopSub === "poster" || shopSub === "ads"),
          onClick: () => {
            setTab("shop");
            setShopSub("offers");
          },
        },
        {
          id: "settings",
          label: lang === "ta" ? "செய்திகள் & அமைப்பு" : "Settings & Alerts",
          icon: Settings,
          active: tab === "shop" && (shopSub === "payments" || shopSub === "team" || shopSub === "messaging" || shopSub === "seo"),
          onClick: () => {
            setTab("shop");
            setShopSub("messaging");
          },
        },
      ],
    },
  ];

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F2942] overflow-x-hidden">
      {/* Desktop Collapsible SaaS Sidebar */}
      <aside
        aria-label="Shop Owner Sidebar"
        className={`hidden lg:flex shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 sticky top-0 h-screen ${
          sidebarCollapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <div
          className={`flex items-center border-b border-slate-200 py-4 ${
            sidebarCollapsed ? "justify-center px-2" : "justify-between gap-2 px-4"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-[#031628] ring-2 ring-emerald-400/60">
              <Image src="/icons/partner-logo.webp" alt="Fisso Partner" fill sizes="40px" className="object-cover" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="font-display text-sm font-extrabold text-[#0F2942] truncate">
                  {myShop?.name ?? "Fisso Partner"}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Shop Manager
                </p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={togglePartnerSidebar}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav aria-label="Owner Primary Navigation" className="flex-1 overflow-y-auto p-3 space-y-5">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={togglePartnerSidebar}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="flex min-h-[42px] w-full items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
          {sidebarGroups.map((section) => (
            <div key={section.group} className="space-y-1">
              {!sidebarCollapsed && (
                <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {section.group}
                </p>
              )}
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    title={sidebarCollapsed ? item.label : undefined}
                    aria-label={sidebarCollapsed ? item.label : undefined}
                    className={`relative flex min-h-[42px] w-full items-center rounded-xl py-2 text-sm font-bold transition-colors cursor-pointer ${
                      sidebarCollapsed ? "justify-center px-2" : "justify-between gap-2.5 px-3"
                    } ${
                      item.active
                        ? "bg-[#0F2942] text-white shadow-xs"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span className={`flex items-center min-w-0 ${sidebarCollapsed ? "justify-center" : "gap-2.5"}`}>
                      <Icon className={`h-4 w-4 shrink-0 ${item.active ? "text-amber-300" : "text-slate-500"}`} />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span
                        className={`rounded-full text-[10px] font-mono font-extrabold ${
                          sidebarCollapsed
                            ? "absolute right-1 top-1 px-1 leading-tight"
                            : "px-2 py-0.5"
                        } ${
                          item.badgeTone === "warn"
                            ? "bg-amber-500 text-white"
                            : item.active
                            ? "bg-[#C2410C] text-white"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3 space-y-2">
          {!sidebarCollapsed && (
            <div className="rounded-xl bg-slate-50 px-3 py-2.5">
              <p className="truncate text-xs font-extrabold text-[#0F2942]">{owner.name}</p>
              <p className="truncate text-[11px] text-slate-500">{owner.role || "OWNER"}</p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={sidebarCollapsed ? t.signOut : undefined}
            aria-label={t.signOut}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-slate-100 text-xs font-bold text-[#0F2942] hover:bg-rose-100 hover:text-rose-800 cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>{t.signOut}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Out Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 flex w-72 flex-col bg-white border-r border-slate-200 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
              <span className="font-display text-sm font-extrabold text-[#0F2942] truncate">
                {myShop?.name ?? "Fisso Partner"}
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-5">
              {sidebarGroups.map((section) => (
                <div key={section.group} className="space-y-1">
                  <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {section.group}
                  </p>
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          item.onClick();
                          setMobileNavOpen(false);
                        }}
                        className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-bold cursor-pointer ${
                          item.active ? "bg-[#0F2942] text-white" : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0 pb-28 lg:pb-12">
      {/* Large High-Contrast Owner Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-100 ring-1 ring-slate-200 cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative h-10 w-10 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-2xl bg-[#031628] ring-2 ring-emerald-400/60 shadow-sm lg:hidden">
              <Image src="/icons/partner-logo.webp" alt="Fisso Partner" fill sizes="48px" className="object-cover" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#0F2942] truncate">
                {myShop?.name ?? t.portalTitle}
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 truncate">
                {owner.name} • {owner.role || "OWNER"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ThemeToggle />
            <NotificationBell role="shop_owner" theme={dashTheme} />
            {/* Swiggy Partner–Style Prominent Shop OPEN / CLOSED Switch */}
            <ShopStatusHeaderSwitch
              shop={myShop}
              busy={statusBusy}
              nowMs={nowMs}
              onToggleOpen={() => void updateShopAvailability("force_open")}
              onRequestClose={() => setCloseModalOpen(true)}
            />

            {/* Large Language Switch */}
            <button
              type="button"
              onClick={() => toggleLanguage(lang === "en" ? "ta" : "en")}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#0F2942] px-4 py-2 text-base font-extrabold text-white shadow-xs hover:bg-[#1a3b5c] cursor-pointer"
              aria-label={lang === "en" ? "தமிழ் — Switch to Tamil" : "English — Switch to English"}
            >
              <Languages className="h-5 w-5 text-[#C2410C]" />
              {lang === "en" ? "தமிழ்" : "English"}
            </button>

            <button
              type="button"
              onClick={() => void handleToggleRushMode()}
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2 text-base font-extrabold ring-1 cursor-pointer ${
                isRushActive
                  ? "bg-rose-600 text-white ring-rose-700"
                  : "bg-amber-50 text-amber-900 ring-amber-300 hover:bg-amber-100"
              }`}
            >
              {isRushActive ? <PlayCircle className="h-5 w-5" /> : <PauseCircle className="h-5 w-5" />}
              <span className="hidden sm:inline">{isRushActive ? t.rushPauseOn : t.rushPauseOff}</span>
            </button>

            <a
              href="tel:+919363228912"
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl bg-emerald-50 px-3.5 py-2 text-base font-extrabold text-emerald-900 ring-1 ring-emerald-300 hover:bg-emerald-100"
              aria-label="Call FissoFish Support Helpline"
            >
              <Phone className="h-5 w-5 text-emerald-700" />
              <span className="hidden md:inline">{t.helpCallBtn}</span>
            </a>

            <Link
              href={myShop ? `/s/${myShop.slug}` : "/"}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-orange-50 px-4 py-2 text-base font-extrabold text-[#C25400] ring-1 ring-[#FC8019]/40"
            >
              <ExternalLink className="h-5 w-5" />
              <span className="hidden md:inline">{t.viewStore}</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-slate-100 px-4 py-2 text-base font-extrabold text-[#0F2942] hover:bg-slate-200 cursor-pointer"
            >
              <LogOut className="h-5 w-5" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 space-y-6">
        <ShopPausedBanner
          shop={myShop}
          busy={statusBusy}
          nowMs={nowMs}
          onReopen={() => void updateShopAvailability("force_open")}
          onSwitchAuto={() => void updateShopAvailability("auto")}
        />
        {/* PERSISTENT RINGING NEW ORDER ALERT BANNER (STAYS UNTIL ACCEPTED OR SILENCED) */}
        {ringingOrders.length > 0 && (
          <div
            role="alert"
            className="rounded-3xl bg-gradient-to-r from-rose-600 via-[#FC8019] to-rose-600 p-4 sm:p-5 text-white shadow-xl ring-4 ring-amber-300 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                  <BellRing className="h-7 w-7 text-white" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-lg sm:text-xl font-extrabold">
                    {ringingOrders.length} NEW ORDER{ringingOrders.length > 1 ? "S" : ""} — RINGING!
                  </p>
                  <p className="text-sm sm:text-base font-bold text-white/95 truncate">
                    {ringingOrders[0].customerName} • ₹{ringingOrders[0].grandTotal} •{" "}
                    {ringingOrders[0].items.map((i) => i.name).join(", ")}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = ringingOrders[0];
                    setTab("orders");
                    setOrdersSub("live");
                    void updateOrderStatus(target.id, "Cleaning & Cutting");
                  }}
                  className="min-h-[50px] rounded-2xl bg-[#16A34A] px-5 py-2.5 text-base font-extrabold text-white shadow-lg ring-2 ring-white cursor-pointer"
                >
                  ACCEPT ORDER ✓
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSilencedOrderIds((prev) => [
                      ...prev,
                      ...ringingOrders.map((o) => o.id),
                    ])
                  }
                  className="min-h-[50px] rounded-2xl bg-white/20 px-4 py-2.5 text-sm font-extrabold text-white ring-1 ring-white/40 cursor-pointer"
                >
                  Silence Sound
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Global Actionable Error Banner */}
        {actionError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-rose-50 p-4 ring-2 ring-rose-300 text-rose-950"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-6 w-6 text-rose-700 shrink-0 mt-0.5" />
              <p className="text-base sm:text-lg font-extrabold">{actionError}</p>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="min-h-[48px] rounded-xl bg-white px-4 py-2 text-base font-extrabold text-rose-800 ring-1 ring-rose-300 cursor-pointer"
            >
              OK
            </button>
          </div>
        )}

        {/* Desktop SaaS navigation lives in the collapsible left sidebar */}
        <PartnerSubscriptionAndOfferBanners
          itemCount={myProducts.length}
          onAddFishClick={() => setAddModalOpen(true)}
        />

        {/* ============================================================
            TAB 1: TODAY — BIG DAILY PRICE, AVAILABLE & SOLD OUT CONTROLS
           ============================================================ */}
        {tab === "today" && (
          <div className="space-y-5">
            {myShop && (
              <PartnerOverviewAndOnboarding
                shopName={myShop.name}
                onAddProduct={() => {
                  setEditingProduct(null);
                  setAddModalOpen(true);
                }}
                onNavigate={(nextTab, sub) => {
                  setTab(nextTab);
                  if (nextTab === "orders" && sub) setOrdersSub(sub as OrdersSubTab);
                  if (nextTab === "shop" && sub) setShopSub(sub as ShopSubTab);
                }}
              />
            )}
            {myShop && (
              <PartnerBusinessAssistant shop={myShop} products={myProducts} />
            )}

            {/* SaaS 4-KPI Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-3xl bg-white p-4 sm:p-5 ring-2 ring-slate-200 shadow-xs">
                <p className="text-xs sm:text-sm font-bold text-slate-600">{t.todaysSales}</p>
                <p className="mt-1 font-mono text-2xl sm:text-3xl font-extrabold text-[#0F2942]">
                  ₹{todaysSales.toLocaleString("en-IN")}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Total Revenue: ₹{totalRevenue.toLocaleString("en-IN")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab("orders")}
                className="rounded-3xl bg-white p-4 sm:p-5 ring-2 ring-slate-200 shadow-xs text-left hover:ring-[#FC8019] cursor-pointer"
              >
                <p className="text-xs sm:text-sm font-bold text-slate-600">{t.activeOrders}</p>
                <p className="mt-1 font-mono text-2xl sm:text-3xl font-extrabold text-[#C2410C]">
                  {myOrders.length}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  New: {myOrders.filter((o) => o.orderStatus === "Order Received").length}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setTab("items")}
                className="rounded-3xl bg-white p-4 sm:p-5 ring-2 ring-slate-200 shadow-xs text-left hover:ring-emerald-500 cursor-pointer"
              >
                <p className="text-xs sm:text-sm font-bold text-slate-600">
                  {lang === "ta" ? "கையிருப்பு பொருட்கள்" : "Products In Stock"}
                </p>
                <p className="mt-1 font-mono text-2xl sm:text-3xl font-extrabold text-[#16A34A]">
                  {inStockProductsCount}/{myProducts.length}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  {lang === "ta" ? "செயலில் உள்ளவை" : "Active catalog items"}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setTab("items")}
                className={`rounded-3xl bg-white p-4 sm:p-5 ring-2 shadow-xs text-left cursor-pointer ${
                  lowStockProductsCount > 0 ? "ring-amber-400" : "ring-slate-200"
                }`}
              >
                <p className="text-xs sm:text-sm font-bold text-slate-600 flex items-center gap-1.5">
                  {lowStockProductsCount > 0 && (
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  )}
                  {lang === "ta" ? "குறைந்த / தீர்ந்த ஸ்டாக்" : "Low / Out of Stock"}
                </p>
                <p
                  className={`mt-1 font-mono text-2xl sm:text-3xl font-extrabold ${
                    lowStockProductsCount > 0 ? "text-amber-600" : "text-[#0F2942]"
                  }`}
                >
                  {lowStockProductsCount}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  {lowStockProductsCount > 0
                    ? lang === "ta"
                      ? "உடனடியாக சரிபார்க்கவும்"
                      : "Needs stock update"
                    : lang === "ta"
                    ? "எல்லாம் தயார்"
                    : "All items stocked"}
                </p>
              </button>
            </div>

            {/* Today Rates Header + Search */}
            <div className="rounded-3xl bg-white p-4 sm:p-5 ring-2 ring-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2942]">
                    {t.todayRateHeading}
                  </h2>
                  <p className="text-lg text-slate-700 mt-1">{t.todayRateHelp}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setAddModalOpen(true);
                  }}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#C2410C] px-5 py-3 text-lg font-extrabold text-white hover:bg-[#9A3412] cursor-pointer"
                >
                  <Plus className="h-5 w-5" /> {t.addItemBtn}
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {(["all", ...ALL_ITEM_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setOwnerCatFilter(cat)}
                    className={`min-h-[42px] rounded-full px-3.5 text-sm font-extrabold cursor-pointer ${
                      ownerCatFilter === cat
                        ? "bg-[#0F2942] text-white"
                        : "bg-slate-100 text-[#0F2942]"
                    }`}
                  >
                    {cat === "all"
                      ? lang === "ta"
                        ? "அனைத்தும்"
                        : "All"
                      : `${ITEM_CATEGORY_META[cat].emoji} ${lang === "ta" ? ITEM_CATEGORY_META[cat].labelTa : ITEM_CATEGORY_META[cat].labelEn.split(" ")[0]}`}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="absolute left-4 top-4 h-5 w-5 text-slate-500" />
                <input
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder={t.searchItemsPlaceholder}
                  className="w-full min-h-[54px] rounded-2xl bg-slate-50 pl-12 pr-4 py-3 text-lg font-semibold text-[#0F2942] ring-1 ring-slate-300"
                />
              </div>
            </div>

            {/* Large Daily Price & Stock Cards */}
            <div className="grid gap-4 md:grid-cols-2">
              {filteredProducts.map((p) => {
                const draftVal = draftPrices[p.id] ?? String(p.pricePerKg);
                const busy = savingProductId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`min-w-0 overflow-hidden rounded-3xl bg-white p-4 sm:p-5 ring-2 shadow-xs space-y-4 ${
                      p.inStock ? "ring-slate-200" : "ring-rose-300 bg-rose-50/30"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl ring-2 ring-slate-200">
                        <Image src={p.imageUrl} alt={p.name} fill unoptimized={isApiMediaUrl(p.imageUrl)} className="object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-sm font-extrabold text-[#0F2942]">
                          {p.waterType}
                        </span>
                        <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2942] mt-1 truncate">
                          {p.name}
                        </h3>
                        <p className="text-lg font-bold text-slate-700 truncate">{p.tamilName}</p>
                      </div>
                    </div>

                    {/* Large Numeric Price Input + Big Save Button */}
                    <div className="min-w-0">
                      <label
                        htmlFor={`today-price-${p.id}`}
                        className="block text-lg font-extrabold text-[#0F2942] mb-1.5"
                      >
                        {t.pricePerKg}
                      </label>
                      <div className="flex items-stretch gap-2 min-w-0">
                        <div className="relative flex-1 min-w-0">
                          <span className="absolute left-3.5 top-3.5 text-xl font-extrabold text-slate-500">
                            ₹
                          </span>
                          <input
                            id={`today-price-${p.id}`}
                            type="number"
                            inputMode="numeric"
                            min={50}
                            value={draftVal}
                            onChange={(e) =>
                              setDraftPrices((prev) => ({ ...prev, [p.id]: e.target.value }))
                            }
                            aria-label={`Price per kg for ${p.name}`}
                            className="w-full min-w-0 min-h-[54px] rounded-2xl bg-slate-50 pl-9 pr-3 py-2.5 font-mono text-2xl font-extrabold text-[#0F2942] ring-2 ring-slate-300 focus:ring-[#FC8019]"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void saveTodayPrice(p)}
                          className="min-h-[54px] rounded-2xl bg-[#0F2942] px-4 sm:px-6 py-3 text-lg font-extrabold text-white hover:bg-[#1a3b5c] disabled:opacity-60 cursor-pointer shrink-0"
                        >
                          {busy ? "..." : t.savePrice}
                        </button>
                      </div>
                      <ProductSlotPricingEditor product={p} onSaved={(next) => setProducts(next)} />
                    </div>

                    {/* Two Unmistakable Available / Sold Out Toggle Buttons */}
                    <div className="grid grid-cols-2 gap-2.5 min-w-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void updateProduct(p.id, { inStock: true })}
                        className={`flex min-h-[54px] min-w-0 items-center justify-center gap-1.5 rounded-2xl px-2.5 sm:px-4 py-3 text-base sm:text-lg font-extrabold cursor-pointer transition ${
                          p.inStock
                            ? "bg-[#16A34A] text-white shadow-sm"
                            : "bg-slate-100 text-[#0F2942] ring-2 ring-slate-300 hover:bg-emerald-50"
                        }`}
                      >
                        <CheckCircle2 className="h-5 w-5 shrink-0" />
                        <span className="truncate">{t.available}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void updateProduct(p.id, { inStock: false })}
                        className={`flex min-h-[54px] min-w-0 items-center justify-center gap-1.5 rounded-2xl px-2.5 sm:px-4 py-3 text-base sm:text-lg font-extrabold cursor-pointer transition ${
                          !p.inStock
                            ? "bg-rose-600 text-white shadow-sm"
                            : "bg-slate-100 text-[#0F2942] ring-2 ring-slate-300 hover:bg-rose-50"
                        }`}
                      >
                        <XCircle className="h-5 w-5 shrink-0" />
                        <span className="truncate">{t.soldOut}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 2: ITEMS — ADD FROM LIBRARY / CUSTOM FISH, EDIT, DUPLICATE, BULK
           ============================================================ */}
        {tab === "items" && (
          <div className="space-y-5">
            <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2942]">
                    {t.navItems} ({myProducts.length})
                  </h2>
                  <p className="text-base sm:text-lg text-slate-700">
                    Add from Fisso library or upload your own fish photo.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setAddModalOpen(true);
                    }}
                    className="flex-1 sm:flex-initial inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#C2410C] px-6 py-3 text-lg font-extrabold text-white shadow-sm hover:bg-[#9A3412] cursor-pointer"
                  >
                    <Plus className="h-5 w-5" /> {t.addItemBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkOpen((v) => !v)}
                    className="flex-1 sm:flex-initial inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#0F2942] px-5 py-3 text-lg font-extrabold text-white hover:bg-[#1a3b5c] cursor-pointer"
                  >
                    <Tag className="h-5 w-5 text-[#C2410C]" /> {t.bulkPriceBtn}
                  </button>
                </div>
              </div>
              {myProducts.length > 0 && (
                <PartnerProductVariantEditor products={myProducts} />
              )}

              {/* Bulk Price Update Panel */}
              {bulkOpen && (
                <div className="rounded-2xl bg-slate-50 p-4 ring-2 ring-[#0F2942]/20 space-y-4">
                  <h3 className="font-display text-lg font-extrabold text-[#0F2942]">
                    Change Many Fish Prices at Once
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-base font-bold text-[#0F2942] mb-1">
                        Which Fish?
                      </label>
                      <select
                        value={bulkCategory}
                        onChange={(e) => setBulkCategory(e.target.value as "ALL" | WaterType)}
                        className="w-full min-h-[52px] rounded-xl bg-white px-3.5 py-2 text-lg font-bold text-[#0F2942] ring-1 ring-slate-300"
                      >
                        <option value="ALL">All Fish</option>
                        <option value="DAM FISH">Dam Fish Only</option>
                        <option value="SEA FISH">Sea Fish Only</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-base font-bold text-[#0F2942] mb-1">
                        Increase / Decrease (₹/kg)
                      </label>
                      <input
                        type="number"
                        value={bulkDelta}
                        onChange={(e) => setBulkDelta(e.target.value)}
                        placeholder="+20 or -20"
                        className="w-full min-h-[52px] rounded-xl bg-white px-3.5 py-2 font-mono text-xl font-extrabold text-[#0F2942] ring-1 ring-slate-300"
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleBulkPriceUpdate()}
                        className="flex-1 min-h-[52px] rounded-xl bg-[#16A34A] px-4 py-2 text-lg font-extrabold text-white cursor-pointer"
                      >
                        {bulkBusy ? "Updating..." : "Apply All"}
                      </button>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleBulkPriceUpdate(-20)}
                        className="min-h-[52px] rounded-xl bg-amber-100 px-3 py-2 text-base font-extrabold text-amber-950 ring-1 ring-amber-300 cursor-pointer"
                      >
                        -₹20
                      </button>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleBulkPriceUpdate(20)}
                        className="min-h-[52px] rounded-xl bg-emerald-100 px-3 py-2 text-base font-extrabold text-emerald-950 ring-1 ring-emerald-300 cursor-pointer"
                      >
                        +₹20
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="relative">
                <Search className="absolute left-4 top-4 h-5 w-5 text-slate-500" />
                <input
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder={t.searchItemsPlaceholder}
                  className="w-full min-h-[54px] rounded-2xl bg-slate-50 pl-12 pr-4 py-3 text-lg font-semibold text-[#0F2942] ring-1 ring-slate-300"
                />
              </div>
            </div>

            {myShop && (
              <OwnerLiveStockAndRateCardPanel
                shop={myShop}
                products={myProducts}
                lang={lang}
                onProductsChanged={() => void loadMarketplace(myShop.id)}
              />
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {filteredProducts.map((p) => {
                const busy = savingProductId === p.id;
                return (
                  <div
                    key={p.id}
                    className="min-w-0 overflow-hidden rounded-3xl bg-white p-4 sm:p-5 ring-2 ring-slate-200 shadow-xs space-y-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-2xl ring-2 ring-slate-200">
                        <Image src={p.imageUrl} alt={p.name} fill unoptimized={isApiMediaUrl(p.imageUrl)} className="object-cover" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-slate-100 px-3 py-0.5 text-sm font-extrabold text-[#0F2942]">
                            {p.waterType}
                          </span>
                          <span
                            className={`rounded-full px-3 py-0.5 text-sm font-extrabold ${
                              p.inStock
                                ? "bg-emerald-50 text-[#16A34A]"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {p.inStock ? t.available : t.soldOut}
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-extrabold text-[#0F2942] truncate">
                          {p.name}
                        </h3>
                        <p className="text-lg font-bold text-slate-700 truncate">{p.tamilName}</p>
                        <p className="font-mono text-lg font-extrabold text-[#C2410C]">
                          ₹{p.pricePerKg}/kg • {(p.stockGrams / 1000).toFixed(1)} kg
                        </p>
                      </div>
                    </div>

                    {p.libraryApprovalStatus === "PENDING" && (
                      <div className="rounded-xl bg-amber-50 px-3.5 py-2 text-base font-bold text-amber-950 ring-1 ring-amber-300">
                        {t.pendingApprovalBadge}
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 min-w-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEditingProduct(p);
                          setAddModalOpen(true);
                        }}
                        className="flex min-h-[50px] min-w-0 items-center justify-center gap-1 rounded-2xl bg-slate-100 px-2 py-2.5 text-sm sm:text-base font-extrabold text-[#0F2942] ring-1 ring-slate-300 hover:bg-slate-200 cursor-pointer"
                      >
                        <Edit3 className="h-4 w-4 shrink-0" />
                        <span className="truncate">{t.editBtn}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDuplicateProduct(p.id)}
                        className="flex min-h-[50px] min-w-0 items-center justify-center gap-1 rounded-2xl bg-blue-50 px-2 py-2.5 text-sm sm:text-base font-extrabold text-blue-900 ring-1 ring-blue-200 hover:bg-blue-100 cursor-pointer"
                      >
                        <Copy className="h-4 w-4 shrink-0" />
                        <span className="truncate">{t.duplicateBtn}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDeleteId(p.id)}
                        className="flex min-h-[50px] min-w-0 items-center justify-center gap-1 rounded-2xl bg-rose-50 px-2 py-2.5 text-sm sm:text-base font-extrabold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4 shrink-0" />
                        <span className="truncate">{t.deleteBtn}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 3: ORDERS (WITH SUB-TOOLS FOR VERIFY / DISPATCH / PROFIT)
           ============================================================ */}
        {tab === "orders" && (
          <div className="space-y-5">
            {/* Sub-View Switcher inside Orders */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "new", label: `New (${newOrders.length})`, icon: BellRing },
                    { id: "live", label: `Live (${liveOrders.length})`, icon: Package },
                    { id: "completed", label: `Completed (${completedOrders.length})`, icon: CheckCircle2 },
                    { id: "analytics", label: "Analytics", icon: TrendingUp },
                    { id: "daily_monthly", label: "Daily / Monthly", icon: CalendarDays },
                    { id: "repeats", label: "Repeat Customers", icon: Repeat },
                    { id: "verify", label: `Verify (${pendingVerifyCount})`, icon: ShieldCheck },
                    { id: "delivery", label: "Delivery", icon: Truck },
                    { id: "profit", label: "Profit", icon: TrendingUp },
                    { id: "leads", label: `Leads (${myInquiries.length + myClaims.length})`, icon: ChefHat },
                  ] as const
                ).map((sub) => {
                  const Icon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setOrdersSub(sub.id)}
                      className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2 text-base font-extrabold cursor-pointer ${
                        ordersSub === sub.id
                          ? "bg-[#0F2942] text-white"
                          : "bg-white text-[#0F2942] ring-1 ring-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <Icon className="h-4 w-4 text-[#C2410C]" />
                      {sub.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void requestAlertsPermission()}
                  className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2 text-sm sm:text-base font-extrabold ring-1 cursor-pointer ${
                    notifPermission === "granted" && audioDingOn
                      ? "bg-emerald-50 text-emerald-800 ring-emerald-300"
                      : "bg-amber-50 text-amber-900 ring-amber-300"
                  }`}
                >
                  {audioDingOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
                  {notifPermission === "granted" ? "Alerts On (Test Ring)" : "Enable Alerts & Ring"}
                </button>
                <button
                  type="button"
                  onClick={() => setBroadcastOpen(true)}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-teal-50 px-4 py-2 text-base font-extrabold text-teal-900 ring-1 ring-teal-300 cursor-pointer"
                >
                  <Megaphone className="h-5 w-5" />
                  Morning Broadcast
                </button>
              </div>
            </div>

            {(ordersSub === "new" || ordersSub === "live" || ordersSub === "completed") && (
              <div className="space-y-4">
                {ordersSub === "new" && myOrders.some((o) => o.isPreorder) && (
                  <TomorrowPrepSummaryCard orders={myOrders} />
                )}
                {(() => {
                  const list =
                    ordersSub === "new"
                      ? newOrders
                      : ordersSub === "live"
                      ? liveOrders
                      : completedOrders;
                  if (list.length === 0) {
                    return (
                      <div className="rounded-3xl bg-white p-8 text-center ring-2 ring-slate-200">
                        <p className="text-xl font-extrabold text-[#0F2942]">
                          {ordersSub === "new"
                            ? "No new orders waiting right now."
                            : ordersSub === "live"
                            ? "No live orders in cutting or delivery."
                            : "No completed orders yet."}
                        </p>
                        <p className="text-lg text-slate-600 mt-1">
                          New incoming orders will ring continuously until accepted.
                        </p>
                      </div>
                    );
                  }
                  return list.map((ord) => {
                    const custWa = toWaMeDigits(ord.customerAltWhatsapp || ord.customerPhone);
                    const ordBooking = myBookings.find((b) => b.orderId === ord.id);
                    const ageMins = Math.max(
                      1,
                      Math.round((nowMs - new Date(ord.createdAt).getTime()) / 60000)
                    );
                    const statusMsg = `Hello ${ord.customerName}, update on your ${myShop?.name} order ${ord.invoiceNumber}: Status is now *${ord.orderStatus}*${
                      ord.orderStatus === "Out for Delivery" ? ` (ETA ~${ord.detectedEtaMins} mins)` : ""
                    }. Track live: ${LIVE_SITE_URL}/track/${encodeURIComponent(ord.invoiceNumber)}`;

                    return (
                      <div
                        key={ord.id}
                        className="rounded-3xl bg-white p-5 sm:p-6 ring-2 ring-slate-200 shadow-xs space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-base font-extrabold text-[#C25400]">
                                {ord.invoiceNumber} • {ord.orderType}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-[#0F2942]">
                                <Clock className="h-4 w-4 text-[#C2410C]" />
                                {ageMins > 1440 ? `${Math.round(ageMins / 1440)}d ago` : `${ageMins}m ago`}
                              </span>
                              {ordBooking && (
                                <span className="rounded-full bg-teal-50 px-3 py-1 text-sm font-bold text-teal-900 ring-1 ring-teal-300">
                                  {PROVIDER_DISPLAY[ordBooking.provider].label} • {ordBooking.bookingStatus}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-display text-xl font-extrabold text-[#0F2942]">
                                {ord.customerName} • <span className="font-mono">{ord.customerPhone}</span>
                              </p>
                              <a
                                href={`tel:${ord.customerPhone.replace(/\s+/g, "")}`}
                                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-sky-50 px-3 py-1 text-sm font-extrabold text-sky-800 ring-1 ring-sky-200"
                              >
                                Call
                              </a>
                              <a
                                href={`https://wa.me/${custWa}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1 text-sm font-extrabold text-emerald-800 ring-1 ring-emerald-200"
                              >
                                WhatsApp
                              </a>
                            </div>
                            <p className="text-base sm:text-lg font-semibold text-slate-700">
                              {ord.items.map((i) => `${i.name} (${i.cutStyle}, ${i.weightGrams}g)`).join(", ")}
                            </p>
                            {!ord.isWalkIn && (
                              <p className="text-base text-slate-600">{ord.deliveryAddress}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="font-mono text-2xl sm:text-3xl font-extrabold text-[#0F2942]">
                              ₹{ord.grandTotal}
                            </p>
                            <span
                              className={`inline-block rounded-full px-3 py-1 text-sm font-extrabold mt-1 ${paymentBadgeClasses(
                                ord.paymentStatus
                              )}`}
                            >
                              {ord.paymentStatus}
                            </span>
                          </div>
                        </div>

                        {/* Large Step-by-Step Kitchen & Delivery Stage Buttons */}
                        <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-200">
                          {(
                            [
                              "Order Received",
                              "Cleaning & Cutting",
                              "Sealed & Ready",
                              "Out for Delivery",
                              "Delivered",
                            ] as const
                          ).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                void updateOrderStatus(
                                  ord.id,
                                  st === "Order Received" ? "Cleaning & Cutting" : st
                                )
                              }
                              className={`min-h-[48px] rounded-2xl px-4 py-2 text-base font-extrabold cursor-pointer ${
                                ord.orderStatus === st
                                  ? "bg-[#16A34A] text-white shadow-xs"
                                  : "bg-slate-100 text-[#0F2942] ring-1 ring-slate-300 hover:bg-slate-200"
                              }`}
                            >
                              {st === "Order Received"
                                ? "Accept"
                                : st === "Cleaning & Cutting"
                                ? "Cutting"
                                : st === "Out for Delivery" && ordBooking
                                ? `Handed Over (OTP ${ordBooking.pickupOtp})`
                                : st}
                            </button>
                          ))}
                          {(!owner?.role || owner.role === "OWNER" || owner.role === "MANAGER") &&
                            ord.orderStatus !== "Delivered" &&
                            ord.orderStatus !== "Picked Up" &&
                            ord.orderStatus !== "Cancelled" &&
                            ord.orderStatus !== "Rejected" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCancelModalState({
                                    order: ord,
                                    status:
                                      ord.orderStatus === "Order Received"
                                        ? "Rejected"
                                        : "Cancelled",
                                    preset: "Out of stock / Catch sold out",
                                    details: "",
                                    busy: false,
                                  })
                                }
                                className="min-h-[48px] rounded-2xl bg-rose-50 px-4 py-2 text-base font-extrabold text-rose-700 ring-1 ring-rose-300 hover:bg-rose-100 cursor-pointer"
                              >
                                Cancel Order
                              </button>
                            )}
                        </div>
                        {(ord.orderStatus === "Cancelled" || ord.orderStatus === "Rejected") &&
                          ord.cancellationReason && (
                            <div className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-800 ring-1 ring-rose-200">
                              <strong>Cancelled Reason:</strong> {ord.cancellationReason}
                            </div>
                          )}

                        {/* Action Buttons */}
                        <div className="flex flex-wrap gap-2.5">
                          {ord.fulfillmentType === "pickup" && ord.orderStatus !== "Picked Up" && (
                            <button
                              type="button"
                              onClick={async () => {
                                const r = await fetch("/api/marketplace", {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ action: "mark_ready_for_pickup", orderId: ord.id }),
                                });
                                const d = await r.json();
                                if (r.ok && d.orders) {
                                  setOrders(d.orders);
                                  notifyStorefront();
                                  toast.success("Marked Ready for Pickup!");
                                }
                              }}
                              className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-[#047857] px-4 py-2.5 text-base font-extrabold text-white hover:bg-emerald-800 cursor-pointer"
                            >
                              <CheckCircle2 className="h-5 w-5" /> Mark Ready for Pickup
                            </button>
                          )}
                          {(ord.balanceDueAmount ?? 0) > 0 && ord.paymentStage !== "fully_paid" && (
                            <button
                              type="button"
                              onClick={() => setCollectBalanceState({ order: ord, method: "cash" })}
                              className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-amber-500 px-4 py-2.5 text-base font-extrabold text-[#031628] cursor-pointer"
                            >
                              <Wallet className="h-5 w-5" /> Collect Balance ₹{ord.balanceDueAmount}
                            </button>
                          )}
                          {!ord.isWalkIn && ord.fulfillmentType !== "pickup" && (
                            <button
                              type="button"
                              onClick={() => setDispatchModalOrder(ord)}
                              className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-[#C2410C] px-4 py-2.5 text-base font-extrabold text-white hover:bg-[#9A3412] cursor-pointer"
                            >
                              <Bike className="h-5 w-5" />
                              {ordBooking ? "Rider & Parcel" : "Book Rider"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => printCuttingStationSlip(ord, myShop)}
                            className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-slate-800 px-4 py-2.5 text-base font-extrabold text-white cursor-pointer"
                          >
                            <Printer className="h-5 w-5" /> Cutting Slip
                          </button>
                          <a
                            href={formatWhatsAppBillUrl(ord, true, undefined, lang)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-[#16A34A] px-4 py-2.5 text-base font-extrabold text-white hover:bg-[#15803d]"
                          >
                            <Share2 className="h-5 w-5" /> {t.sendWhatsApp}
                          </a>
                          <a
                            href={`https://wa.me/${custWa}?text=${encodeURIComponent(statusMsg)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-slate-100 px-4 py-2.5 text-base font-extrabold text-[#0F2942] ring-1 ring-slate-300"
                          >
                            Send Status on WhatsApp
                          </a>
                          {ord.paymentStatus !== "PAID" &&
                            (ord.razorpayShortUrl ? (
                              <a
                                href={`https://wa.me/${custWa}?text=${encodeURIComponent(
                                  `Pay ₹${ord.grandTotal} for ${myShop?.name} Invoice ${ord.invoiceNumber}: ${ord.razorpayShortUrl}`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-blue-600 px-4 py-2.5 text-base font-extrabold text-white"
                              >
                                <Share2 className="h-5 w-5" /> Send Razorpay Link
                              </a>
                            ) : (
                              <button
                                type="button"
                                disabled={creatingLinkOrderId === ord.id}
                                onClick={() => void handleGenerateRazorpayLink(ord)}
                                className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-blue-50 px-4 py-2.5 text-base font-extrabold text-blue-900 ring-1 ring-blue-300 cursor-pointer"
                              >
                                {creatingLinkOrderId === ord.id ? "Creating..." : "Payment Link"}
                              </button>
                            ))}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            )}

            {ordersSub === "analytics" && myShop && (
              <OwnerAnalyticsDashboard shopId={myShop.id} lang={lang} />
            )}

            {ordersSub === "daily_monthly" && (
              <OwnerDailyMonthlyView orders={myOrders} shop={myShop} />
            )}

            {ordersSub === "repeats" && (
              <div className="space-y-5">
                <PartnerGrowthPanel lang={lang} />
                <OwnerRepeatCustomersTab
                orders={myOrders}
                shop={myShop}
                onPublishOffer={async (payload) => {
                  if (!myShop) return;
                  const res = await fetch("/api/marketplace", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "create_offer",
                      shopId: myShop.id,
                      ...payload,
                      timeWindow: "Repeat Customer Special",
                    }),
                  });
                  if (res.ok) {
                    const data = await res.json();
                    setOffers(data.offers);
                    notifyStorefront();
                  }
                }}
              />
              </div>
            )}

            {ordersSub === "verify" && (
              <OwnerVerifyPaymentsTab
                shop={myShop}
                orders={myOrders}
                paymentEvents={myEvents}
                onOrdersUpdated={(nextOrders) => {
                  setOrders(nextOrders);
                  void loadMarketplace(myShop?.id);
                  notifyStorefront();
                }}
              />
            )}

            {ordersSub === "delivery" && (
              <OwnerDeliveryPartnersTab
                shop={myShop}
                settings={myDeliverySettings}
                bookings={myBookings}
                events={myDeliveryEvents}
                onSaved={() => loadMarketplace(myShop?.id)}
              />
            )}

            {ordersSub === "profit" && (
              <OwnerProfitLedgerTab
                shop={myShop}
                orders={myOrders}
                bookings={myBookings}
                batches={myBatches}
                onUpdated={() => loadMarketplace(myShop?.id)}
              />
            )}

            {ordersSub === "leads" && (
              <OwnerBulkAndClaimsTab
                shop={myShop}
                inquiries={myInquiries}
                claims={myClaims}
                onUpdated={() => loadMarketplace(myShop?.id)}
              />
            )}
          </div>
        )}

        {/* ============================================================
            TAB 4: BILLS — ITEMIZED BILLS, WHATSAPP, DOWNLOAD PDF & SHARE
           ============================================================ */}
        {tab === "bills" && (
          <div className="space-y-5">
            <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2942]">
                  {t.navBills} ({myOrders.length})
                </h2>
                <p className="text-base sm:text-lg text-slate-700">
                  Send bill link on WhatsApp, download PDF, or create a walk-in shop bill.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWalkInOpen((v) => !v)}
                className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#C2410C] px-6 py-3 text-lg font-extrabold text-white shadow-sm hover:bg-[#9A3412] cursor-pointer"
              >
                <ShoppingBag className="h-5 w-5" />
                {t.quickWalkInBtn}
              </button>
            </div>

            {/* Walk-In Counter POS Form */}
            {walkInOpen && (
              <div className="rounded-3xl bg-white p-5 sm:p-6 ring-2 ring-[#FC8019] shadow-sm space-y-4">
                <h3 className="font-display text-xl font-extrabold text-[#0F2942]">
                  New Walk-In Counter Bill
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="block text-base font-bold text-[#0F2942] mb-1">
                      Select Fish
                    </label>
                    <select
                      value={posProductId}
                      onChange={(e) => setPosProductId(e.target.value)}
                      className="w-full min-h-[52px] rounded-xl bg-slate-50 px-3.5 py-2 text-lg font-bold text-[#0F2942] ring-1 ring-slate-300"
                    >
                      {myProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — ₹{p.pricePerKg}/kg
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-base font-bold text-[#0F2942] mb-1">
                      Weight (grams)
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      step={250}
                      min={250}
                      value={posWeightGrams}
                      onChange={(e) => setPosWeightGrams(Number(e.target.value) || 500)}
                      className="w-full min-h-[52px] rounded-xl bg-slate-50 px-3.5 py-2 font-mono text-lg font-extrabold text-[#0F2942] ring-1 ring-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-base font-bold text-[#0F2942] mb-1">Cut Style</label>
                    <input
                      value={posCutStyle}
                      onChange={(e) => setPosCutStyle(e.target.value)}
                      className="w-full min-h-[52px] rounded-xl bg-slate-50 px-3.5 py-2 text-lg font-semibold text-[#0F2942] ring-1 ring-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-base font-bold text-[#0F2942] mb-1">
                      Customer Name *
                    </label>
                    <input
                      value={posCustomerName}
                      onChange={(e) => setPosCustomerName(e.target.value)}
                      placeholder="Customer Name"
                      className="w-full min-h-[52px] rounded-xl bg-slate-50 px-3.5 py-2 text-lg font-semibold text-[#0F2942] ring-1 ring-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-base font-bold text-[#0F2942] mb-1">
                      Mobile Number (+91) *
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      value={posPhone}
                      onChange={(e) => setPosPhone(e.target.value)}
                      placeholder="9840011223"
                      className="w-full min-h-[52px] rounded-xl bg-slate-50 px-3.5 py-2 font-mono text-lg font-bold text-[#0F2942] ring-1 ring-slate-300"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => void generateWalkInPosBill()}
                      className="w-full min-h-[52px] rounded-2xl bg-[#16A34A] px-5 py-3 text-lg font-extrabold text-white hover:bg-[#15803d] cursor-pointer"
                    >
                      Create Bill Now
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Itemized Bills Cards */}
            <div className="space-y-4">
              {myOrders.map((ord) => {
                const billUrl = buildSecureBillUrl(ord);
                const waUrl = formatWhatsAppBillUrl(ord, true, billUrl, lang);
                return (
                  <div
                    key={ord.id}
                    className="rounded-3xl bg-white p-5 sm:p-6 ring-2 ring-slate-200 shadow-xs space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                      <div>
                        <p className="font-mono text-base font-extrabold text-[#C25400]">
                          {ord.invoiceNumber} • {new Date(ord.createdAt).toLocaleString("en-IN")}
                        </p>
                        <h3 className="font-display text-xl font-extrabold text-[#0F2942] mt-0.5">
                          {ord.customerName}
                        </h3>
                        <p className="font-mono text-lg font-bold text-slate-700">
                          {ord.customerPhone}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-3xl font-extrabold text-[#0F2942]">
                          ₹{ord.grandTotal}
                        </p>
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-sm font-extrabold mt-1 ${paymentBadgeClasses(
                            ord.paymentStatus
                          )}`}
                        >
                          {ord.paymentStatus}
                        </span>
                      </div>
                    </div>

                    {/* Itemized Rows */}
                    <div className="space-y-1.5 rounded-2xl bg-slate-50 p-4 text-base font-semibold text-[#0F2942]">
                      {ord.items.map((item, idx) => (
                        <div key={`${item.productId}-${idx}`} className="flex justify-between gap-3">
                          <span>
                            {item.name} ({item.cutStyle}, {item.weightGrams}g)
                          </span>
                          <span className="font-mono font-extrabold">₹{item.lineTotal}</span>
                        </div>
                      ))}
                      {ord.deliveryFee > 0 && (
                        <div className="flex justify-between gap-3 text-slate-600">
                          <span>Delivery Fee</span>
                          <span className="font-mono">₹{ord.deliveryFee}</span>
                        </div>
                      )}
                      {ord.discountAmount > 0 && (
                        <div className="flex justify-between gap-3 text-[#16A34A]">
                          <span>Offer Discount</span>
                          <span className="font-mono">-₹{ord.discountAmount}</span>
                        </div>
                      )}
                    </div>

                    {/* Primary Bill Actions: WhatsApp, Download PDF, Share, Full Bill */}
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-4 py-3 text-base sm:text-lg font-extrabold text-white hover:bg-[#15803d]"
                      >
                        <Share2 className="h-5 w-5" />
                        {t.sendWhatsApp}
                      </a>
                      <button
                        type="button"
                        onClick={() => printOrDownloadBill(ord, myShop)}
                        className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#0F2942] px-4 py-3 text-base sm:text-lg font-extrabold text-white hover:bg-[#1a3b5c] cursor-pointer"
                      >
                        <Download className="h-5 w-5" />
                        {t.downloadPdf}
                      </button>
                      <button
                        type="button"
                        onClick={() => void shareOrderBill(ord, myShop, billUrl, lang)}
                        className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#FC8019] px-4 py-3 text-base sm:text-lg font-extrabold text-white hover:bg-[#9A3412] cursor-pointer"
                      >
                        <Share2 className="h-5 w-5" />
                        {t.shareBill}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(ord)}
                        className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-slate-100 px-4 py-3 text-base sm:text-lg font-extrabold text-[#0F2942] ring-1 ring-slate-300 hover:bg-slate-200 cursor-pointer"
                      >
                        <Printer className="h-5 w-5" />
                        View Bill
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 5: SHOP — LOCATION, PAYMENT SETTINGS, OFFERS & POSTER
           ============================================================ */}
        {tab === "shop" && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "location", label: "Location & Shop Details", icon: MapPin },
                  { id: "hours", label: "Operating Hours", icon: Clock },
                  { id: "slots", label: "Slots & Pre-Order Tokens", icon: Tag },
                  { id: "payments", label: "UPI QR & Payments", icon: Wallet },
                  { id: "team", label: `Staff & Team (${staffMembers.length})`, icon: Users },
                  { id: "offers", label: "Offers", icon: Tag },
                  { id: "poster", label: "Offer Poster", icon: Sparkles },
                  { id: "messaging", label: "WhatsApp & SMS Ads", icon: Megaphone },
                  { id: "seo", label: "SEO & Google", icon: Search },
                  { id: "ads", label: "Ads & QR Website", icon: Megaphone },
                ] as const
              ).map((sub) => {
                const Icon = sub.icon;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setShopSub(sub.id)}
                    className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2 text-base font-extrabold cursor-pointer ${
                      shopSub === sub.id
                        ? "bg-[#0F2942] text-white"
                        : "bg-white text-[#0F2942] ring-1 ring-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[#C2410C]" />
                    {sub.label}
                  </button>
                );
              })}
            </div>

            {shopSub === "location" && (
              <div className="space-y-5">
                <OwnerShopLocationTab
                  shop={myShop}
                  customDraft={customDraft}
                  setCustomDraft={setCustomDraft}
                  onSave={saveShopCustomizer}
                  lang={lang}
                />
                <OwnerDeliveryZonesManager shopId={myShop.id} />
              </div>
            )}

            {shopSub === "hours" && (
              <OwnerOperatingHoursTab
                shop={myShop}
                logs={shopStatusLogs}
                saving={statusBusy}
                onSaveHours={saveOperatingHours}
                onChangeMode={(mode) => updateShopAvailability(mode)}
              />
            )}

            {shopSub === "slots" && (
              <OwnerSlotsAndTokenSettingsTab
                shop={myShop}
                onSaved={(nextShops) => {
                  setShops(nextShops);
                  notifyStorefront();
                }}
              />
            )}

            {shopSub === "payments" && (
              <OwnerPaymentSettingsTab
                shop={myShop}
                customDraft={customDraft}
                setCustomDraft={setCustomDraft}
                onSave={saveShopCustomizer}
              />
            )}

            {shopSub === "messaging" && <OwnerMessagingHub shop={myShop} />}

            {shopSub === "seo" && (
              <div className="space-y-6">
                {myShop && (
                  <ShopCategorySelector
                    shopId={myShop.id}
                    onSaved={() => void loadMarketplace()}
                  />
                )}
                {myShop && (
                  <PartnerStoreDesignPanel
                    shop={myShop}
                    products={myProducts}
                  />
                )}
                {myShop && (
                  <PartnerCollectionsPanel
                    shop={myShop}
                    products={myProducts}
                  />
                )}
                <OwnerSeoPanel
                  shop={myShop}
                  products={myProducts}
                  lang={lang}
                  onShopUpdated={(next) => setShops(next)}
                />
              </div>
            )}

            {shopSub === "ads" && <OwnerAdsPanel shop={myShop} products={myProducts} />}

            {shopSub === "team" && (
              <div className="space-y-6">
                <OwnerStaffTeamTab
                  shopId={myShop?.id}
                  staffMembers={staffMembers}
                  currentRole={owner.role}
                  onUpdated={(next) => setStaffMembers(next)}
                />
                <DeleteAccountCard scope="partner" lang={lang === "ta" ? "ta" : "en"} />
              </div>
            )}

            {shopSub === "offers" && (
              <div className="grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleCreateOffer}
                  className="lg:col-span-5 rounded-3xl bg-white p-6 ring-2 ring-slate-200 shadow-xs space-y-4"
                >
                  <h2 className="font-display text-xl font-extrabold text-[#0F2942]">
                    Create Early-Bird or Bill Offer
                  </h2>
                  <input
                    required
                    value={offerTitle}
                    onChange={(e) => setOfferTitle(e.target.value)}
                    placeholder="Offer Title"
                    className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2 text-lg ring-1 ring-slate-300"
                  />
                  <input
                    value={offerSubtitle}
                    onChange={(e) => setOfferSubtitle(e.target.value)}
                    placeholder="Subtitle"
                    className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2 text-lg ring-1 ring-slate-300"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      required
                      value={offerCode}
                      onChange={(e) => setOfferCode(e.target.value.toUpperCase())}
                      placeholder="COUPON"
                      className="min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2 font-mono text-lg ring-1 ring-slate-300"
                    />
                    <select
                      value={offerType}
                      onChange={(e) => setOfferType(e.target.value as DiscountType)}
                      className="min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2 text-base font-bold ring-1 ring-slate-300"
                    >
                      <option value="percent">Percentage (%)</option>
                      <option value="flat">Flat ₹ OFF</option>
                      <option value="free_delivery">Free Delivery</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <input
                      type="number"
                      value={offerValue}
                      onChange={(e) => setOfferValue(e.target.value)}
                      placeholder="Value"
                      className="min-h-[48px] rounded-xl bg-slate-50 px-3 py-2 font-mono text-lg ring-1 ring-slate-300"
                    />
                    <input
                      type="number"
                      value={offerMinBill}
                      onChange={(e) => setOfferMinBill(e.target.value)}
                      placeholder="Min Bill ₹"
                      className="min-h-[48px] rounded-xl bg-slate-50 px-3 py-2 font-mono text-lg ring-1 ring-slate-300"
                    />
                    <input
                      value={offerWindow}
                      onChange={(e) => setOfferWindow(e.target.value)}
                      placeholder="Time"
                      className="min-h-[48px] rounded-xl bg-slate-50 px-3 py-2 text-base ring-1 ring-slate-300"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[54px] rounded-2xl bg-[#FC8019] py-3 text-lg font-extrabold text-white cursor-pointer"
                  >
                    Publish Offer Live
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-3">
                  {myOffers.map((off) => (
                    <div
                      key={off.id}
                      className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4"
                    >
                      <div>
                        <span className="font-mono text-base font-extrabold text-[#C25400]">
                          {off.couponCode} • {off.timeWindow}
                        </span>
                        <h3 className="font-display text-lg font-extrabold text-[#0F2942]">{off.title}</h3>
                        <p className="text-base text-slate-600">
                          {off.subtitle} (Min ₹{off.minBillAmount})
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void toggleOffer(off.id)}
                          className={`min-h-[48px] rounded-xl px-4 py-2 text-base font-extrabold cursor-pointer ${
                            off.active
                              ? "bg-emerald-50 text-[#16A34A]"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {off.active ? "Active" : "Paused"}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${off.title}`}
                          onClick={() => void deleteOffer(off.id)}
                          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-rose-50 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {shopSub === "poster" && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-5 rounded-3xl bg-white p-6 ring-2 ring-slate-200 shadow-xs space-y-4">
                  <h2 className="font-display text-xl font-extrabold text-[#0F2942]">
                    1-Click Offer Poster Studio
                  </h2>
                  <select
                    value={posterProductId}
                    onChange={(e) => {
                      const found = myProducts.find((p) => p.id === e.target.value);
                      setPosterProductId(e.target.value);
                      if (found) setPosterPrice(String(found.pricePerKg));
                    }}
                    className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-lg ring-1 ring-slate-300"
                  >
                    {myProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.waterType})
                      </option>
                    ))}
                  </select>
                  <input
                    value={posterHeadline}
                    onChange={(e) => setPosterHeadline(e.target.value)}
                    placeholder="Poster Headline"
                    className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-lg ring-1 ring-slate-300"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      value={posterPrice}
                      onChange={(e) => setPosterPrice(e.target.value)}
                      placeholder="Offer Price ₹/kg"
                      className="min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 font-mono text-lg ring-1 ring-slate-300"
                    />
                    <input
                      value={posterValidity}
                      onChange={(e) => setPosterValidity(e.target.value)}
                      placeholder="Validity Window"
                      className="min-h-[50px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-base ring-1 ring-slate-300"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(POSTER_THEMES) as PosterTemplate[]).map((tpl) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => setPosterTemplate(tpl)}
                        className={`min-h-[48px] rounded-xl p-2 text-sm font-extrabold ring-1 cursor-pointer ${
                          posterTemplate === tpl
                            ? "bg-[#0F2942] text-white ring-[#0F2942]"
                            : "bg-slate-50 text-slate-700 ring-slate-300"
                        }`}
                      >
                        {POSTER_THEMES[tpl].name}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={downloadPosterPng}
                      className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#FC8019] py-2.5 text-base font-extrabold text-white cursor-pointer"
                    >
                      <Download className="h-5 w-5" /> Download PNG
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `*${myShop?.name}*\n${posterHeadline}\n${posterProd?.name} @ ₹${posterPrice}/kg (${posterValidity})\nOrder now: ${LIVE_SITE_URL}/s/${myShop?.slug}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-2.5 text-base font-extrabold text-white"
                    >
                      <Share2 className="h-5 w-5" /> Share WhatsApp
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div
                    className={`rounded-3xl bg-gradient-to-br ${posterThemeCfg.bgClass} p-6 sm:p-8 text-white shadow-xl space-y-5`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-extrabold uppercase tracking-wider">
                        {myShop?.name}
                      </span>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase ${posterThemeCfg.badgeClass}`}
                      >
                        {posterValidity}
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-12 gap-5 items-center">
                      <div className="sm:col-span-7 space-y-2">
                        <h3 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight">
                          {posterHeadline}
                        </h3>
                        <p className="text-xl font-bold text-white/95">{posterProd?.name}</p>
                        <p className="font-mono text-4xl font-extrabold">
                          ₹{posterPrice}
                          <span className="text-base font-normal"> / kg</span>
                        </p>
                      </div>
                      <div className="sm:col-span-5">
                        {posterProd && (
                          <div className="relative h-44 w-full overflow-hidden rounded-2xl ring-2 ring-white/25">
                            <Image
                              src={posterProd.imageUrl}
                              alt={posterProd.name}
                              fill
                              unoptimized={isApiMediaUrl(posterProd.imageUrl)}
                              className="object-cover"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="border-t border-white/20 pt-3 flex flex-wrap justify-between text-sm text-white/90">
                      <span>WhatsApp: {myShop?.phone}</span>
                      <span>{myShop?.address}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Fixed Mobile Bottom Navigation (Above iPhone Home Bar) */}
      <nav
        aria-label="Mobile Owner Navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t-2 border-slate-200 bg-white/98 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom))" }}
      >
        <div className="grid grid-cols-5 gap-1 px-2 pt-1.5">
          {(
            [
              { id: "today", label: t.navToday, icon: CalendarCheck2 },
              { id: "items", label: t.navItems, icon: Fish },
              { id: "orders", label: t.navOrders, icon: Package },
              { id: "bills", label: t.navBills, icon: Receipt },
              { id: "shop", label: t.navShop, icon: Store },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl px-1 py-1.5 text-sm font-extrabold transition cursor-pointer ${
                  active ? "bg-[#0F2942] text-white" : "text-[#0F2942]"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "text-[#C2410C]" : "text-[#0F2942]"}`} />
                <span className="mt-0.5 leading-tight truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {myShop && (
        <OwnerAddItemModal
          open={addModalOpen}
          onClose={() => {
            setAddModalOpen(false);
            setEditingProduct(null);
          }}
          shopId={myShop.id}
          lang={lang}
          fishLibrary={fishLibrary}
          editingProduct={editingProduct}
          onSaved={(nextProducts, nextLib) => {
            setProducts(nextProducts);
            if (nextLib) setFishLibrary(nextLib);
            setDraftPrices((prev) => {
              const next = { ...prev };
              for (const p of nextProducts) {
                if (p.shopId === myShop.id) next[p.id] = String(p.pricePerKg);
              }
              return next;
            });
            notifyStorefront();
          }}
        />
      )}

      <InvoiceModal order={invoiceOrder} shop={myShop} onClose={() => setInvoiceOrder(null)} />
      <ParcelGateAndDispatchModal
        order={dispatchModalOrder}
        shop={myShop}
        settings={myDeliverySettings}
        existingBooking={myBookings.find((b) => b.orderId === dispatchModalOrder?.id)}
        onClose={() => setDispatchModalOrder(null)}
        onUpdated={() => loadMarketplace(myShop?.id)}
      />
      <CloseShopModal
        open={closeModalOpen}
        shop={myShop}
        busy={statusBusy}
        onClose={() => setCloseModalOpen(false)}
        onConfirmClose={({ autoReopenAt, closedReason }) =>
          void updateShopAvailability("force_closed", { autoReopenAt, closedReason })
        }
      />
      <MorningCatchBroadcastModal
        open={broadcastOpen}
        onClose={() => setBroadcastOpen(false)}
        shop={myShop}
        products={myProducts}
        offers={myOffers}
      />

      {otpPromptState && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[80] flex items-center justify-center bg-[#031628]/75 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-extrabold text-[#031628]">
              Enter 4-Digit Handover OTP
            </h3>
            <p className="text-sm text-slate-600">
              Delivery proof is required before marking Delivered. Enter the customer&apos;s OTP, or open Rider &amp; Parcel to upload a sealed parcel photo.
            </p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={otpPromptState.otp}
              onChange={(e) =>
                setOtpPromptState({
                  ...otpPromptState,
                  otp: e.target.value.replace(/\D/g, "").slice(0, 4),
                })
              }
              placeholder="e.g. 4821"
              className="w-full min-h-[48px] rounded-xl bg-slate-50 px-4 text-center font-mono text-2xl font-extrabold tracking-[0.35em] text-[#031628] ring-2 ring-slate-300 focus:outline-none focus:ring-[#031628]"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = orders.find((o) => o.id === otpPromptState.orderId);
                  setOtpPromptState(null);
                  if (target) setDispatchModalOrder(target);
                }}
                className="flex-1 min-h-[46px] rounded-xl bg-slate-100 px-3 text-sm font-bold text-[#031628] cursor-pointer"
              >
                Upload Photo
              </button>
              <button
                type="button"
                onClick={() => setOtpPromptState(null)}
                className="min-h-[46px] rounded-xl bg-white px-4 text-sm font-bold text-slate-700 ring-1 ring-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!/^\d{4}$/.test(otpPromptState.otp)}
                onClick={() => {
                  const { orderId, orderStatus, otp } = otpPromptState;
                  setOtpPromptState(null);
                  void updateOrderStatus(orderId, orderStatus, { handoverOtp: otp });
                }}
                className="w-full min-h-[48px] rounded-xl bg-[#047857] px-4 text-base font-extrabold text-white disabled:opacity-50 cursor-pointer"
              >
                Verify &amp; Mark Delivered
              </button>
            </div>
          </div>
        </div>
      )}

      {cancelModalState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cancel order with valid reason"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4 text-[#0F2942]">
            <div>
              <h3 className="font-display text-xl font-extrabold text-rose-700">
                Cancel / Reject Order
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                {cancelModalState.order.invoiceNumber} • {cancelModalState.order.customerName}. Only the Shop Owner/Manager can cancel, and valid details are mandatory (shown to the customer).
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-extrabold text-[#0F2942]">
                Select Reason Category
              </label>
              <select
                value={cancelModalState.preset}
                onChange={(e) =>
                  setCancelModalState({ ...cancelModalState, preset: e.target.value })
                }
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3 text-sm font-semibold ring-1 ring-slate-300"
              >
                <option value="Out of stock / Catch sold out">Out of stock / Catch sold out</option>
                <option value="Freshness quality issue">Freshness quality issue</option>
                <option value="Customer requested cancel by phone">Customer requested cancel by phone</option>
                <option value="Duplicate / Wrong order">Duplicate / Wrong order</option>
                <option value="Delivery unavailable / Emergency">Delivery unavailable / Emergency</option>
                <option value="Other">Other (explain below)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-extrabold text-[#0F2942]">
                Valid Details (required, min 8 chars)
              </label>
              <textarea
                rows={3}
                value={cancelModalState.details}
                onChange={(e) =>
                  setCancelModalState({ ...cancelModalState, details: e.target.value })
                }
                placeholder="Write clear reason shown to customer (e.g. Seer fish morning stock finished, called customer at 9:15 AM)"
                className="w-full rounded-xl bg-slate-50 p-3 text-sm ring-1 ring-slate-300"
              />
              <p className="text-[11px] text-slate-500">
                Characters: {cancelModalState.details.trim().length} / 8 minimum (or leave category details)
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCancelModalState(null)}
                className="min-h-[46px] rounded-xl bg-slate-100 px-4 text-sm font-bold text-slate-700 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={
                  cancelModalState.busy ||
                  `${cancelModalState.preset}: ${cancelModalState.details.trim()}`.trim().length < 8 ||
                  (cancelModalState.preset === "Other" && cancelModalState.details.trim().length < 8)
                }
                onClick={async () => {
                  const fullReason = cancelModalState.details.trim()
                    ? `${cancelModalState.preset} — ${cancelModalState.details.trim()}`
                    : cancelModalState.preset;
                  setCancelModalState({ ...cancelModalState, busy: true });
                  await updateOrderStatus(
                    cancelModalState.order.id,
                    cancelModalState.status,
                    { cancellationReason: fullReason }
                  );
                  setCancelModalState(null);
                }}
                className="flex-1 min-h-[48px] rounded-xl bg-rose-600 px-4 text-sm font-extrabold text-white hover:bg-rose-700 disabled:opacity-45 cursor-pointer"
              >
                {cancelModalState.busy ? "Cancelling..." : "Confirm Cancel Order"}
              </button>
            </div>
          </div>
        </div>
      )}

      {collectBalanceState && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[80] flex items-center justify-center bg-[#031628]/75 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-extrabold text-[#031628]">
              Collect Balance ₹{collectBalanceState.order.balanceDueAmount}
            </h3>
            <p className="text-sm text-slate-600">
              Choose how the customer paid the remaining balance for{" "}
              <strong>{collectBalanceState.order.invoiceNumber}</strong>:
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(["cash", "upi_qr", "razorpay"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCollectBalanceState({ ...collectBalanceState, method: m })}
                  className={`min-h-[46px] rounded-xl text-xs font-extrabold uppercase ring-2 cursor-pointer ${
                    collectBalanceState.method === m
                      ? "bg-[#031628] text-white ring-[#031628]"
                      : "bg-slate-50 text-[#031628] ring-slate-200"
                  }`}
                >
                  {m.replace("_", " ")}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCollectBalanceState(null)}
                className="flex-1 min-h-[46px] rounded-xl bg-slate-100 text-sm font-bold text-[#031628] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const { order, method } = collectBalanceState;
                  setCollectBalanceState(null);
                  const r = await fetch("/api/marketplace", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "collect_balance",
                      orderId: order.id,
                      balancePaymentMethod: method,
                    }),
                  });
                  const d = await r.json();
                  if (r.ok && d.orders) {
                    setOrders(d.orders);
                    notifyStorefront();
                    toast.success(`Collected ₹${order.balanceDueAmount} balance — marked PAID!`);
                  } else {
                    toast.error(d.error || "Could not record balance payment.");
                  }
                }}
                className="flex-1 min-h-[46px] rounded-xl bg-[#047857] text-sm font-extrabold text-white cursor-pointer"
              >
                Confirm Paid
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteProduct)}
        title={lang === "ta" ? "பொருளை நீக்கவா?" : "Delete this product?"}
        description={
          pendingDeleteProduct
            ? lang === "ta"
              ? `"${pendingDeleteProduct.name}" உங்கள் கடையிலிருந்து நிரந்தரமாக நீக்கப்படும்.`
              : `"${pendingDeleteProduct.name}" will be permanently removed from your shop catalog. Existing invoices stay intact.`
            : ""
        }
        confirmLabel={lang === "ta" ? "நீக்கு" : "Delete Product"}
        cancelLabel={lang === "ta" ? "ரத்து செய்" : "Cancel"}
        danger
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={async () => {
          if (pendingDeleteProduct) {
            await handleDeleteProduct(pendingDeleteProduct.id);
          }
        }}
      />

      <footer className="mx-auto max-w-7xl px-4 sm:px-6 pb-8">
        <LegalFooterBar lang={lang === "ta" ? "ta" : "en"} theme={dashTheme} />
      </footer>
      </div>
    </div>
  );
}
