"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FishverseLogo } from "@/components/FishverseLogo";
import { DEMO_SHOPS } from "@/data/fishverse";
import { OverviewPanel } from "./OverviewPanel";
import { PosBillingPanel } from "./PosBillingPanel";
import { AiAdsPanel, TvScreensPanel } from "./AiAdsAndTvPanel";
import { SeafoodIntelPanel } from "./SeafoodIntelPanel";
import { LiveShopAdminPanel } from "./LiveShopAdminPanel";
import {
  AnalyticsPanel,
  OrdersPanel,
  ProductsAndInventoryPanel,
  SimpleModulePanel,
} from "./OperationsPanels";
import {
  LayoutDashboard,
  Store,
  Fish,
  Boxes,
  QrCode,
  ShoppingBag,
  Calculator,
  Users,
  Tag,
  Sparkles,
  Tv,
  BrainCircuit,
  BarChart3,
  UserCog,
  Settings,
  Bell,
  Search,
  Shield,
  Menu,
  X,
} from "lucide-react";

const SIDEBAR_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "shop-profile", label: "Shop Profile", icon: Store },
  { id: "products", label: "Products", icon: Fish },
  { id: "inventory", label: "Inventory", icon: Boxes },
  { id: "storefront", label: "Storefront", icon: QrCode },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "pos", label: "POS Billing", icon: Calculator },
  { id: "customers", label: "Customers", icon: Users },
  { id: "offers", label: "Offers", icon: Tag },
  { id: "ai-ads", label: "AI Ad Studio", icon: Sparkles },
  { id: "tv", label: "TV Screens", icon: Tv },
  { id: "intelligence", label: "Seafood Intelligence", icon: BrainCircuit },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "team", label: "Team", icon: UserCog },
  { id: "settings", label: "Settings", icon: Settings },
];

export function DashboardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab") || "overview";
  const activeTab = SIDEBAR_ITEMS.some((s) => s.id === rawTab) ? rawTab : "overview";
  const setActiveTab = (tab: string) => {
    router.replace(`/dashboard?tab=${tab}`, { scroll: false });
  };

  const [shopIdx, setShopIdx] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showNotif, setShowNotif] = useState(false);

  const activeShop = DEMO_SHOPS[shopIdx] ?? DEMO_SHOPS[0];

  const renderPanel = () => {
    switch (activeTab) {
      case "overview":
        return <OverviewPanel onNavigate={setActiveTab} />;
      case "pos":
        return <PosBillingPanel />;
      case "ai-ads":
        return <AiAdsPanel />;
      case "tv":
        return <TvScreensPanel />;
      case "intelligence":
        return <SeafoodIntelPanel />;
      case "products":
        return <LiveShopAdminPanel variant="dark" />;
      case "inventory":
        return <ProductsAndInventoryPanel mode="inventory" />;
      case "orders":
        return <OrdersPanel />;
      case "analytics":
        return <AnalyticsPanel />;
      default:
        return <SimpleModulePanel tab={activeTab} activeShopIndex={shopIdx} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#061526] text-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-white/10 bg-[#040E1A] p-4 justify-between shrink-0">
        <div className="space-y-6">
          <div className="px-2 pt-1">
            <FishverseLogo size="sm" href="/" />
          </div>

          <nav aria-label="Dashboard Sidebar" className="space-y-1">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#29D9F2]/15 text-[#29D9F2] ring-1 ring-[#29D9F2]/30"
                      : "text-[#AAB8C5] hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-4">
          <Link
            href="/shop-admin"
            className="flex items-center justify-between rounded-xl bg-[#29D9F2]/12 px-3 py-2.5 text-xs font-semibold text-[#29D9F2] hover:bg-[#29D9F2]/20"
          >
            <span>Rates & Stock Admin</span>
            <Store className="h-3.5 w-3.5" />
          </Link>
          <Link
            href={`/s/${activeShop.slug}`}
            className="flex items-center justify-between rounded-xl bg-white/6 px-3 py-2.5 text-xs font-semibold text-[#00C9B7] hover:bg-white/10"
          >
            <span>QR Storefront</span>
            <QrCode className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/admin"
            className="flex items-center justify-between rounded-xl bg-white/6 px-3 py-2.5 text-xs font-semibold text-[#AAB8C5] hover:text-white"
          >
            <span>Super Admin Preview</span>
            <Shield className="h-3.5 w-3.5" />
          </Link>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 border-b border-white/10 bg-[#061526]/90 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Toggle dashboard sidebar"
                onClick={() => setMobileMenu((v) => !v)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/8 lg:hidden cursor-pointer"
              >
                {mobileMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>

              <div className="relative hidden sm:block">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#AAB8C5]" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Quick jump or search..."
                  className="w-56 rounded-full bg-[#0A2238] pl-9 pr-4 py-1.5 text-xs text-white ring-1 ring-white/12 focus:outline-none focus:ring-[#29D9F2]"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-[#29D9F2]/12 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#29D9F2] ring-1 ring-[#29D9F2]/30">
                Demo Workspace — Sample Data
              </span>

              <select
                aria-label="Active shop selector"
                value={shopIdx}
                onChange={(e) => setShopIdx(Number(e.target.value))}
                className="rounded-full bg-[#0A2238] px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/15"
              >
                {DEMO_SHOPS.map((s, i) => (
                  <option key={s.slug} value={i}>
                    {s.name}
                  </option>
                ))}
              </select>

              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setShowNotif((v) => !v)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/8 ring-1 ring-white/12 cursor-pointer"
                >
                  <Bell className="h-4 w-4 text-[#29D9F2]" />
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#00C9B7]" />
                </button>
                {showNotif && (
                  <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-[#0A2238] p-4 shadow-2xl ring-1 ring-white/15 text-xs space-y-2 z-30">
                    <p className="font-bold text-white">Demo Alerts</p>
                    <p className="text-[#AAB8C5]">• ORD-8421 awaiting final weight approval</p>
                    <p className="text-[#AAB8C5]">• Tiger Prawns below 7 kg threshold</p>
                  </div>
                )}
              </div>

              <div className="hidden sm:flex items-center gap-2 rounded-full bg-white/8 px-3 py-1.5 text-xs">
                <span className="h-5 w-5 rounded-full bg-gradient-to-br from-[#00C9B7] to-[#29D9F2] text-[#061526] font-bold flex items-center justify-center text-[10px]">
                  KM
                </span>
                <span className="font-semibold">Karthik (Owner)</span>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Drawer Nav */}
        {mobileMenu && (
          <div className="border-b border-white/10 bg-[#040E1A] p-4 lg:hidden grid grid-cols-2 gap-2">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenu(false);
                  }}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                    activeTab === item.id
                      ? "bg-[#29D9F2]/15 text-[#29D9F2]"
                      : "bg-white/5 text-[#AAB8C5]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00C9B7]">
                {activeShop.city} • {activeShop.branch}
              </p>
              <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                {SIDEBAR_ITEMS.find((s) => s.id === activeTab)?.label ?? "Overview"}
              </h1>
            </div>
            {searchQuery && (
              <span className="rounded-full bg-white/8 px-3 py-1 text-xs text-[#29D9F2]">
                Filter active: “{searchQuery}”
              </span>
            )}
          </div>

          {renderPanel()}
        </main>
      </div>
    </div>
  );
}
