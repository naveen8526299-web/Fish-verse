"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag, StatusPill } from "@/components/admin/AdminBadges";
import { downloadCsv, hasPerm } from "@/lib/admin-types";
import { Download } from "lucide-react";
import { toast } from "sonner";

type FinTab = "plans" | "subscriptions" | "webhooks" | "refunds" | "payouts";

export default function AdminFinancePage() {
  const [tab, setTab] = useState<FinTab>("plans");
  const [editingPlan, setEditingPlan] = useState<{ id: string; price: string; trialDays: number } | null>(null);
  const [data, setData] = useState<{
    plans: Array<{ id: string; name: string; price_inr: number; billing_cycle: string; trial_days: number }>;
    subscriptions: Array<{ id: string; shop_name: string; plan_name: string; status: string; amount_inr: number; renewal_date: string; is_demo: boolean }>;
    webhooks: Array<{ webhook_event_id: string; provider: string; event_type: string; signature_valid: boolean; amount_paise: number; status: string; created_at: string }>;
    refunds: Array<{ id: string; invoice_number: string; shop_name: string; customer_name: string; amount_inr: number; reason: string; status: string; is_demo: boolean }>;
    payouts: Array<{ id: string; shop_name: string; period_label: string; gross_gmv: number; commission_inr: number; net_payout_inr: number; status: string; is_demo: boolean }>;
  } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/finance", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const mutate = async (payload: Record<string, unknown>, msg: string) => {
    const res = await fetch("/api/admin/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const e = (await res.json()) as { error?: string };
      toast.error(e.error || "Action blocked.");
      return;
    }
    toast.success(msg);
    await load();
  };

  return (
    <AdminShell
      resource="finance"
      title="Subscriptions & Payments"
      subtitle="HMAC-verified payment webhooks, idempotency logs, plans, refund queue & payout reports"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "finance", "update") && !user.readOnlySupport;
        const canExport = hasPerm(user.permissions, "finance", "export");

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {(["plans", "subscriptions", "webhooks", "refunds", "payouts"] as FinTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`min-h-[42px] rounded-xl px-4 text-xs font-bold uppercase cursor-pointer ${
                    tab === t ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {tab === "plans" && (
              <div className="grid gap-4 md:grid-cols-3">
                {(data?.plans || []).map((p) => (
                  <div key={p.id} className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                    <h2 className="text-lg font-extrabold text-white">{p.name}</h2>
                    <p className="font-mono text-2xl font-bold text-cyan-300">
                      ₹{p.price_inr} <span className="text-xs text-slate-400">/ {p.billing_cycle}</span>
                    </p>
                    <p className="text-xs text-slate-400">Trial: {p.trial_days} days</p>
                    {canWrite && editingPlan?.id !== p.id && (
                      <button
                        type="button"
                        onClick={() => setEditingPlan({ id: p.id, price: String(p.price_inr), trialDays: p.trial_days })}
                        className="min-h-[44px] w-full rounded-xl bg-white/10 text-xs font-bold text-white cursor-pointer"
                      >
                        Edit Price
                      </button>
                    )}
                    {canWrite && editingPlan?.id === p.id && (
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="number"
                          min={0}
                          value={editingPlan.price}
                          onChange={(e) => setEditingPlan({ ...editingPlan, price: e.target.value })}
                          className="flex-1 min-w-[90px] min-h-[44px] rounded-xl bg-[#061526] px-3 text-base sm:text-sm font-mono text-white ring-1 ring-cyan-400/40"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = Number(editingPlan.price);
                            if (Number.isFinite(val) && val >= 0) {
                              void mutate(
                                { action: "update_plan", planId: p.id, priceInr: val, trialDays: editingPlan.trialDays },
                                "Plan updated & audited."
                              );
                            }
                            setEditingPlan(null);
                          }}
                          className="min-h-[44px] rounded-xl bg-cyan-600 px-3 text-xs font-extrabold text-white cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPlan(null)}
                          className="min-h-[44px] rounded-xl bg-white/10 px-3 text-xs font-bold text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {tab === "subscriptions" && (
              <div className="rounded-2xl bg-[#0A1929] ring-1 ring-white/10 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                    <tr><th className="p-4">Shop</th><th className="p-4">Plan</th><th className="p-4">Status</th><th className="p-4">Amount</th><th className="p-4">Renewal</th></tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(data?.subscriptions || []).map((s) => (
                      <tr key={s.id}>
                        <td className="p-4 font-bold text-white flex items-center gap-2">{s.shop_name} <DemoTag isDemo={s.is_demo} /></td>
                        <td className="p-4 text-xs">{s.plan_name}</td>
                        <td className="p-4"><StatusPill status={s.status} /></td>
                        <td className="p-4 font-mono text-xs text-emerald-300">₹{s.amount_inr}</td>
                        <td className="p-4 font-mono text-xs text-slate-400">{s.renewal_date ? new Date(s.renewal_date).toLocaleDateString("en-IN") : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === "webhooks" && (
              <div className="rounded-2xl bg-[#0A1929] ring-1 ring-white/10 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                    <tr><th className="p-4">Webhook Event ID (Idempotent)</th><th className="p-4">Event</th><th className="p-4">HMAC Valid</th><th className="p-4">Amount</th><th className="p-4">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(data?.webhooks || []).map((w) => (
                      <tr key={w.webhook_event_id}>
                        <td className="p-4 font-mono text-cyan-200">{w.webhook_event_id}</td>
                        <td className="p-4">{w.event_type}</td>
                        <td className="p-4">{w.signature_valid ? <span className="text-emerald-300 font-bold">VALID</span> : <span className="text-rose-300 font-bold">FORGED</span>}</td>
                        <td className="p-4 font-mono">₹{Math.round(Number(w.amount_paise || 0) / 100)}</td>
                        <td className="p-4"><StatusPill status={w.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === "refunds" && (
              <div className="rounded-2xl bg-[#0A1929] ring-1 ring-white/10 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                    <tr><th className="p-4">Invoice</th><th className="p-4">Shop / Customer</th><th className="p-4">Amount</th><th className="p-4">Reason</th><th className="p-4">Status</th><th className="p-4">Action</th></tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(data?.refunds || []).map((r) => (
                      <tr key={r.id}>
                        <td className="p-4 font-mono text-xs text-cyan-200">{r.invoice_number} <DemoTag isDemo={r.is_demo} /></td>
                        <td className="p-4 text-xs">{r.shop_name} • {r.customer_name}</td>
                        <td className="p-4 font-mono text-xs font-bold text-emerald-300">₹{r.amount_inr}</td>
                        <td className="p-4 text-xs text-slate-300">{r.reason}</td>
                        <td className="p-4"><StatusPill status={r.status} /></td>
                        <td className="p-4">
                          {canWrite && r.status === "pending" && (
                            <div className="flex gap-1.5">
                              <button type="button" onClick={() => void mutate({ action: "refund_decision", refundId: r.id, decision: "approved" }, "Refund approved.")} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer">Approve</button>
                              <button type="button" onClick={() => void mutate({ action: "refund_decision", refundId: r.id, decision: "rejected" }, "Refund rejected.")} className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer">Reject</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === "payouts" && (
              <div className="space-y-3">
                {canExport && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        "fisso-payouts.csv",
                        ["Shop", "Period", "Gross GMV", "Commission", "Net Payout", "Status"],
                        (data?.payouts || []).map((p) => [p.shop_name, p.period_label, p.gross_gmv, p.commission_inr, p.net_payout_inr, p.status])
                      )
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white cursor-pointer"
                  >
                    <Download className="h-4 w-4 text-cyan-300" /> Export Payout Report CSV
                  </button>
                )}
                <div className="rounded-2xl bg-[#0A1929] ring-1 ring-white/10 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                      <tr><th className="p-4">Shop</th><th className="p-4">Period</th><th className="p-4">Gross GMV</th><th className="p-4">Commission</th><th className="p-4">Net Payout</th><th className="p-4">Status</th><th className="p-4">Action</th></tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {(data?.payouts || []).map((p) => (
                        <tr key={p.id}>
                          <td className="p-4 font-bold text-white">{p.shop_name} <DemoTag isDemo={p.is_demo} /></td>
                          <td className="p-4 text-xs">{p.period_label}</td>
                          <td className="p-4 font-mono text-xs">₹{p.gross_gmv}</td>
                          <td className="p-4 font-mono text-xs text-rose-300">-₹{p.commission_inr}</td>
                          <td className="p-4 font-mono text-xs font-bold text-emerald-300">₹{p.net_payout_inr}</td>
                          <td className="p-4"><StatusPill status={p.status} /></td>
                          <td className="p-4">
                            {canWrite && p.status !== "paid" && (
                              <button type="button" onClick={() => void mutate({ action: "payout_status", payoutId: p.id, status: "paid", utrRef: `UTR${Date.now()}` }, "Payout marked PAID & audited.")} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer">Mark Paid</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        );
      }}
    </AdminShell>
  );
}
