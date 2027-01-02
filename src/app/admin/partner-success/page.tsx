"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { CheckCircle2, RefreshCw, Sparkles } from "lucide-react";

interface PartnerRow {
  shopId: string;
  shopName: string;
  slug: string;
  area: string;
  status: string;
  productCount: number;
  inStockCount: number;
  withPhotoCount: number;
  orders30d: number;
  pendingOrders: number;
  gmv30dInr: number;
  fulfillmentReady: boolean;
  recommendations: string[];
}

interface SummaryPayload {
  generatedAt: string;
  windowDays: number;
  partners: PartnerRow[];
  managementSummary: {
    topCategory: { category: string; gmvInr: number } | null;
    activeShopsWithOrders: number;
    inactiveActiveShops: number;
    repeatPurchaseRatePct: number | null;
    uniqueOrderingCustomers30d: number;
    topProducts: Array<{ name: string; count: number; sales: number }>;
    note: string;
  };
}

export default function AdminPartnerSuccessPage() {
  const [data, setData] = useState<SummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/partner-success", { cache: "no-store" });
      if (res.ok) setData((await res.json()) as SummaryPayload);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminShell
      resource="shops"
      title="Partner Success & 30-Day Management Summary"
      subtitle="Transparent operational health checklists & real 30-day metrics (never auto-penalises shops)"
    >
      {() => (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              {data ? `Generated ${new Date(data.generatedAt).toLocaleString("en-IN")}` : "Loading partner metrics…"}
            </p>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 text-xs font-extrabold text-[#061526] cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>

          {data && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
                  <p className="text-[11px] font-bold text-slate-400">Top Category (30d GMV)</p>
                  <p className="text-lg font-extrabold text-white mt-1 capitalize">
                    {data.managementSummary.topCategory
                      ? `${data.managementSummary.topCategory.category} (₹${data.managementSummary.topCategory.gmvInr.toLocaleString("en-IN")})`
                      : "No orders yet"}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
                  <p className="text-[11px] font-bold text-slate-400">Shops w/ Orders / Inactive</p>
                  <p className="font-mono text-2xl font-extrabold text-white mt-1">
                    {data.managementSummary.activeShopsWithOrders} / {data.managementSummary.inactiveActiveShops}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
                  <p className="text-[11px] font-bold text-slate-400">Repeat Purchase Rate (30d)</p>
                  <p className="font-mono text-2xl font-extrabold text-white mt-1">
                    {data.managementSummary.repeatPurchaseRatePct !== null
                      ? `${data.managementSummary.repeatPurchaseRatePct}%`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
                  <p className="text-[11px] font-bold text-slate-400">Ordering Customers (30d)</p>
                  <p className="font-mono text-2xl font-extrabold text-white mt-1">
                    {data.managementSummary.uniqueOrderingCustomers30d}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                <h2 className="text-sm font-extrabold text-white">Shop Operational Health Checklist</h2>
                <div className="space-y-3">
                  {data.partners.map((p) => (
                    <div key={p.shopId} className="rounded-xl bg-[#061526] p-4 ring-1 ring-white/10 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <Link href={`/shop/${encodeURIComponent(p.slug)}`} className="font-bold text-sm text-cyan-200 hover:underline">
                            {p.shopName}
                          </Link>
                          <span className="ml-2 text-slate-400">{p.area} • {p.status}</span>
                        </div>
                        <div className="flex flex-wrap gap-3 font-mono text-slate-300">
                          <span>Products: {p.inStockCount}/{p.productCount} in stock</span>
                          <span>Photos: {p.withPhotoCount}/{p.productCount}</span>
                          <span>30d Orders: {p.orders30d} (₹{p.gmv30dInr.toLocaleString("en-IN")})</span>
                          <span>Pending: {p.pendingOrders}</span>
                        </div>
                      </div>
                      {p.recommendations.length === 0 ? (
                        <p className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" /> All operational readiness checks look healthy.
                        </p>
                      ) : (
                        <ul className="flex flex-wrap gap-1.5 pt-1">
                          {p.recommendations.map((tip) => (
                            <li key={tip} className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200">
                              <Sparkles className="h-3 w-3" /> {tip}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">{data.managementSummary.note}</p>
              </div>
            </>
          )}
        </div>
      )}
    </AdminShell>
  );
}
