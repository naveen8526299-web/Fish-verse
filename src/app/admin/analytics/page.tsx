"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag } from "@/components/admin/AdminBadges";
import { downloadCsv, hasPerm } from "@/lib/admin-types";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Download } from "lucide-react";

interface AnalyticsData {
  byArea: Array<{ area: string; orders: number; gmv: number }>;
  shopScorecard: Array<{ id: string; name: string; area: string; total_orders: number; revenue_inr: number; avg_prep_mins: number; cancellation_rate: number; rating: number; is_demo: boolean }>;
  cancellations: Array<{ reason: string; count: number }>;
  repeatCustomerRatePct: number;
  avgActualDeliveryMins: number;
  avgPromisedEtaMins: number;
  topFishSplit: Array<{ category: string; orders: number; revenue: number }>;
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetch("/api/admin/analytics", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .catch(() => {});
  }, []);

  return (
    <AdminShell
      resource="analytics"
      title="Analytics & Scorecards"
      subtitle="Area performance, repeat rate, shop scorecard, Dam vs Sea split & ETA accuracy"
    >
      {({ user }) => {
        const canExport = hasPerm(user.permissions, "analytics", "export");
        return (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10">
                <p className="text-xs text-slate-400">Repeat Customer Rate</p>
                <p className="font-mono text-3xl font-extrabold text-cyan-300 mt-1">{data?.repeatCustomerRatePct ?? "—"}%</p>
              </div>
              <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10">
                <p className="text-xs text-slate-400">Avg Actual Delivery Time</p>
                <p className="font-mono text-3xl font-extrabold text-emerald-300 mt-1">{data?.avgActualDeliveryMins ?? "—"} mins</p>
              </div>
              <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10">
                <p className="text-xs text-slate-400">Avg Promised ETA</p>
                <p className="font-mono text-3xl font-extrabold text-white mt-1">{data?.avgPromisedEtaMins ?? "—"} mins</p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                <h2 className="text-sm font-bold text-white">Orders by Coimbatore Area</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data?.byArea || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                      <XAxis dataKey="area" stroke="#94A3B8" fontSize={11} />
                      <YAxis stroke="#94A3B8" fontSize={11} />
                      <Tooltip contentStyle={{ backgroundColor: "#061526", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px", color: "#FFF" }} />
                      <Bar dataKey="orders" fill="#22D3EE" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                <h2 className="text-sm font-bold text-white">Best-Selling Category Split (Dam vs Sea)</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data?.topFishSplit || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                      <XAxis dataKey="category" stroke="#94A3B8" fontSize={11} />
                      <YAxis stroke="#94A3B8" fontSize={11} />
                      <Tooltip contentStyle={{ backgroundColor: "#061526", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px", color: "#FFF" }} />
                      <Bar dataKey="revenue" fill="#10B981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3 overflow-x-auto">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Shop Performance Scorecard</h2>
                {canExport && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        "fisso-shop-scorecard.csv",
                        ["Shop", "Area", "Orders", "GMV INR", "Avg Prep mins", "Cancel %", "Rating"],
                        (data?.shopScorecard || []).map((s) => [s.name, s.area, s.total_orders, s.revenue_inr, s.avg_prep_mins, s.cancellation_rate, s.rating])
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white cursor-pointer"
                  >
                    <Download className="h-4 w-4 text-cyan-300" /> Export CSV
                  </button>
                )}
              </div>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                  <tr><th className="py-2 pr-4">Shop</th><th className="py-2 pr-4">Area</th><th className="py-2 pr-4">Orders</th><th className="py-2 pr-4">GMV</th><th className="py-2 pr-4">Avg Prep</th><th className="py-2 pr-4">Cancel %</th><th className="py-2">Rating</th></tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(data?.shopScorecard || []).map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-4 font-bold text-white flex items-center gap-2">{s.name} <DemoTag isDemo={s.is_demo} /></td>
                      <td className="py-3 pr-4 text-xs">{s.area}</td>
                      <td className="py-3 pr-4 font-mono text-xs">{s.total_orders}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-emerald-300">₹{Number(s.revenue_inr || 0).toLocaleString("en-IN")}</td>
                      <td className="py-3 pr-4 font-mono text-xs">{s.avg_prep_mins}m</td>
                      <td className="py-3 pr-4 font-mono text-xs">{s.cancellation_rate}%</td>
                      <td className="py-3 font-mono text-xs text-amber-300">{s.rating}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      }}
    </AdminShell>
  );
}
