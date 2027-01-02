"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Download,
  IndianRupee,
  Megaphone,
  Package,
  Plus,
  QrCode,
  ShoppingBag,
  Users,
} from "lucide-react";
import type {
  OnboardingChecklistResult,
  PartnerFinancialBreakdown,
} from "@/lib/partner-dashboard-utils";
import { escapeCsvCell } from "@/lib/partner-dashboard-utils";

interface OverviewResponse {
  shopId: string;
  shopName: string;
  shopStatus: string;
  inventory: {
    totalProducts: number;
    availableProducts: number;
    lowStockProducts: number;
    outOfStockProducts: number;
    collectionsCount: number;
  };
  campaignTraffic: {
    impressions: number;
    clicks: number;
    productViews: number;
    ordersAttributed: number;
    note: string;
  };
  financials: PartnerFinancialBreakdown;
  recentCustomers: Array<{
    name: string;
    phoneLast4: string;
    orders: number;
    totalSpent: number;
    lastOrderAt: string;
  }>;
  onboarding: OnboardingChecklistResult;
}

export function PartnerOverviewAndOnboarding({
  shopName,
  onAddProduct,
  onNavigate,
}: {
  shopName: string;
  onAddProduct: () => void;
  onNavigate: (tab: "today" | "items" | "orders" | "bills" | "shop", sub?: string) => void;
}) {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [chartTab, setChartTab] = useState<"daily" | "category" | "products">("daily");
  const [checklistOpen, setChecklistOpen] = useState<boolean | null>(null);
  const [customersOpen, setCustomersOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/partner/overview", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as OverviewResponse;
        setData(json);
      }
    } catch {
      // keep existing UI operational even if overview fetch hiccups
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = () => {
    if (!data) return;
    const f = data.financials;
    const rows = [
      ["Metric", "Value (INR / Count)", "Notes"],
      ["Shop", data.shopName, ""],
      ["Today Orders (IST)", f.todayOrders, "Excludes Cancelled/Rejected"],
      ["Today Gross Sales (INR)", f.todayRevenue, "NOT net profit"],
      ["Monthly Gross Sales (INR)", f.monthlyRevenue, "Current IST month"],
      ["Total Orders", f.totalOrders, "All time"],
      ["Total Gross Sales (INR)", f.totalGrossSales, "Excludes Cancelled/Rejected"],
      ["Total Discounts (INR)", f.totalDiscounts, ""],
      ["Net Order Value (INR)", f.netOrderValue, "Gross minus Discounts"],
      ["Cancelled Order Value (INR)", f.cancelledValue, ""],
      ["Average Order Value (INR)", f.avgOrderValue, ""],
      ["Completion Rate (%)", f.completionRatePct, ""],
      ["Cancellation Rate (%)", f.cancellationRatePct, ""],
      [],
      ["Date (IST)", "Orders", "Gross Sales (INR)"],
      ...f.dailySeries.map((d) => [d.date, d.orders, d.revenue]),
      [],
      ["Category", "Orders", "Kg Sold", "Gross Sales (INR)"],
      ...f.categorySales.map((c) => [c.category, c.orders, c.kgSold, c.revenue]),
    ];
    const csv = rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${shopName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-sales-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const showChecklist =
    checklistOpen !== null
      ? checklistOpen
      : data
      ? !data.onboarding.allCoreComplete
      : false;

  const maxDailyRev = Math.max(
    1,
    ...(data?.financials.dailySeries.map((d) => d.revenue) || [1])
  );
  const maxCatRev = Math.max(
    1,
    ...(data?.financials.categorySales.map((c) => c.revenue) || [1])
  );
  const maxProdRev = Math.max(
    1,
    ...(data?.financials.topProducts.map((p) => p.revenue) || [1])
  );

  return (
    <div className="space-y-4">
      {/* 1-Tap Mobile-First Quick Actions Bar */}
      <div className="rounded-3xl bg-[#102B2E] p-3.5 sm:p-4 text-white">
        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 mb-2.5">
          Quick Actions (1 Tap on Phone)
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={onAddProduct}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-3 text-xs sm:text-sm font-extrabold text-[#06201D] hover:bg-emerald-300 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" /> Add Product
          </button>
          <button
            type="button"
            onClick={() => onNavigate("orders", "new")}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-white px-3 text-xs sm:text-sm font-extrabold text-[#102B2E] hover:bg-emerald-50 cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4 shrink-0 text-[#205651]" />
            Orders{data ? ` (${data.financials.statusCounts.new} new)` : ""}
          </button>
          <button
            type="button"
            onClick={() => onNavigate("shop", "seo")}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-white/12 px-3 text-xs sm:text-sm font-extrabold text-white ring-1 ring-white/25 hover:bg-white/20 cursor-pointer"
          >
            <Package className="h-4 w-4 shrink-0" /> Store Design
          </button>
          <button
            type="button"
            onClick={() => onNavigate("shop", "ads")}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-white/12 px-3 text-xs sm:text-sm font-extrabold text-white ring-1 ring-white/25 hover:bg-white/20 cursor-pointer"
          >
            <QrCode className="h-4 w-4 shrink-0" /> Share QR &amp; Ads
          </button>
        </div>
      </div>

      {/* Onboarding Progress Checklist (auto-collapses once active & ready!) */}
      {data && (
        <div className="rounded-3xl bg-white ring-1 ring-[#DCE3DD] overflow-hidden">
          <button
            type="button"
            onClick={() => setChecklistOpen(!showChecklist)}
            className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer hover:bg-[#F8F7F2]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E7EFE9] font-mono text-sm font-extrabold text-[#102B2E]">
                {data.onboarding.completedCount}/{data.onboarding.totalCount}
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base font-extrabold text-[#102B2E] truncate">
                  {data.onboarding.allCoreComplete
                    ? "Your shop setup looks great!"
                    : "Shop Setup Checklist"}
                </p>
                <div className="mt-1 h-1.5 w-36 sm:w-52 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#205651] transition-all"
                    style={{ width: `${data.onboarding.progressPct}%` }}
                  />
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#205651] shrink-0">
              {showChecklist ? "Hide" : "View Steps"}
              {showChecklist ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </span>
          </button>
          {showChecklist && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 border-t border-slate-100 p-4">
              {data.onboarding.steps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onNavigate(step.actionTab, step.actionSub)}
                  className={`rounded-2xl p-3 text-left ring-1 transition flex items-start gap-2.5 cursor-pointer ${
                    step.done
                      ? "bg-emerald-50/60 ring-emerald-200"
                      : "bg-[#F8F7F2] ring-[#DCE3DD] hover:ring-[#205651]"
                  }`}
                >
                  {step.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 mt-0.5 text-slate-400" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#102B2E] flex items-center gap-1">
                      {step.label}
                      {!step.done && <ArrowRight className="h-3 w-3 text-[#205651]" />}
                    </p>
                    <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                      {step.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Real Database Performance Charts + Honest Financial Summary */}
      {data && (
        <div className="rounded-3xl bg-white p-4 sm:p-5 ring-1 ring-[#DCE3DD] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base sm:text-lg font-extrabold text-[#102B2E] flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-[#205651]" />
                Sales &amp; Order Overview (Real Data)
              </h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {data.financials.definitionNote}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(["daily", "category", "products"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setChartTab(k)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    chartTab === k
                      ? "bg-[#102B2E] text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {k === "daily" ? "Daily 7d" : k === "category" ? "Categories" : "Best Sellers"}
                </button>
              ))}
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1 rounded-xl bg-[#E7EFE9] px-3 py-1.5 text-xs font-extrabold text-[#102B2E] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            </div>
          </div>

          {/* Honest Order Status & Financial Breakdown Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-center">
            {[
              { label: "New Orders", val: data.financials.statusCounts.new },
              { label: "Processing", val: data.financials.statusCounts.processing + data.financials.statusCounts.ready },
              { label: "Completed", val: data.financials.statusCounts.delivered },
              { label: "Cancelled", val: data.financials.statusCounts.cancelled },
              { label: "Month Gross", val: `₹${data.financials.monthlyRevenue.toLocaleString("en-IN")}` },
              { label: "Avg Order", val: `₹${data.financials.avgOrderValue.toLocaleString("en-IN")}` },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl bg-[#F8F7F2] p-2.5 ring-1 ring-[#DCE3DD]">
                <p className="text-[10px] font-bold uppercase text-slate-500">{item.label}</p>
                <p className="font-mono text-base sm:text-lg font-extrabold text-[#102B2E]">{item.val}</p>
              </div>
            ))}
          </div>

          {/* Real Data Bar Visualizations */}
          {chartTab === "daily" && (
            <div className="grid grid-cols-7 gap-1.5 sm:gap-3 pt-2 items-end h-36">
              {data.financials.dailySeries.map((d) => {
                const heightPct = d.revenue > 0 ? Math.max(8, Math.round((d.revenue / maxDailyRev) * 100)) : 4;
                return (
                  <div key={d.date} className="flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[9px] sm:text-[10px] font-mono font-bold text-slate-600">
                      {d.revenue > 0 ? `₹${d.revenue}` : "—"}
                    </span>
                    <div
                      className={`w-full rounded-t-xl transition-all ${
                        d.revenue > 0 ? "bg-[#205651]" : "bg-slate-200"
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${d.label}: ${d.orders} orders, ₹${d.revenue}`}
                    />
                    <span className="text-[9px] sm:text-[10px] font-bold text-slate-500 truncate max-w-full">
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {chartTab === "category" && (
            <div className="space-y-2 pt-1">
              {data.financials.categorySales.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No completed category sales yet.</p>
              ) : (
                data.financials.categorySales.map((c) => (
                  <div key={c.category} className="space-y-1 text-xs">
                    <div className="flex justify-between font-bold text-[#102B2E]">
                      <span className="capitalize">{c.category}</span>
                      <span className="font-mono">₹{c.revenue.toLocaleString("en-IN")} • {c.orders} ord • {c.kgSold} kg</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#205651]"
                        style={{ width: `${Math.max(4, Math.round((c.revenue / maxCatRev) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {chartTab === "products" && (
            <div className="space-y-2 pt-1">
              {data.financials.topProducts.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No product sales recorded yet.</p>
              ) : (
                data.financials.topProducts.map((p) => (
                  <div key={p.productId} className="space-y-1 text-xs">
                    <div className="flex justify-between font-bold text-[#102B2E]">
                      <span className="truncate pr-2">{p.name}</span>
                      <span className="font-mono shrink-0">₹{p.revenue.toLocaleString("en-IN")} • {p.kgSold} kg</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-600"
                        style={{ width: `${Math.max(4, Math.round((p.revenue / maxProdRev) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1">
              <IndianRupee className="h-3.5 w-3.5 text-[#205651]" />
              Gross: ₹{data.financials.totalGrossSales} • Discounts: ₹{data.financials.totalDiscounts} • Net Order Value: ₹{data.financials.netOrderValue}
            </span>
            <span className="inline-flex items-center gap-1">
              <Megaphone className="h-3.5 w-3.5 text-amber-600" />
              Ad Views: {data.campaignTraffic.impressions} • Clicks: {data.campaignTraffic.clicks}
            </span>
          </div>

          {/* Expandable Shop-Level Customers Summary (Privacy-Safe last-4 phone) */}
          <div className="border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={() => setCustomersOpen((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-extrabold text-[#102B2E] py-1.5 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#205651]" />
                Recent Customers ({data.recentCustomers.length})
              </span>
              {customersOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {customersOpen && (
              data.recentCustomers.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">No orders yet.</p>
              ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {data.recentCustomers.map((c, idx) => (
                    <div
                      key={`${c.name}-${idx}`}
                      className="rounded-xl bg-[#F8F7F2] px-3 py-2 flex items-center justify-between text-xs ring-1 ring-[#DCE3DD]"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#102B2E] truncate">{c.name}</p>
                        <p className="text-[11px] text-slate-500">••••{c.phoneLast4} • {c.orders} order{c.orders === 1 ? "" : "s"}</p>
                      </div>
                      <span className="font-mono font-extrabold text-[#205651] shrink-0">
                        ₹{Math.round(c.totalSpent).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
