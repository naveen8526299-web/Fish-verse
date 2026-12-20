"use client";

import { useEffect, useState, useCallback } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { FlaskConical } from "lucide-react";
import { toast } from "sonner";

interface OverviewData {
  kpis: {
    todayOrders: number;
    gmv: number;
    platformRevenue: number;
    activeShops: number;
    activeCustomers: number;
    newSignups: number;
    pendingApprovals: number;
    openComplaints: number;
    failedPayments: number;
    openAlerts: number;
  };
  trend: Array<{ day: string; orders: number; gmv: number }>;
}

export default function AdminOverviewPage() {
  const [range, setRange] = useState<"today" | "7d" | "30d" | "custom">("7d");
  const [customDays, setCustomDays] = useState(14);
  const [includeDemo, setIncludeDemo] = useState(true);
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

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

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/admin/seed-demo", { method: "POST" });
      const d = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(d.error || "Failed to seed demo ops data.");
        return;
      }
      toast.success("Coimbatore demo ops data seeded (is_demo = true, zero fake owners).");
      await load();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <AdminShell
      resource="overview"
      title="Operations Overview"
      subtitle="Live Fisso marketplace health, GMV, approvals, complaints & alerts"
    >
      {({ user }) => {
        const k = data?.kpis;
        const canSeed =
          ["super_admin", "admin"].includes(user.role) &&
          hasPerm(user.permissions, "settings", "update") &&
          !user.readOnlySupport;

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
                  onClick={() => setIncludeDemo((v) => !v)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold ring-1 cursor-pointer ${
                    includeDemo
                      ? "bg-violet-500/20 text-violet-200 ring-violet-400/40"
                      : "bg-emerald-500/20 text-emerald-200 ring-emerald-400/40"
                  }`}
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  {includeDemo ? "Showing Demo Test Data" : "Excluding Demo Data (Real Only)"}
                </button>
                {canSeed && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedDemo}
                    className="min-h-[40px] rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/15 disabled:opacity-50 cursor-pointer"
                  >
                    {seeding ? "Seeding..." : "Seed Coimbatore Demo Data"}
                  </button>
                )}
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {[
                { label: "Today's Orders", value: k ? k.todayOrders.toLocaleString("en-IN") : "—" },
                { label: "GMV", value: k ? `₹${k.gmv.toLocaleString("en-IN")}` : "—" },
                { label: "Platform Revenue", value: k ? `₹${k.platformRevenue.toLocaleString("en-IN")}` : "—" },
                { label: "Active Shops", value: k ? String(k.activeShops) : "—" },
                { label: "Active Customers", value: k ? k.activeCustomers.toLocaleString("en-IN") : "—" },
                { label: "New Sign-ups", value: k ? String(k.newSignups) : "—" },
                { label: "Pending Approvals", value: k ? String(k.pendingApprovals) : "—", accent: "text-amber-300" },
                { label: "Open Complaints", value: k ? String(k.openComplaints) : "—", accent: "text-rose-300" },
                { label: "Failed Payments", value: k ? String(k.failedPayments) : "—", accent: "text-rose-300" },
                { label: "Open Alerts", value: k ? String(k.openAlerts) : "—", accent: "text-orange-300" },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-400">{card.label}</span>
                    {includeDemo && <DemoTag isDemo />}
                  </div>
                  <p className={`font-mono text-2xl font-extrabold ${card.accent || "text-white"}`}>
                    {loading ? "…" : card.value}
                  </p>
                </div>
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
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                      <XAxis dataKey="day" stroke="#94A3B8" fontSize={12} />
                      <YAxis stroke="#94A3B8" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#061526",
                          border: "1px solid rgba(255,255,255,0.15)",
                          borderRadius: "12px",
                          color: "#FFF",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="gmv"
                        name="GMV (₹)"
                        stroke="#22D3EE"
                        fillOpacity={1}
                        fill="url(#gmvGrad)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-slate-400">
                    No trend data yet. Click &ldquo;Seed Coimbatore Demo Data&rdquo; to preview charts.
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
