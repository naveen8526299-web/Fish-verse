"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard,
  Store,
  Package,
  Users,
  Fish,
  CreditCard,
  Bike,
  LifeBuoy,
  Tag,
  Gift,
  Megaphone,
  Star,
  BarChart3,
  Settings,
  Bell,
  ScrollText,
  ShieldCheck,
  LogOut,
  Eye,
  Menu,
  X,
  AlertTriangle,
  MessageSquare,
  Wallet,
  Sliders,
  Globe,
  PanelLeftClose,
  PanelLeftOpen,
  UserPlus,
  MapPin,
  Search,
} from "lucide-react";
import { NotificationBell } from "@/components/shared/NotificationBell";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useDashboardTheme } from "@/components/ui/dashboard-theme";
import {
  ADMIN_ROLE_LABELS,
  hasPerm,
  type AdminResource,
  type AdminSessionUser,
} from "@/lib/admin-types";
import { toast } from "sonner";

const NAV_ITEMS: Array<{
  href: string;
  label: string;
  resource: AdminResource;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { href: "/admin", label: "Overview", resource: "overview", icon: LayoutDashboard },
  { href: "/admin/requests", label: "Registration Requests", resource: "shops", icon: UserPlus },
  { href: "/admin/growth", label: "Growth & Leads CRM", resource: "shops", icon: BarChart3 },
  { href: "/admin/partner-success", label: "Partner Success", resource: "shops", icon: ShieldCheck },
  { href: "/admin/shops", label: "Shops", resource: "shops", icon: Store },
  { href: "/admin/orders", label: "Orders", resource: "orders", icon: Package },
  { href: "/admin/customers", label: "Customers", resource: "customers", icon: Users },
  { href: "/admin/catalogue", label: "Catalogue", resource: "catalogue", icon: Fish },
  { href: "/admin/categories", label: "Categories & Compliance", resource: "settings", icon: Sliders },
  { href: "/admin/finance", label: "Finance & Plans", resource: "finance", icon: CreditCard },
  { href: "/admin/payments", label: "Renewals & UTR", resource: "finance", icon: Wallet },
  { href: "/admin/delivery", label: "Delivery", resource: "delivery", icon: Bike },
  { href: "/admin/support", label: "Support", resource: "support", icon: LifeBuoy },
  { href: "/admin/complaints", label: "Complaints", resource: "support", icon: AlertTriangle },
  { href: "/admin/offers", label: "Offers & Banners", resource: "offers", icon: Tag },
  { href: "/admin/loyalty", label: "Loyalty & Retention", resource: "settings", icon: Gift },
  { href: "/admin/ads", label: "Ads & Sponsored", resource: "offers", icon: Megaphone },
  { href: "/admin/messages", label: "Shop Messages", resource: "content", icon: MessageSquare },
  { href: "/admin/content", label: "Content & Comms", resource: "content", icon: Megaphone },
  { href: "/admin/corporate", label: "Corporate & PR", resource: "content", icon: Globe },
  { href: "/admin/reviews", label: "Reviews", resource: "reviews", icon: Star },
  { href: "/admin/analytics", label: "Analytics", resource: "analytics", icon: BarChart3 },
  { href: "/admin/ai-insights", label: "AI Insights", resource: "analytics", icon: ShieldCheck },
  { href: "/admin/alerts", label: "Alerts", resource: "alerts", icon: Bell },
  { href: "/admin/audit-logs", label: "Audit Logs", resource: "audit_logs", icon: ScrollText },
  { href: "/admin/compliance", label: "Legal & Compliance", resource: "settings", icon: ShieldCheck },
  { href: "/admin/features", label: "Feature Switches", resource: "settings", icon: Sliders },
  { href: "/admin/seo", label: "SEO Manager", resource: "settings", icon: Globe },
  { href: "/admin/locations", label: "Locations & Areas", resource: "settings", icon: MapPin },
  { href: "/admin/system-health", label: "System Health", resource: "settings", icon: ShieldCheck },
  { href: "/admin/settings", label: "Settings", resource: "settings", icon: Settings },
];

