"use client";

import { useEffect, useState, useCallback } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag } from "@/components/admin/AdminBadges";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import Link from "next/link";
import { FlaskConical, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useDashboardTheme } from "@/components/ui/dashboard-theme";

interface OverviewData {
  kpis: {
    todayOrders: number;
    gmv: number;
    platformRevenue: number;
    activeShops: number;
    availableProducts?: number;
    lowStockProducts?: number;
    newOrders?: number;
    preparingOrders?: number;
    completedOrders?: number;
    cancelledOrders?: number;
    activeCustomers: number;
    newSignups: number;
    pendingApprovals: number;
    openComplaints: number;
    failedPayments: number;
    openAlerts: number;
    activeSubscriptions?: number;
    subscriptionMrr?: number;
  };
  syncStats?: { shopsSynced: number; ordersSynced: number; customersSynced: number } | null;
  trend: Array<{ day: string; orders: number; gmv: number }>;
}

export default function AdminOverviewPage() {
  const { theme } = useDashboardTheme();
  const isLight = theme === "light";
  const [range, setRange] = useState<"today" | "7d" | "30d" | "custom">("7d");
  const [customDays, setCustomDays] = useState(14);
  const [includeDemo, setIncludeDemo] = useState(false);
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        range,
        includeDemo: String(includeDemo),
        days: String(customDays),
      });
      const res = await fetch(`/api/admin/overview?${qs}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [range, includeDemo, customDays]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminShell
      resource="overview"
      title="Operations Overview"
      subtitle="Live Fisso marketplace health, GMV, approvals, complaints & alerts"
    >
      {() => {
        const k = data?.kpis;

        return (
          <div className="space-y-6">
            {/* Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
              <div className="flex flex-wrap items-center gap-2">
                {(["today", "7d", "30d", "custom"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={`min-h-[40px] rounded-xl px-3.5 text-xs font-bold uppercase cursor-pointer ${
                      range === r
                        ? "bg-cyan-500 text-[#061526]"
                        : "bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    {r === "today" ? "Today" : r === "7d" ? "7D" : r === "30d" ? "30D" : "Custom"}
                  </button>
                ))}
                {range === "custom" && (
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={customDays}
                    onChange={(e) => setCustomDays(Math.max(1, Number(e.target.value) || 7))}
                    aria-label="Custom days"
                    className="w-20 min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs font-mono text-white ring-1 ring-white/15"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    await load();
                    toast.success("Synced live storefront shops, orders & customers!");
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-500/15 px-3 text-xs font-bold text-cyan-200 ring-1 ring-cyan-400/35 hover:bg-cyan-500/25 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Sync Live Data
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeDemo((v) => !v)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold ring-1 cursor-pointer ${
                    includeDemo
                      ? "bg-violet-500/20 text-violet-200 ring-violet-400/40"
                      : "bg-emerald-500/20 text-emerald-200 ring-emerald-400/40"
                  }`}
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  {includeDemo ? "Include Archived Demo" : "Real Production Data Only"}
                </button>
              </div>
            </div>

            {/* KPI Cards (Clickable Quick Navigation) */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {[
                { label: "Today's Orders", value: k ? k.todayOrders.toLocaleString("en-IN") : "—", href: "/admin/orders" },
                { label: "GMV", value: k ? `₹${k.gmv.toLocaleString("en-IN")}` : "—", href: "/admin/analytics" },
                { label: "Platform Revenue", value: k ? `₹${k.platformRevenue.toLocaleString("en-IN")}` : "—", href: "/admin/finance" },
                { label: "Active Subs / MRR", value: k ? `${k.activeSubscriptions ?? 0} • ₹${(k.subscriptionMrr ?? 0).toLocaleString("en-IN")}` : "—", href: "/admin/finance", accent: "text-cyan-300" },
                { label: "Active Shops", value: k ? String(k.activeShops) : "—", href: "/admin/shops" },
                { label: "Pending Approvals", value: k ? String(k.pendingApprovals) : "—", href: "/admin/shops", accent: "text-amber-300" },
                { label: "Products Available", value: k ? String(k.availableProducts ?? 0) : "—", href: "/admin/catalogue", accent: "text-emerald-300" },
                { label: "Low / Out of Stock", value: k ? String(k.lowStockProducts ?? 0) : "—", href: "/admin/catalogue", accent: "text-amber-300" },
                { label: "New Orders", value: k ? String(k.newOrders ?? 0) : "—", href: "/admin/orders", accent: "text-cyan-300" },
                { label: "Preparing / Dispatch", value: k ? String(k.preparingOrders ?? 0) : "—", href: "/admin/orders", accent: "text-sky-300" },
                { label: "Completed Orders", value: k ? String(k.completedOrders ?? 0) : "—", href: "/admin/orders", accent: "text-emerald-300" },
                { label: "Cancelled Orders", value: k ? String(k.cancelledOrders ?? 0) : "—", href: "/admin/orders", accent: "text-rose-300" },
                { label: "Active Customers", value: k ? k.activeCustomers.toLocaleString("en-IN") : "—", href: "/admin/customers" },
                { label: "New Sign-ups", value: k ? String(k.newSignups) : "—", href: "/admin/customers" },
                { label: "Open Complaints", value: k ? String(k.openComplaints) : "—", href: "/admin/support", accent: "text-rose-300" },
                { label: "Failed Payments", value: k ? String(k.failedPayments) : "—", href: "/admin/orders", accent: "text-rose-300" },
                { label: "Open Alerts", value: k ? String(k.openAlerts) : "—", href: "/admin/alerts", accent: "text-orange-300" },
              ].map((card) => (
                <Link
                  key={card.label}
                  href={card.href}
                  className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 hover:ring-cyan-400/40 transition-colors space-y-1.5 block"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-400">{card.label}</span>
                    {includeDemo && <DemoTag isDemo />}
                  </div>
                  <p className={`font-mono text-2xl font-extrabold ${card.accent || "text-white"}`}>
                    {loading ? "…" : card.value}
                  </p>
                </Link>
              ))}
            </div>

            {/* Trend Chart */}
            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">Daily Orders &amp; GMV Trend</h2>
                  <p className="text-xs text-slate-400">
                    {includeDemo
                      ? "Includes isolated Coimbatore demo ops rows (is_demo = true)."
                      : "Showing real production records only."}
                  </p>
                </div>
                {includeDemo && <DemoTag isDemo />}
              </div>

              <div className="h-72 w-full">
                {data && data.trend.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.trend}>
                      <defs>
                        <linearGradient id="gmvGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.45} />
                          <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={isLight ? "#E2E8F0" : "rgba(255,255,255,0.08)"}
                      />
                      <XAxis dataKey="day" stroke={isLight ? "#475569" : "#94A3B8"} fontSize={12} />
                      <YAxis stroke={isLight ? "#475569" : "#94A3B8"} fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isLight ? "#FFFFFF" : "#061526",
                          border: isLight ? "1px solid #E2E8F0" : "1px solid rgba(255,255,255,0.15)",
                          borderRadius: "12px",
                          color: isLight ? "#0F172A" : "#FFFFFF",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="gmv"
                        name="GMV (₹)"
                        stroke={isLight ? "#0284C7" : "#22D3EE"}
                        fillOpacity={1}
                        fill="url(#gmvGrad)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-slate-400">
                    No trend data yet for the selected period.
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      }}
    </AdminShell>
  );
}
