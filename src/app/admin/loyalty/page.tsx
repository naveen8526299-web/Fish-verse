"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { RefreshCw, ShieldAlert } from "lucide-react";

interface AdminLoyaltyData {
  rules: Record<string, unknown>;
  tiers: Array<{ slug: string; nameEn: string; minSpend12m: number; minOrders12m: number; earnMultiplier: number }>;
  sellerTiers: Array<{ slug: string; nameEn: string; minCompletedOrders: number; minAvgRating: number }>;
  profitability: {
    totalAccounts: number;
    suspendedAccounts: number;
    totalPointsIssued: number;
    totalPointsRedeemed: number;
    totalPointsReversed: number;
    totalPointsExpired: number;
    outstandingPoints: number;
    outstandingLiabilityInr: number;
    totalDiscountCostInr: number;
    completedRevenueInr: number;
    repeatPurchaseRatePct: number;
    totalReferrals: number;
    rewardedReferrals: number;
    flaggedReferrals: number;
    referralConversionRatePct: number;
    campaignRoiPct: number | null;
  };
  campaigns: Array<{ id: string; title: string; bonus_points: number; multiplier: number; budget_inr: number; spent_inr: number; is_active: boolean }>;
  transactions: Array<{ id: string; customer_phone: string; tx_type: string; points: number; note: string; created_at: string }>;
  referrals: Array<{ id: string; referrer_phone: string; referred_phone: string; code: string; status: string; fraud_status: string; fraud_reason: string | null }>;
  audits: Array<{ id: string; actor_role: string; action: string; entity_id: string | null; reason: string; created_at: string }>;
}

