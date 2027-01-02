"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AlertTriangle, BarChart3, BrainCircuit, RefreshCw, ShieldCheck } from "lucide-react";
import type { AdminFinancialSummary } from "@/lib/admin-overview-utils";

interface OverviewResp {
  kpis: {
    activeShops: number;
    pendingApprovals: number;
    failedPayments: number;
    openComplaints: number;
    cancelledOrders?: number;
    completedOrders?: number;
  };
  financialBreakdown?: AdminFinancialSummary;
}

interface AdsResp {
  totals: {
    impressions: number;
    clicks: number;
    ctrPct: number;
    ordersAttributed: number;
    revenueAttributedInr: number;
  };
}

export default function AdminAiInsightsPage() {
  const [ov, setOv] = useState<OverviewResp | null>(null);
  const [ads, setAds] = useState<AdsResp | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [r1, r2] = await Promise.all([
        fetch("/api/admin/overview?range=30d", { cache: "no-store" }),
        fetch("/api/ads/analytics?scope=admin&days=30", { cache: "no-store" }),
      ]);
      if (r1.ok) setOv(await r1.json());
      if (r2.ok) setAds(await r2.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const riskFlags: Array<{ severity: "high" | "medium"; title: string; detail: string }> = [];
  if (ov) {
    if (ov.kpis.failedPayments >= 3) {
      riskFlags.push({
        severity: "high",
        title: "Elevated Failed Payments (30d)",
        detail: `${ov.kpis.failedPayments} failed payment record(s) detected. Investigate gateway callbacks or UPI retries before taking action.`,
      });
    }
    const cancelled = ov.kpis.cancelledOrders || 0;
    const completed = ov.kpis.completedOrders || 0;
    const total = cancelled + completed;
    if (total >= 5 && cancelled / total > 0.25) {
      riskFlags.push({
        severity: "high",
        title: "High Cancellation Ratio",
        detail: `${cancelled} cancelled vs ${completed} completed (${Math.round((cancelled / total) * 100)}%). Review stock accuracy & shop responsiveness.`,
      });
    }
    if (ov.kpis.openComplaints > 0) {
      riskFlags.push({
        severity: "medium",
        title: "Open Support Complaints",
        detail: `${ov.kpis.openComplaints} open complaint(s) awaiting human resolution in /admin/complaints.`,
      });
    }
    if (ov.kpis.pendingApprovals > 0) {
      riskFlags.push({
        severity: "medium",
        title: "Pending Shop Approvals",
        detail: `${ov.kpis.pendingApprovals} new shop request(s) waiting for manual verification.`,
      });
    }
  }

  return (
    <AdminShell
      resource="analytics"
      title="Business Intelligence & Anomaly Insights"
      subtitle="Rule-based real-data insights & risk flags for human review (zero automatic bans or external LLM costs)"
    >
      {() => (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200 ring-1 ring-emerald-400/30">
              <BrainCircuit className="h-3.5 w-3.5" /> Deterministic SQL Engine (30d Measured Data)
            </span>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" /> Human-Review Risk &amp; Anomaly Flags
            </h2>
            {loading ? (
              <p className="text-xs text-slate-400">Analysing live marketplace records...</p>
            ) : riskFlags.length === 0 ? (
              <p className="text-xs text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4" /> No unusual cancellation, payment-failure, or open-complaint spikes flagged in the last 30 days.
              </p>
            ) : (
              <div className="space-y-2.5">
                {riskFlags.map((f) => (
                  <div
                    key={f.title}
                    className={`rounded-xl p-3.5 text-xs ring-1 ${
                      f.severity === "high"
                        ? "bg-rose-500/10 text-rose-100 ring-rose-500/35"
                        : "bg-amber-500/10 text-amber-100 ring-amber-500/35"
                    }`}
                  >
                    <p className="font-extrabold">{f.title}</p>
                    <p className="mt-0.5 opacity-90">{f.detail}</p>
                  </div>
                ))}
              </div>
            )}
            <p className="text-[11px] text-slate-400">
              Policy: Automated insights NEVER ban shops or customers. Authorized admins always review evidence before acting.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 text-xs">
            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-2">
              <p className="font-extrabold text-white flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-cyan-300" /> Category Momentum (30d Measured)
              </p>
              {ov?.financialBreakdown?.categoryBreakdown.length ? (
                ov.financialBreakdown.categoryBreakdown.map((c) => (
                  <div key={c.category} className="flex justify-between border-b border-white/5 py-1.5 text-slate-300">
                    <span className="capitalize font-bold text-white">{c.category}</span>
                    <span className="font-mono">₹{c.revenue.toLocaleString("en-IN")} • {c.orders} ord</span>
                  </div>
                ))
              ) : (
                <p className="text-slate-400">Not enough completed orders in the past 30 days to rank category trends.</p>
              )}
            </div>
            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-2">
              <p className="font-extrabold text-white">Campaign Conversion Summary (30d Measured)</p>
              <p className="text-slate-300">
                Impressions: <strong className="font-mono text-white">{ads?.totals.impressions ?? 0}</strong> • Clicks: <strong className="font-mono text-white">{ads?.totals.clicks ?? 0}</strong> ({ads?.totals.ctrPct ?? 0}% CTR)
              </p>
              <p className="text-slate-300">
                Attributed Orders: <strong className="font-mono text-white">{ads?.totals.ordersAttributed ?? 0}</strong> • Revenue: <strong className="font-mono text-emerald-300">₹{ads?.totals.revenueAttributedInr ?? 0}</strong>
              </p>
              <p className="text-[11px] text-slate-400 pt-1">
                Level 3 ML anomaly detection &amp; collaborative filtering are deferred until sufficient multi-month transaction volume exists.
              </p>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
