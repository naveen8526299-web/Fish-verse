"use client";

import { useEffect, useState } from "react";
import { Award, Repeat, ShieldCheck, TrendingUp } from "lucide-react";

interface GrowthResp {
  shopName: string;
  completedOrders: number;
  totalOrders: number;
  avgRating: number;
  reviewCount: number;
  tierProgress: {
    current: { slug: string; nameEn: string; nameTa: string; benefits: string[] };
    next: { slug: string; nameEn: string; nameTa: string; minCompletedOrders: number; minAvgRating: number } | null;
    progressPct: number;
  };
  repeatAnalytics: {
    totalCustomers: number;
    returningCustomers: number;
    newCustomers: number;
    retentionRatePct: number;
    completedRevenueInr: number;
    topProducts: Array<{ name: string; orders: number; revenue: number; grams: number }>;
  };
  activeOffersCount: number;
}

export function PartnerGrowthPanel({ lang = "en" }: { lang?: "en" | "ta" }) {
  const [data, setData] = useState<GrowthResp | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/partner/growth", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="h-40 rounded-3xl bg-slate-100 animate-pulse" />;
  }
  if (!data) {
    return (
      <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 text-sm text-slate-600">
        Partner growth metrics are unavailable right now.
      </div>
    );
  }

  const tp = data.tierProgress;
  const ra = data.repeatAnalytics;

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-gradient-to-br from-[#102B2E] via-[#173D3F] to-[#205651] p-5 sm:p-6 text-[#F8F7F2] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#E7EFE9] flex items-center gap-1.5">
              <Award className="h-4 w-4" />
              {lang === "ta" ? "கூட்டாளர் வளர்ச்சி நிலை" : "FissoFish Partner Growth"}
            </p>
            <h3 className="font-serif text-2xl font-medium mt-1">
              {lang === "ta" ? tp.current.nameTa : tp.current.nameEn}
            </h3>
            <p className="text-xs text-[#E7EFE9]/85 mt-0.5">
              {data.completedOrders} completed legitimate orders · Avg rating{" "}
              {data.avgRating.toFixed(1)} ({data.reviewCount} reviews)
            </p>
          </div>
          <span className="rounded-full bg-[#F2EAE0] px-3 py-1 text-xs font-extrabold text-[#4E3D28]">
            {data.activeOffersCount} active offer{data.activeOffersCount === 1 ? "" : "s"}
          </span>
        </div>

        {tp.next && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-[#E7EFE9]">
              <span>Next level: {lang === "ta" ? tp.next.nameTa : tp.next.nameEn}</span>
              <span>{tp.progressPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-[#F2EAE0]"
                style={{ width: `${Math.min(100, Math.max(4, tp.progressPct))}%` }}
              />
            </div>
            <p className="text-[11px] text-[#E7EFE9]/80">
              Goal: {tp.next.minCompletedOrders} completed orders &amp; {tp.next.minAvgRating}+ rating
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {tp.current.benefits.map((b) => (
            <span
              key={b}
              className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#F8F7F2]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#E7EFE9]" /> {b}
            </span>
          ))}
        </div>
      </div>

      {/* Repeat Customer KPIs (Strictly shop-scoped, zero private phone numbers) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Total Customers", val: String(ra.totalCustomers) },
          { label: "Returning", val: String(ra.returningCustomers) },
          { label: "New Buyers", val: String(ra.newCustomers) },
          { label: "Retention Rate", val: `${ra.retentionRatePct}%` },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <p className="text-xs font-bold text-slate-600 flex items-center gap-1">
              <Repeat className="h-3.5 w-3.5 text-[#205651]" /> {k.label}
            </p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-[#102B2E]">{k.val}</p>
          </div>
        ))}
      </div>

      {ra.topProducts.length > 0 && (
        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 space-y-3">
          <h4 className="font-display text-sm font-extrabold text-[#102B2E] flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-[#205651]" /> Top Repeat-Purchased Items
          </h4>
          <div className="divide-y divide-slate-100">
            {ra.topProducts.map((p) => (
              <div key={p.name} className="py-2 flex items-center justify-between text-xs">
                <span className="font-bold text-[#102B2E]">{p.name}</span>
                <span className="font-mono text-slate-600">
                  {p.orders} orders · {(p.grams / 1000).toFixed(1)} kg · ₹{p.revenue.toLocaleString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