export default function AdminLoyaltyPage() {
  const [data, setData] = useState<AdminLoyaltyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState("");
  const [adjPhone, setAdjPhone] = useState("");
  const [adjDelta, setAdjDelta] = useState("50");
  const [campTitle, setCampTitle] = useState("");
  const [campBonus, setCampBonus] = useState("25");
  const [campBudget, setCampBudget] = useState("2000");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/loyalty", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const post = async (payload: Record<string, unknown>, okMsg: string) => {
    if (reason.trim().length < 3) {
      toast.error("Enter a mandatory audit reason (3+ chars) first.");
      return;
    }
    const res = await fetch("/api/admin/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, reason: reason.trim() }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast.error(json.error || "Update failed.");
      return;
    }
    toast.success(okMsg);
    setReason("");
    await load();
  };

  const p = data?.profitability;
  const r = (data?.rules || {}) as Record<string, number | boolean>;

  return (
    <AdminShell
      resource="settings"
      title="Loyalty & Retention Control"
      subtitle="Points profitability, membership tiers, referrals, fraud controls & immutable audit logs"
    >
      {() => (
        <div className="space-y-6">
          {/* Mandatory Audit Reason Bar */}
          <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 flex flex-wrap items-center gap-3">
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mandatory audit reason for any change below (e.g. 'Adjust holiday campaign rate')..."
              className="flex-1 min-w-[260px] min-h-[42px] rounded-xl bg-[#061526] px-3.5 text-sm text-white ring-1 ring-white/15"
            />
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
          </div>

          {/* Profitability & Liability KPIs */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Issued / Redeemed", val: p ? `${p.totalPointsIssued} / ${p.totalPointsRedeemed}` : "—" },
              { label: "Outstanding Liability", val: p ? `₹${p.outstandingLiabilityInr.toLocaleString("en-IN")} (${p.outstandingPoints} pts)` : "—" },
              { label: "Discount Cost", val: p ? `₹${p.totalDiscountCostInr.toLocaleString("en-IN")}` : "—" },
              { label: "Repeat Purchase Rate", val: p ? `${p.repeatPurchaseRatePct}%` : "—" },
              { label: "Referral Conversion", val: p ? `${p.rewardedReferrals}/${p.totalReferrals} (${p.referralConversionRatePct}%)` : "—" },
              { label: "Flagged Referrals", val: p ? String(p.flaggedReferrals) : "—", warn: (p?.flaggedReferrals || 0) > 0 },
              { label: "Suspended Accounts", val: p ? String(p.suspendedAccounts) : "—", warn: (p?.suspendedAccounts || 0) > 0 },
              { label: "Campaign ROI", val: p?.campaignRoiPct != null ? `${p.campaignRoiPct}%` : "Insufficient data" },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
                <p className="text-xs text-slate-400">{k.label}</p>
                <p className={`mt-1 font-mono text-lg font-extrabold ${k.warn ? "text-amber-300" : "text-white"}`}>
                  {loading ? "…" : k.val}
                </p>
              </div>
            ))}
          </div>

          {/* Rules Editor + Manual Adjust */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Programme Rules</h2>
                <button
                  type="button"
                  onClick={() => void post({ action: "update_rules", ...r, enabled: !r.enabled }, `Loyalty ${r.enabled ? "disabled" : "enabled"}.`)}
                  className={`min-h-[36px] rounded-xl px-3 text-xs font-extrabold cursor-pointer ${
                    r.enabled ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
                  }`}
                >
                  {r.enabled ? "ENABLED" : "DISABLED"}
                </button>
              </div>
              <p className="text-xs text-slate-300">
                Current: <strong>{String(r.pointsPer100Inr ?? 5)} pts</strong> per ₹100 · 1 pt = ₹
                <strong>{String(r.pointValueInr ?? 1)}</strong> · Min redeem:{" "}
                <strong>{String(r.minPointsToRedeem ?? 50)}</strong> · Max order %:{" "}
                <strong>{String(r.maxRedemptionPctOfOrder ?? 20)}%</strong> · Expiry:{" "}
                <strong>{String(r.pointExpiryDays ?? 180)}d</strong> · Stacking:{" "}
                <strong>{r.allowCouponStacking ? "Allowed" : "Blocked"}</strong>
              </p>
              <button
                type="button"
                onClick={() =>
                  void post(
                    {
                      action: "update_rules",
                      ...r,
                      allowCouponStacking: !r.allowCouponStacking,
                    },
                    "Toggled coupon stacking rule."
                  )
                }
                className="min-h-[38px] rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white cursor-pointer"
              >
                Toggle Coupon Stacking
              </button>
            </div>

            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-amber-300" /> Manual Points Adjust / Fraud Control
              </h2>
              <div className="flex flex-wrap gap-2">
                <input
                  value={adjPhone}
                  onChange={(e) => setAdjPhone(e.target.value)}
                  placeholder="10-digit customer phone"
                  className="flex-1 min-w-[160px] min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
                />
                <input
                  type="number"
                  value={adjDelta}
                  onChange={(e) => setAdjDelta(e.target.value)}
                  placeholder="+/- pts"
                  className="w-24 min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs font-mono text-white ring-1 ring-white/15"
                />
                <button
                  type="button"
                  onClick={() =>
                    void post(
                      { action: "adjust_points", customerPhone: adjPhone, pointsDelta: Number(adjDelta) },
                      "Manual points adjustment recorded & audited."
                    )
                  }
                  className="min-h-[40px] rounded-xl bg-cyan-500 px-3.5 text-xs font-extrabold text-[#061526] cursor-pointer"
                >
                  Apply
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void post(
                      { action: "suspend_account", customerPhone: adjPhone, suspended: true },
                      "Reward account suspended."
                    )
                  }
                  className="min-h-[40px] rounded-xl bg-rose-600 px-3.5 text-xs font-extrabold text-white cursor-pointer"
                >
                  Suspend
                </button>
              </div>
            </div>
          </div>

          {/* Campaigns Creator */}
          <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
            <h2 className="text-sm font-bold text-white">Budget-Capped Reward Campaigns</h2>
            <div className="flex flex-wrap gap-2">
              <input
                value={campTitle}
                onChange={(e) => setCampTitle(e.target.value)}
                placeholder="Campaign title (e.g. Pongal Bonus)"
                className="flex-1 min-w-[180px] min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
              />
              <input
                type="number"
                value={campBonus}
                onChange={(e) => setCampBonus(e.target.value)}
                placeholder="Bonus pts"
                className="w-28 min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
              />
              <input
                type="number"
                value={campBudget}
                onChange={(e) => setCampBudget(e.target.value)}
                placeholder="Budget ₹"
                className="w-28 min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
              />
              <button
                type="button"
                onClick={() => {
                  void post(
                    {
                      action: "create_campaign",
                      title: campTitle,
                      bonusPoints: Number(campBonus),
                      budgetInr: Number(campBudget),
                    },
                    "Campaign created."
                  );
                  setCampTitle("");
                }}
                className="min-h-[40px] rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white cursor-pointer"
              >
                Create Campaign
              </button>
            </div>
            {(data?.campaigns || []).map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#061526] px-3.5 py-2 text-xs">
                <span>
                  <strong className="text-white">{c.title}</strong> · +{c.bonus_points} pts · Spent ₹{c.spent_inr} / ₹{c.budget_inr}
                </span>
                <button
                  type="button"
                  onClick={() => void post({ action: "toggle_campaign", id: c.id, isActive: !c.is_active }, "Campaign updated.")}
                  className="rounded-lg bg-white/10 px-2.5 py-1 font-bold text-white cursor-pointer"
                >
                  {c.is_active ? "Pause" : "Activate"}
                </button>
              </div>
            ))}
          </div>

          {/* Audit Log */}
          <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3 overflow-x-auto">
            <h2 className="text-sm font-bold text-white">Immutable Loyalty Audit Logs</h2>
            {(data?.audits || []).length === 0 ? (
              <p className="text-xs text-slate-400">No loyalty configuration changes recorded yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400 uppercase">
                  <tr>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Entity</th>
                    <th className="py-2">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-200">
                  {(data?.audits || []).map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 pr-3 whitespace-nowrap">{new Date(a.created_at).toLocaleString("en-IN")}</td>
                      <td className="py-2 pr-3">{a.actor_role}</td>
                      <td className="py-2 pr-3 font-mono">{a.action}</td>
                      <td className="py-2 pr-3 font-mono">{a.entity_id || "—"}</td>
                      <td className="py-2">{a.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