export function AdminShell({
  resource,
  title,
  subtitle,
  children,
}: {
  resource: AdminResource;
  title: string;
  subtitle?: string;
  children: (ctx: { user: AdminSessionUser; refreshAuth: () => Promise<void> }) => React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme } = useDashboardTheme();
  const [user, setUser] = useState<AdminSessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [navSearch, setNavSearch] = useState("");
  const [openAlerts, setOpenAlerts] = useState(0);
  const [pendingShopRequests, setPendingShopRequests] = useState(0);
  const [idleWarnOpen, setIdleWarnOpen] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("fisso-admin-sidebar-collapsed") === "1") {
        setSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("fisso-admin-sidebar-collapsed", next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/auth/me", { cache: "no-store" });
      const data = (await res.json()) as {
        authenticated: boolean;
        needsBootstrap?: boolean;
        user?: AdminSessionUser;
      };
      if (!data.authenticated || !data.user) {
        router.replace("/admin/login");
        return;
      }
      if (data.user.aal !== "aal2") {
        router.replace(data.user.totpEnabled ? "/admin/mfa-verify" : "/admin/mfa-setup");
        return;
      }
      setUser(data.user);
      setLoading(false);
    } catch {
      router.replace("/admin/login");
    }
  }, [router]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/admin/alerts", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (typeof d?.openCount === "number") setOpenAlerts(d.openCount);
      })
      .catch(() => {});
    fetch("/api/admin/shops?limit=1&status=all", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (typeof d?.pendingCount === "number") setPendingShopRequests(d.pendingCount);
      })
      .catch(() => {});
  }, [user, pathname]);

  // Inactivity session timeout (20 min warning -> 30 min auto sign-out)
  useEffect(() => {
    if (!user) return;
    let warnTimer: ReturnType<typeof setTimeout>;
    let logoutTimer: ReturnType<typeof setTimeout>;
    const warnMs = (user.idleWarnMinutes || 20) * 60_000;
    const outMs = (user.idleLogoutMinutes || 30) * 60_000;

    const resetTimers = () => {
      setIdleWarnOpen(false);
      clearTimeout(warnTimer);
      clearTimeout(logoutTimer);
      warnTimer = setTimeout(() => setIdleWarnOpen(true), warnMs);
      logoutTimer = setTimeout(async () => {
        await fetch("/api/admin/auth/logout", { method: "POST" });
        router.replace("/admin/login?reason=idle");
      }, outMs);
    };

    const events = ["mousedown", "keydown", "touchstart", "scroll"];
    events.forEach((e) => window.addEventListener(e, resetTimers, { passive: true }));
    resetTimers();
    return () => {
      clearTimeout(warnTimer);
      clearTimeout(logoutTimer);
      events.forEach((e) => window.removeEventListener(e, resetTimers));
    };
  }, [user, router]);

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.replace("/admin/login");
  };

  const toggleSupportMode = async () => {
    if (!user) return;
    const next = !user.readOnlySupport;
    const res = await fetch("/api/admin/auth/support-mode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: next }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      toast.error(err.error || "Could not toggle read-only mode.");
      return;
    }
    toast.success(next ? "Read-Only Support Mode enabled (logged)" : "Read-Only Support Mode exited");
    await loadSession();
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#06101C] text-slate-200">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
          <p className="text-sm font-medium text-slate-300">Verifying Fisso Ops session &amp; 2FA…</p>
        </div>
      </div>
    );
  }

  const permittedNav = NAV_ITEMS.filter((item) => hasPerm(user.permissions, item.resource, "view"));
  const canViewThis = hasPerm(user.permissions, resource, "view");
  const canToggleReadOnly = ["super_admin", "admin", "customer_care"].includes(user.role);

  return (
    <div className="flex min-h-screen bg-[#06101C] text-slate-100">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex shrink-0 flex-col border-r border-white/10 bg-[#040C16] transition-[width] duration-200 ${
          sidebarCollapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <div
          className={`flex items-center border-b border-white/10 py-4 ${
            sidebarCollapsed ? "justify-center px-2" : "justify-between gap-2 px-4"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative h-9 w-9 overflow-hidden rounded-xl ring-1 ring-cyan-400/40 shrink-0">
              <Image src="/icons/customer-logo.webp" alt="Fisso Ops" fill sizes="36px" className="object-cover" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="font-display text-sm font-extrabold text-white truncate">Fisso Ops</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                  Control Center
                </p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto p-3 space-y-1">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="mb-2 flex min-h-[42px] w-full items-center justify-center rounded-xl bg-white/5 text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
          {!sidebarCollapsed && (
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                placeholder="Jump to module..."
                aria-label="Search admin modules"
                className="w-full min-h-[34px] rounded-xl bg-white/5 pl-8 pr-2.5 text-xs text-white placeholder:text-slate-400 ring-1 ring-white/10 focus:outline-none focus:ring-cyan-400/50"
              />
            </div>
          )}
          {permittedNav
            .filter((item) => !navSearch.trim() || item.label.toLowerCase().includes(navSearch.trim().toLowerCase()))
            .map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={sidebarCollapsed ? item.label : undefined}
                aria-label={sidebarCollapsed ? item.label : undefined}
                className={`relative flex min-h-[42px] items-center rounded-xl py-2 text-sm font-semibold transition-colors ${
                  sidebarCollapsed ? "justify-center px-2" : "justify-between gap-2.5 px-3"
                } ${
                  active
                    ? "bg-cyan-500/15 text-cyan-200 ring-1 ring-cyan-400/35"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className={`flex items-center min-w-0 ${sidebarCollapsed ? "justify-center" : "gap-2.5"}`}>
                  <Icon className="h-4 w-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </span>
                {item.resource === "alerts" && openAlerts > 0 && (
                  <span
                    className={`rounded-full bg-rose-500 text-[10px] font-extrabold text-white ${
                      sidebarCollapsed
                        ? "absolute right-1.5 top-1.5 px-1 leading-tight"
                        : "px-2 py-0.5"
                    }`}
                  >
                    {openAlerts}
                  </span>
                )}
                {item.href === "/admin/requests" && pendingShopRequests > 0 && (
                  <span
                    className={`rounded-full bg-amber-500 text-[10px] font-extrabold text-[#061526] ${
                      sidebarCollapsed
                        ? "absolute right-1.5 top-1.5 px-1 leading-tight"
                        : "px-2 py-0.5"
                    }`}
                  >
                    {pendingShopRequests}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 space-y-2">
          {!sidebarCollapsed && (
            <div className="rounded-xl bg-white/5 px-3 py-2.5">
              <p className="truncate text-xs font-bold text-white">{user.fullName}</p>
              <p className="truncate text-[11px] text-slate-400">{user.email}</p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className="rounded-md bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-200">
                  {ADMIN_ROLE_LABELS[user.role]}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                  <ShieldCheck className="h-3 w-3" /> AAL2
                </span>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={sidebarCollapsed ? "Sign Out" : undefined}
            aria-label="Sign Out"
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-white/5 text-xs font-bold text-slate-200 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile/Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex w-72 flex-col bg-[#040C16] border-r border-white/10">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
              <span className="font-display text-sm font-extrabold text-white">Fisso Ops</span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {!sidebarCollapsed && (
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                placeholder="Jump to module..."
                aria-label="Search admin modules"
                className="w-full min-h-[34px] rounded-xl bg-white/5 pl-8 pr-2.5 text-xs text-white placeholder:text-slate-400 ring-1 ring-white/10 focus:outline-none focus:ring-cyan-400/50"
              />
            </div>
          )}
          {permittedNav
            .filter((item) => !navSearch.trim() || item.label.toLowerCase().includes(navSearch.trim().toLowerCase()))
            .map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 text-sm font-semibold ${
                      active ? "bg-cyan-500/15 text-cyan-200" : "text-slate-300 hover:bg-white/5"
                    }`}
                  >
                    <Icon className="h-4 w-4" /> {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-white/10 p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-white/10 text-sm font-bold text-white"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Persistent Read-Only Support Banner */}
        {user.readOnlySupport && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 bg-amber-500 px-4 py-2 text-xs font-extrabold text-[#061526]"
          >
            <span className="inline-flex items-center gap-2">
              <Eye className="h-4 w-4" />
              READ-ONLY SUPPORT MODE ACTIVE — All write actions are disabled on frontend &amp; server.
            </span>
            <button
              type="button"
              onClick={toggleSupportMode}
              className="rounded-lg bg-[#061526] px-2.5 py-1 text-[11px] font-bold text-amber-300 cursor-pointer"
            >
              Exit Read-Only
            </button>
          </div>
        )}

        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#06101C]/95 backdrop-blur-md px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-white truncate">
                {title}
              </h1>
              {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            {canToggleReadOnly && (
              <button
                type="button"
                onClick={toggleSupportMode}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold ring-1 cursor-pointer ${
                  user.readOnlySupport
                    ? "bg-amber-400/20 text-amber-200 ring-amber-400/50"
                    : "bg-white/5 text-slate-200 ring-white/15 hover:bg-white/10"
                }`}
              >
                <Eye className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {user.readOnlySupport ? "Support View On" : "View as Read-Only"}
                </span>
              </button>
            )}
            <NotificationBell role="super_admin" theme={theme} />
            <Link
              href="/admin/alerts"
              aria-label={`Alerts (${openAlerts} open)`}
              className="relative inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/15 hover:bg-white/10"
            >
              <Bell className="h-4 w-4 text-slate-200" />
              {openAlerts > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-rose-500 px-1.5 text-[10px] font-extrabold text-white">
                  {openAlerts}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-6">
          {!canViewThis ? (
            <div className="rounded-2xl bg-rose-500/10 p-8 text-center ring-1 ring-rose-400/30 space-y-2">
              <AlertTriangle className="h-8 w-8 text-rose-400 mx-auto" />
              <h2 className="text-lg font-bold text-white">Access Denied (403)</h2>
              <p className="text-sm text-slate-300">
                Your role ({ADMIN_ROLE_LABELS[user.role]}) does not have permission to view{" "}
                <strong>{resource}</strong>.
              </p>
            </div>
          ) : (
            children({ user, refreshAuth: loadSession })
          )}
        </main>
      </div>

      {/* Idle Warning Modal */}
      {idleWarnOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0B1D30] p-6 ring-1 ring-amber-400/40 space-y-4">
            <h2 className="text-base font-bold text-amber-200">Session Expiring Soon</h2>
            <p className="text-sm text-slate-300">
              You have been inactive. Your Fisso Ops session will sign out automatically at{" "}
              {user.idleLogoutMinutes} minutes.
            </p>
            <button
              type="button"
              onClick={() => setIdleWarnOpen(false)}
              className="min-h-[42px] w-full rounded-xl bg-cyan-500 text-sm font-bold text-[#061526] cursor-pointer"
            >
              Stay Signed In
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
