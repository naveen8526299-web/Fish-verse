"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import {
  LayoutDashboard,
  Fish,
  Tag,
  Sparkles,
  Settings,
  LogOut,
  ExternalLink,
  Plus,
  Trash2,
  Download,
  Share2,
  Printer,
  CheckCircle2,
  Lock,
  ShoppingBag,
} from "lucide-react";
import type {
  DiscountType,
  MarketplaceOffer,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceShop,
  OrderStatus,
  WaterType,
} from "@/lib/marketplace-types";
import { InvoiceModal } from "@/components/marketplace/InvoiceAndBillsModal";

interface OwnerUser {
  id: string;
  shopId: string;
  name: string;
  email: string;
}

type OwnerTab = "orders" | "rates" | "offers" | "poster" | "customizer";
type PosterTemplate = "ocean_blue" | "coral_flash" | "golden_feast";

const PRESET_PHOTOS = [
  { label: "Vanjaram / Seer Steaks", url: "/images/seer-fish.jpg" },
  { label: "Dam Rohu / Catla Curry Cut", url: "/images/dam-fish-rohu.jpg" },
  { label: "Boneless Fillets & Steaks", url: "/images/fish-fillets-cut.jpg" },
  { label: "Silver Pomfret & Crabs", url: "/images/pomfret-crab.jpg" },
  { label: "Tiger Prawns & Snapper", url: "/images/prawns-snapper.jpg" },
];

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
    badgeClass: "bg-white text-[#FC8019]",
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
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = useState("owner@marinafresh.in");
  const [authPassword, setAuthPassword] = useState("fishverse123");
  const [authName, setAuthName] = useState("");
  const [authShopName, setAuthShopName] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<OwnerTab>("orders");
  const [shops, setShops] = useState<MarketplaceShop[]>([]);
  const [products, setProducts] = useState<MarketplaceProduct[]>([]);
  const [offers, setOffers] = useState<MarketplaceOffer[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [invoiceOrder, setInvoiceOrder] = useState<MarketplaceOrder | null>(null);

  // Add New Fish Form
  const [newFishName, setNewFishName] = useState("");
  const [newFishTamil, setNewFishTamil] = useState("");
  const [newFishWater, setNewFishWater] = useState<WaterType>("DAM FISH");
  const [newFishPrice, setNewFishPrice] = useState("450");
  const [newFishStock, setNewFishStock] = useState("15000");
  const [newFishImage, setNewFishImage] = useState(PRESET_PHOTOS[1].url);

  // Walk-in POS Quick Bill
  const [posProductId, setPosProductId] = useState("");
  const [posWeightGrams, setPosWeightGrams] = useState(500);
  const [posCutStyle, setPosCutStyle] = useState("Curry Cut");
  const [posPhone, setPosPhone] = useState("+91 98400 11223");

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
      const res = await fetch("/api/marketplace", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setShops(data.shops || []);
      setProducts(data.products || []);
      setOffers(data.offers || []);
      setOrders(data.orders || []);

      const sid = targetShopId || owner?.shopId;
      if (sid) {
        const myShop = (data.shops as MarketplaceShop[]).find((s) => s.id === sid);
        if (myShop) setCustomDraft(myShop);
        const myProds = (data.products as MarketplaceProduct[]).filter((p) => p.shopId === sid);
        if (myProds[0]) {
          setPosProductId((prev) => prev || myProds[0].id);
          setPosterProductId((prev) => prev || myProds[0].id);
          setPosterPrice((prev) => prev || String(myProds[0].pricePerKg));
        }
      }
    },
    [owner?.shopId]
  );

  useEffect(() => {
    fetch("/api/owner", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setOwner(d.owner);
        if (d.owner) void loadMarketplace(d.owner.shopId);
      })
      .finally(() => setCheckingAuth(false));
  }, [loadMarketplace]);

  const handleDemoLogin = async () => {
    setAuthBusy(true);
    try {
      const res = await fetch("/api/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "demo_login" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Demo login failed.");
        return;
      }
      setOwner(data.owner);
      await loadMarketplace(data.owner.shopId);
      toast.success(`Signed in as ${data.owner.name}`);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Authentication failed.");
        return;
      }
      setOwner(data.owner);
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
    return (
      <div className="min-h-screen bg-[#0F2942] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative h-10 w-10 overflow-hidden rounded-xl ring-1 ring-slate-200">
                <Image src="/images/fishverse-logo.jpg" alt="FISHVERSE" fill className="object-cover" />
              </div>
              <div>
                <h1 className="font-display text-lg font-extrabold text-[#0F2942]">
                  Shop Owner Portal
                </h1>
                <p className="text-[11px] text-slate-500">Partner Access • FISHVERSE</p>
              </div>
            </div>
            <Link href="/" className="text-xs font-bold text-[#FC8019] hover:underline">
              ← Storefront
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
            {(["login", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setAuthMode(m)}
                className={`rounded-xl py-2 text-xs font-bold capitalize cursor-pointer ${
                  authMode === m ? "bg-white text-[#0F2942] shadow-xs" : "text-slate-500"
                }`}
              >
                {m === "login" ? "Partner Login" : "Register New Shop"}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {authMode === "signup" && (
              <>
                <input
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Owner Full Name"
                  className="w-full rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-[#0F2942] ring-1 ring-slate-200"
                />
                <input
                  required
                  value={authShopName}
                  onChange={(e) => setAuthShopName(e.target.value)}
                  placeholder="Fish Shop Name"
                  className="w-full rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-[#0F2942] ring-1 ring-slate-200"
                />
              </>
            )}
            <input
              required
              type="email"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="Partner Email"
              className="w-full rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-[#0F2942] ring-1 ring-slate-200"
            />
            <input
              required
              type="password"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              className="w-full rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-[#0F2942] ring-1 ring-slate-200"
            />
            <button
              type="submit"
              disabled={authBusy}
              className="w-full rounded-2xl bg-[#0F2942] py-3 text-sm font-bold text-white hover:bg-[#173a5c] cursor-pointer"
            >
              {authMode === "login" ? "Sign In" : "Create Shop & Sign In"}
            </button>
          </form>

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <button
              type="button"
              disabled={authBusy}
              onClick={handleDemoLogin}
              className="w-full rounded-2xl bg-[#FC8019] py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#e8700d] cursor-pointer"
            >
              Demo Owner Login (1-Click Testing)
            </button>
            <p className="text-[11px] text-center text-slate-400 flex items-center justify-center gap-1">
              <Lock className="h-3 w-3" /> Local session &amp; persistence (Supabase Auth ready)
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
  const todaysSales = myOrders.reduce((s, o) => s + o.grandTotal, 0);
  const topCatch = myProducts[0]?.name ?? "Vanjaram";

  const updateOrderStatus = async (orderId: string, orderStatus: OrderStatus) => {
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_order_status", orderId, orderStatus }),
    });
    const data = await res.json();
    if (res.ok) {
      setOrders(data.orders);
      notifyStorefront();
      toast.success(`Order moved to "${orderStatus}"`);
    }
  };

  const generateWalkInPosBill = async () => {
    if (!myShop || !posProductId) return;
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_order",
        shopId: myShop.id,
        customerName: "Walk-in Counter Buyer",
        customerPhone: posPhone,
        paymentMethod: "PAYMENT_LINK",
        paymentConfirmed: false,
        isWalkIn: true,
        items: [{ productId: posProductId, cutStyle: posCutStyle, weightGrams: posWeightGrams }],
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setOrders((prev) => [data.order, ...prev]);
      setInvoiceOrder(data.order);
      notifyStorefront();
      toast.success(`Walk-in bill ${data.order.invoiceNumber} created!`);
    }
  };

  const updateProduct = async (
    productId: string,
    patch: Partial<Pick<MarketplaceProduct, "pricePerKg" | "stockGrams" | "inStock" | "caughtToday">>
  ) => {
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_product", productId, ...patch }),
    });
    const data = await res.json();
    if (res.ok) {
      setProducts(data.products);
      notifyStorefront();
      toast.success("Rate & stock synced live to storefront!");
    }
  };

  const handleAddFish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myShop || !newFishName.trim()) return;
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_product",
        shopId: myShop.id,
        name: newFishName,
        tamilName: newFishTamil || newFishName,
        waterType: newFishWater,
        pricePerKg: Number(newFishPrice) || 450,
        stockGrams: Number(newFishStock) || 10000,
        imageUrl: newFishImage,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setProducts(data.products);
      setNewFishName("");
      setNewFishTamil("");
      notifyStorefront();
      toast.success(`${data.product.name} added live!`);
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
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_shop",
        shopId: myShop.id,
        ...customDraft,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setShops(data.shops);
      notifyStorefront();
      toast.success("Shop branding & delivery rules saved live!");
    }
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
      link.download = `fishverse-poster-${myShop.slug}.png`;
      link.click();
      toast.success("Offer Poster PNG downloaded!");
    } catch {
      toast.error("Could not export PNG.");
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2942]">
      {/* Owner Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative h-9 w-9 overflow-hidden rounded-xl ring-1 ring-slate-200">
              <Image src="/images/fishverse-logo.jpg" alt="FISHVERSE" fill className="object-cover" />
            </div>
            <div>
              <h1 className="font-display text-base font-extrabold text-[#0F2942]">
                {myShop?.name ?? "Shop Owner Portal"}
              </h1>
              <p className="text-[11px] text-slate-500">
                Signed in as {owner.name} • {owner.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={myShop ? `/s/${myShop.slug}` : "/"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-50 px-3.5 py-2 text-xs font-bold text-[#FC8019] ring-1 ring-[#FC8019]/25"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Live Storefront
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {/* KPI Summary Tiles */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Today&apos;s Sales</p>
            <p className="mt-2 font-mono text-2xl font-extrabold text-[#0F2942]">
              ₹{todaysSales.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Active Orders</p>
            <p className="mt-2 font-mono text-2xl font-extrabold text-[#FC8019]">
              {myOrders.length}
            </p>
          </div>
          <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Active Offers</p>
            <p className="mt-2 font-mono text-2xl font-extrabold text-[#16A34A]">
              {myOffers.filter((o) => o.active).length}
            </p>
          </div>
          <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Top-Selling Catch</p>
            <p className="mt-2 font-display text-lg font-extrabold text-[#0F2942] truncate">
              {topCatch}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: "orders", label: "Orders & Counter POS", icon: LayoutDashboard },
            { id: "rates", label: "Rates, Stock & Fish", icon: Fish },
            { id: "offers", label: "Early-Bird & Offers", icon: Tag },
            { id: "poster", label: "1-Click Poster Studio", icon: Sparkles },
            { id: "customizer", label: "Shop Customizer", icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as OwnerTab)}
                className={`inline-flex items-center gap-2 shrink-0 rounded-full px-4 py-2 text-xs font-bold cursor-pointer ${
                  tab === item.id
                    ? "bg-[#0F2942] text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-[#FC8019]" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ORDERS & WALK-IN POS */}
        {tab === "orders" && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Live Orders Desk */}
            <div className="lg:col-span-7 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0F2942]">
                Live Orders &amp; Billing Desk ({myOrders.length})
              </h2>
              {myOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-extrabold text-[#FC8019]">
                        {ord.invoiceNumber}
                      </span>
                      <p className="font-display text-sm font-bold text-[#0F2942]">
                        {ord.customerName} • {ord.customerPhone}
                      </p>
                      <p className="text-xs text-slate-500">
                        {ord.items.map((i) => `${i.name} (${i.weightGrams}g)`).join(", ")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-lg font-extrabold text-[#0F2942]">
                        ₹{ord.grandTotal}
                      </p>
                      <span className="text-[11px] font-bold text-[#16A34A]">
                        {ord.paymentStatus}
                      </span>
                    </div>
                  </div>

                  {/* Step-by-Step Status Buttons */}
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                    {(
                      [
                        "Order Received",
                        "Cleaning & Cutting",
                        "Out for Delivery",
                        "Delivered",
                      ] as const
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateOrderStatus(ord.id, st)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          ord.orderStatus === st
                            ? "bg-[#16A34A] text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(ord)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                    >
                      <Printer className="h-3 w-3" /> Print / PDF Bill
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `Payment Link for ${myShop?.name} (${ord.invoiceNumber}) ₹${ord.grandTotal}: ${ord.paymentLinkUrl}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white"
                    >
                      <Share2 className="h-3 w-3" /> WhatsApp Payment Link
                    </a>
                  </div>
                </div>
              ))}
            </div>

            {/* Walk-In Counter POS Quick Bill Generator */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <ShoppingBag className="h-5 w-5 text-[#FC8019]" />
                  <h2 className="font-display text-lg font-bold text-[#0F2942]">
                    Walk-In Counter POS Quick Bill
                  </h2>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Select Catch
                  </label>
                  <select
                    value={posProductId}
                    onChange={(e) => setPosProductId(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm ring-1 ring-slate-200"
                  >
                    {myProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.waterType}) — ₹{p.pricePerKg}/kg
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Weight (grams)
                    </label>
                    <input
                      type="number"
                      step={250}
                      min={250}
                      value={posWeightGrams}
                      onChange={(e) => setPosWeightGrams(Number(e.target.value) || 500)}
                      className="w-full rounded-xl bg-slate-50 px-3 py-2 font-mono text-sm ring-1 ring-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Cut Style</label>
                    <input
                      value={posCutStyle}
                      onChange={(e) => setPosCutStyle(e.target.value)}
                      className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Customer Phone
                  </label>
                  <input
                    value={posPhone}
                    onChange={(e) => setPosPhone(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200"
                  />
                </div>

                <button
                  type="button"
                  onClick={generateWalkInPosBill}
                  className="w-full rounded-2xl bg-[#FC8019] py-3 text-sm font-extrabold text-white hover:bg-[#e8700d] cursor-pointer"
                >
                  Generate Walk-In Bill &amp; Payment Link
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DAILY RATES, STOCK & ADD FISH */}
        {tab === "rates" && (
          <div className="space-y-6">
            {/* Add New Fish Form */}
            <form
              onSubmit={handleAddFish}
              className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-[#0F2942] flex items-center gap-2">
                <Plus className="h-5 w-5 text-[#FC8019]" /> Add New Dam or Sea Fish
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input
                  required
                  value={newFishName}
                  onChange={(e) => setNewFishName(e.target.value)}
                  placeholder="Fish Name (e.g., Sankara)"
                  className="rounded-xl bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200"
                />
                <input
                  value={newFishTamil}
                  onChange={(e) => setNewFishTamil(e.target.value)}
                  placeholder="Tamil Name (சங்கரா)"
                  className="rounded-xl bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200"
                />
                <select
                  value={newFishWater}
                  onChange={(e) => setNewFishWater(e.target.value as WaterType)}
                  className="rounded-xl bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200"
                >
                  <option value="DAM FISH">DAM FISH</option>
                  <option value="SEA FISH">SEA FISH</option>
                </select>
                <input
                  type="number"
                  value={newFishPrice}
                  onChange={(e) => setNewFishPrice(e.target.value)}
                  placeholder="₹ / kg"
                  className="rounded-xl bg-slate-50 px-3 py-2 font-mono text-xs ring-1 ring-slate-200"
                />
                <select
                  value={newFishImage}
                  onChange={(e) => setNewFishImage(e.target.value)}
                  className="rounded-xl bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200"
                >
                  {PRESET_PHOTOS.map((p) => (
                    <option key={p.url} value={p.url}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  value={newFishStock}
                  onChange={(e) => setNewFishStock(e.target.value)}
                  placeholder="Initial stock (grams)"
                  className="w-44 rounded-xl bg-slate-50 px-3 py-2 font-mono text-xs ring-1 ring-slate-200"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#0F2942] px-5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Add Fish Live
                </button>
              </div>
            </form>

            {/* Inline Daily Rates Table */}
            <div className="space-y-3">
              {myProducts.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative h-14 w-16 overflow-hidden rounded-xl ring-1 ring-slate-200">
                      <Image src={p.imageUrl} alt={p.name} fill className="object-cover" />
                    </div>
                    <div>
                      <span className="text-[10px] font-extrabold uppercase text-[#FC8019]">
                        {p.waterType}
                      </span>
                      <h3 className="font-display text-sm font-bold text-[#0F2942]">{p.name}</h3>
                      <p className="text-xs text-slate-500">{p.tamilName}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div>
                      <span className="block text-[10px] text-slate-500">₹ / kg</span>
                      <input
                        type="number"
                        defaultValue={p.pricePerKg}
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (val > 0 && val !== p.pricePerKg) {
                            void updateProduct(p.id, { pricePerKg: val });
                          }
                        }}
                        aria-label={`Price per kg for ${p.name}`}
                        className="w-24 rounded-xl bg-slate-50 px-3 py-1.5 font-mono text-sm ring-1 ring-slate-200"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void updateProduct(p.id, { inStock: !p.inStock })}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                        p.inStock
                          ? "bg-emerald-50 text-[#16A34A] ring-1 ring-[#16A34A]/30"
                          : "bg-rose-50 text-rose-600 ring-1 ring-rose-200"
                      }`}
                    >
                      {p.inStock ? "In Stock" : "Sold Out"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateProduct(p.id, { caughtToday: !p.caughtToday })}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                        p.caughtToday
                          ? "bg-orange-50 text-[#FC8019] ring-1 ring-[#FC8019]/30"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {p.caughtToday ? "Today's Catch ★" : "Standard"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: OFFER MANAGER */}
        {tab === "offers" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateOffer}
              className="lg:col-span-5 rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-3"
            >
              <h2 className="font-display text-lg font-bold text-[#0F2942]">
                Create Early-Bird or Bill Offer
              </h2>
              <input
                required
                value={offerTitle}
                onChange={(e) => setOfferTitle(e.target.value)}
                placeholder="Offer Title"
                className="w-full rounded-xl bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200"
              />
              <input
                value={offerSubtitle}
                onChange={(e) => setOfferSubtitle(e.target.value)}
                placeholder="Subtitle"
                className="w-full rounded-xl bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  value={offerCode}
                  onChange={(e) => setOfferCode(e.target.value.toUpperCase())}
                  placeholder="COUPON"
                  className="rounded-xl bg-slate-50 px-3 py-2 font-mono text-xs ring-1 ring-slate-200"
                />
                <select
                  value={offerType}
                  onChange={(e) => setOfferType(e.target.value as DiscountType)}
                  className="rounded-xl bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200"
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
                  className="rounded-xl bg-slate-50 px-3 py-2 font-mono text-xs ring-1 ring-slate-200"
                />
                <input
                  type="number"
                  value={offerMinBill}
                  onChange={(e) => setOfferMinBill(e.target.value)}
                  placeholder="Min Bill ₹"
                  className="rounded-xl bg-slate-50 px-3 py-2 font-mono text-xs ring-1 ring-slate-200"
                />
                <input
                  value={offerWindow}
                  onChange={(e) => setOfferWindow(e.target.value)}
                  placeholder="Time Window"
                  className="rounded-xl bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-2xl bg-[#FC8019] py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                Publish Offer Live
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {myOffers.map((off) => (
                <div
                  key={off.id}
                  className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 shadow-xs flex items-center justify-between gap-4"
                >
                  <div>
                    <span className="font-mono text-xs font-extrabold text-[#FC8019]">
                      {off.couponCode} • {off.timeWindow}
                    </span>
                    <h3 className="font-display text-sm font-bold text-[#0F2942]">{off.title}</h3>
                    <p className="text-xs text-slate-500">
                      {off.subtitle} (Min ₹{off.minBillAmount})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleOffer(off.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                        off.active
                          ? "bg-emerald-50 text-[#16A34A]"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {off.active ? "Active" : "Paused"}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${off.title}`}
                      onClick={() => void deleteOffer(off.id)}
                      className="rounded-xl bg-rose-50 p-2 text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: 1-CLICK OFFER POSTER STUDIO */}
        {tab === "poster" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0F2942]">
                1-Click Offer Poster Studio
              </h2>
              <select
                value={posterProductId}
                onChange={(e) => {
                  const found = myProducts.find((p) => p.id === e.target.value);
                  setPosterProductId(e.target.value);
                  if (found) setPosterPrice(String(found.pricePerKg));
                }}
                className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-xs ring-1 ring-slate-200"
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
                className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-xs ring-1 ring-slate-200"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={posterPrice}
                  onChange={(e) => setPosterPrice(e.target.value)}
                  placeholder="Offer Price ₹/kg"
                  className="rounded-xl bg-slate-50 px-3 py-2.5 font-mono text-xs ring-1 ring-slate-200"
                />
                <input
                  value={posterValidity}
                  onChange={(e) => setPosterValidity(e.target.value)}
                  placeholder="Validity Window"
                  className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs ring-1 ring-slate-200"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(POSTER_THEMES) as PosterTemplate[]).map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => setPosterTemplate(tpl)}
                    className={`rounded-xl p-2 text-[11px] font-bold ring-1 cursor-pointer ${
                      posterTemplate === tpl
                        ? "bg-[#0F2942] text-white ring-[#0F2942]"
                        : "bg-slate-50 text-slate-600 ring-slate-200"
                    }`}
                  >
                    {POSTER_THEMES[tpl].name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={downloadPosterPng}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FC8019] py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Download Poster PNG
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `*${myShop?.name}*\n${posterHeadline}\n${posterProd?.name} @ ₹${posterPrice}/kg (${posterValidity})\nOrder now: https://fishverse.app/s/${myShop?.slug}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white"
                >
                  <Share2 className="h-3.5 w-3.5" /> Share to WhatsApp
                </a>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div
                className={`rounded-3xl bg-gradient-to-br ${posterThemeCfg.bgClass} p-6 sm:p-8 text-white shadow-xl space-y-5`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-extrabold uppercase tracking-wider">
                    {myShop?.name}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-[10px] font-extrabold uppercase ${posterThemeCfg.badgeClass}`}
                  >
                    {posterValidity}
                  </span>
                </div>

                <div className="grid sm:grid-cols-12 gap-5 items-center">
                  <div className="sm:col-span-7 space-y-2">
                    <h3 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight">
                      {posterHeadline}
                    </h3>
                    <p className="text-lg font-bold text-white/95">{posterProd?.name}</p>
                    <p className="font-mono text-4xl font-extrabold">
                      ₹{posterPrice}
                      <span className="text-sm font-normal"> / kg</span>
                    </p>
                  </div>
                  <div className="sm:col-span-5">
                    {posterProd && (
                      <div className="relative h-44 w-full overflow-hidden rounded-2xl ring-2 ring-white/25">
                        <Image
                          src={posterProd.imageUrl}
                          alt={posterProd.name}
                          fill
                          className="object-cover"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="border-t border-white/20 pt-3 flex flex-wrap justify-between text-xs text-white/85">
                  <span>WhatsApp: {myShop?.phone}</span>
                  <span>{myShop?.address}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: EASY NO-CODE SHOP CUSTOMIZER */}
        {tab === "customizer" && (
          <form
            onSubmit={saveShopCustomizer}
            className="rounded-3xl bg-white p-6 sm:p-8 ring-1 ring-slate-200 shadow-xs space-y-4 max-w-4xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F2942]">
                  No-Code Website &amp; Shop Customizer
                </h2>
                <p className="text-xs text-slate-500">
                  Changes sync live to your customer storefront and invoices.
                </p>
              </div>
              <CheckCircle2 className="h-5 w-5 text-[#16A34A]" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Shop Name</label>
                <input
                  value={customDraft.name ?? ""}
                  onChange={(e) => setCustomDraft((c) => ({ ...c, name: e.target.value }))}
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm ring-1 ring-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Tagline</label>
                <input
                  value={customDraft.tagline ?? ""}
                  onChange={(e) => setCustomDraft((c) => ({ ...c, tagline: e.target.value }))}
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm ring-1 ring-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Physical Address
                </label>
                <input
                  value={customDraft.address ?? ""}
                  onChange={(e) => setCustomDraft((c) => ({ ...c, address: e.target.value }))}
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm ring-1 ring-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Google Maps Link
                </label>
                <input
                  value={customDraft.mapsUrl ?? ""}
                  onChange={(e) => setCustomDraft((c) => ({ ...c, mapsUrl: e.target.value }))}
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm ring-1 ring-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Phone / WhatsApp
                </label>
                <input
                  value={customDraft.phone ?? ""}
                  onChange={(e) => setCustomDraft((c) => ({ ...c, phone: e.target.value }))}
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm ring-1 ring-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  FSSAI License No.
                </label>
                <input
                  value={customDraft.fssaiNumber ?? ""}
                  onChange={(e) => setCustomDraft((c) => ({ ...c, fssaiNumber: e.target.value }))}
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 font-mono text-sm ring-1 ring-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  UPI ID for Payment Links
                </label>
                <input
                  value={customDraft.upiId ?? ""}
                  onChange={(e) => setCustomDraft((c) => ({ ...c, upiId: e.target.value }))}
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 font-mono text-sm ring-1 ring-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Cover Image
                </label>
                <select
                  value={customDraft.coverImage ?? PRESET_PHOTOS[0].url}
                  onChange={(e) => setCustomDraft((c) => ({ ...c, coverImage: e.target.value }))}
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm ring-1 ring-slate-200"
                >
                  {PRESET_PHOTOS.map((p) => (
                    <option key={p.url} value={p.url}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Base Delivery Fee (₹)
                </label>
                <input
                  type="number"
                  value={customDraft.deliveryBaseFee ?? 25}
                  onChange={(e) =>
                    setCustomDraft((c) => ({
                      ...c,
                      deliveryBaseFee: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 font-mono text-sm ring-1 ring-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Per-km Fee (₹)
                </label>
                <input
                  type="number"
                  value={customDraft.deliveryPerKmFee ?? 8}
                  onChange={(e) =>
                    setCustomDraft((c) => ({
                      ...c,
                      deliveryPerKmFee: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 font-mono text-sm ring-1 ring-slate-200"
                />
              </div>
            </div>

            <button
              type="submit"
              className="rounded-2xl bg-[#FC8019] px-7 py-3 text-sm font-extrabold text-white shadow hover:bg-[#e5700e] cursor-pointer"
            >
              Save Shop Settings Live
            </button>
          </form>
        )}
      </main>

      <InvoiceModal order={invoiceOrder} shop={myShop} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}
