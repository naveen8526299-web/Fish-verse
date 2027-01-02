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
import { Download, FlaskConical, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useDashboardTheme } from "@/components/ui/dashboard-theme";
import { escapeCsvCell } from "@/lib/partner-dashboard-utils";
import type { AdminFinancialSummary } from "@/lib/admin-overview-utils";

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
  financialBreakdown?: AdminFinancialSummary;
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
                <button
                  type="button"
                  disabled={!data?.financialBreakdown}
                  onClick={() => {
                    const fb = data?.financialBreakdown;
                    if (!fb || !k) return;
                    const rows = [
                      ["Category", "Metric", "Value", "Note"],
                      ["Marketplace Sales", "Total Order Value (INR)", fb.marketplaceSales.totalOrderValue, "Shop money - NOT FissoFish profit"],
                      ["Marketplace Sales", "Completed Order Value (INR)", fb.marketplaceSales.completedOrderValue, ""],
                      ["Marketplace Sales", "Cancelled Order Value (INR)", fb.marketplaceSales.cancelledOrderValue, ""],
                      ["Marketplace Sales", "Refunded Order Value (INR)", fb.marketplaceSales.refundedOrderValue, ""],
                      ["Platform Revenue", "Platform Fees (INR)", fb.platformRevenue.platformFees, ""],
                      ["Platform Revenue", "Subscription Income (INR)", fb.platformRevenue.subscriptionIncome, "Approved payments only"],
                      ["Platform Revenue", "Paid Ad Income (INR)", fb.platformRevenue.adIncome, ""],
                      ["Platform Revenue", "Total Platform Income (INR)", fb.platformRevenue.totalPlatformIncome, "NOT net profit"],
                      ["Promo Funding", "Platform-Funded Discounts (INR)", fb.promotionalFunding.platformFundedDiscounts, "FissoFish cost"],
                      ["Promo Funding", "Partner-Funded Discounts (INR)", fb.promotionalFunding.partnerFundedDiscounts, "Shop owner cost"],
                    ];
                    const csv = rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
                    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `fissofish-platform-overview-${range}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white ring-1 ring-white/15 hover:bg-white/15 cursor-pointer disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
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

            {/* Strict 4-Bucket Financial Separation (Marketplace Sales vs Platform Income vs Promo Funding) */}
            {data?.financialBreakdown && (
              <div className="space-y-3">
                <div className="grid gap-3 md:grid-cols-3 text-xs">
                  <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-sky-500/30 space-y-1.5">
                    <p className="font-extrabold text-sky-300 uppercase">A. Marketplace Sales (Shop Money)</p>
                    <p className="text-slate-300">Total Order Value: <strong className="font-mono text-white">₹{data.financialBreakdown.marketplaceSales.totalOrderValue.toLocaleString("en-IN")}</strong></p>
                    <p className="text-slate-400">Completed: ₹{data.financialBreakdown.marketplaceSales.completedOrderValue.toLocaleString("en-IN")} • Cancelled: ₹{data.financialBreakdown.marketplaceSales.cancelledOrderValue.toLocaleString("en-IN")} • Refunded: ₹{data.financialBreakdown.marketplaceSales.refundedOrderValue.toLocaleString("en-IN")}</p>
                  </div>
                  <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-emerald-500/30 space-y-1.5">
                    <p className="font-extrabold text-emerald-300 uppercase">B. Platform Revenue (FissoFish)</p>
                    <p className="text-slate-300">Total Platform Income: <strong className="font-mono text-emerald-200">₹{data.financialBreakdown.platformRevenue.totalPlatformIncome.toLocaleString("en-IN")}</strong></p>
                    <p className="text-slate-400">Fees: ₹{data.financialBreakdown.platformRevenue.platformFees} • Subs: ₹{data.financialBreakdown.platformRevenue.subscriptionIncome} • Ads: ₹{data.financialBreakdown.platformRevenue.adIncome}</p>
                  </div>
                  <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-amber-500/30 space-y-1.5">
                    <p className="font-extrabold text-amber-300 uppercase">C. Promo Discount Funding</p>
                    <p className="text-slate-300">FissoFish-Funded: <strong className="font-mono text-white">₹{data.financialBreakdown.promotionalFunding.platformFundedDiscounts}</strong></p>
                    <p className="text-slate-400">Partner-Funded (Shop Pays): ₹{data.financialBreakdown.promotionalFunding.partnerFundedDiscounts}</p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">{data.financialBreakdown.definitionNote}</p>

                <div className="grid gap-4 md:grid-cols-3 text-xs">
                  <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2">
                    <p className="font-extrabold text-white uppercase">Top Shops ({range})</p>
                    {data.financialBreakdown.topShops.length === 0 ? (
                      <p className="text-slate-400">No orders in selected range.</p>
                    ) : (
                      data.financialBreakdown.topShops.map((s) => (
                        <div key={s.shopId} className="flex justify-between border-b border-white/5 py-1 text-slate-300">
                          <span className="truncate pr-2">{s.shopName}</span>
                          <span className="font-mono text-white shrink-0">₹{s.revenue.toLocaleString("en-IN")} ({s.orders})</span>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2">
                    <p className="font-extrabold text-white uppercase">Category Sales ({range})</p>
                    {data.financialBreakdown.categoryBreakdown.length === 0 ? (
                      <p className="text-slate-400">No category sales in range.</p>
                    ) : (
                      data.financialBreakdown.categoryBreakdown.map((c) => (
                        <div key={c.category} className="flex justify-between border-b border-white/5 py-1 text-slate-300">
                          <span className="capitalize">{c.category}</span>
                          <span className="font-mono text-white">₹{c.revenue.toLocaleString("en-IN")} ({c.orders})</span>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2">
                    <p className="font-extrabold text-white uppercase">Best Sellers ({range})</p>
                    {data.financialBreakdown.topProducts.length === 0 ? (
                      <p className="text-slate-400">No products sold in range.</p>
                    ) : (
                      data.financialBreakdown.topProducts.map((p) => (
                        <div key={p.productId} className="flex justify-between border-b border-white/5 py-1 text-slate-300">
                          <span className="truncate pr-2">{p.name}</span>
                          <span className="font-mono text-white shrink-0">₹{p.revenue.toLocaleString("en-IN")}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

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
