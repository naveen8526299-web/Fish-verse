"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag, StatusPill } from "@/components/admin/AdminBadges";
import { downloadCsv, hasPerm } from "@/lib/admin-types";
import { CheckCircle2, Download, Plus, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";

type FinTab = "plans" | "subscriptions" | "webhooks" | "refunds" | "payouts";

interface PlanRow {
  id: string;
  name: string;
  price_inr: number;
  original_price_inr?: number | null;
  discount_percent?: number;
  duration_days?: number;
  is_premium?: boolean;
  billing_cycle: "monthly" | "quarterly" | "yearly";
  trial_days: number;
  commission_pct: number;
  max_products: number;
  badge_label: string | null;
  features: string[];
  active: boolean;
}

interface ShopOpt {
  id: string;
  name: string;
  area: string;
  city: string;
  status: string;
  subscription_status: string;
  is_demo: boolean;
}

interface SubRow {
  id: string;
  shop_id: string;
  shop_name: string;
  plan_id: string;
  plan_name: string;
  status: "active" | "trialing" | "past_due" | "cancelled";
  amount_inr: number;
  billing_cycle: string;
  renewal_date: string;
  payment_ref: string | null;
  notes: string | null;
  is_demo: boolean;
}

export default function AdminFinancePage() {
  const [tab, setTab] = useState<FinTab>("plans");
  const [editingPlan, setEditingPlan] = useState<{
    id: string;
    name: string;
    price: string;
    originalPrice: string;
    discountPercent: string;
    durationDays: string;
    isPremium: boolean;
    billingCycle: "monthly" | "quarterly" | "yearly";
    trialDays: string;
    commissionPct: string;
    maxProducts: string;
    badgeLabel: string;
    featuresText: string;
    active: boolean;
  } | null>(null);
  const [newPlanOpen, setNewPlanOpen] = useState(false);
  const [newPlan, setNewPlan] = useState({
    name: "",
    price: "499",
    originalPrice: "",
    discountPercent: "0",
    durationDays: "30",
    isPremium: false,
    billingCycle: "monthly" as "monthly" | "quarterly" | "yearly",
    trialDays: "14",
    commissionPct: "8",
    maxProducts: "75",
    badgeLabel: "",
    featuresText: "Priority support\nWhatsApp & PDF billing\nMorning/Evening pricing slots",
  });

  const [assignForm, setAssignForm] = useState({
    shopId: "",
    planId: "",
    status: "active" as "active" | "trialing" | "past_due" | "cancelled",
    durationDays: "30",
    renewalDate: "",
    paymentRef: "",
    notes: "",
  });
  const [payoutPeriod, setPayoutPeriod] = useState("");
  const [utrPrompt, setUtrPrompt] = useState<{ payoutId: string; utr: string } | null>(null);
  const [refundNote, setRefundNote] = useState<Record<string, string>>({});

  const [data, setData] = useState<{
    plans: PlanRow[];
    subscriptions: SubRow[];
    shops: ShopOpt[];
    webhooks: Array<{
      webhook_event_id: string;
      provider: string;
      event_type: string;
      signature_valid: boolean;
      amount_paise: number;
      status: string;
      created_at: string;
    }>;
    refunds: Array<{
      id: string;
      invoice_number: string;
      shop_name: string;
      customer_name: string;
      amount_inr: number;
      reason: string;
      status: string;
      is_demo: boolean;
    }>;
    payouts: Array<{
      id: string;
      shop_name: string;
      period_label: string;
      gross_gmv: number;
      commission_inr: number;
      net_payout_inr: number;
      status: string;
      utr_ref?: string;
      is_demo: boolean;
    }>;
    summary?: {
      activePlans: number;
      activeSubscriptions: number;
      trialingSubscriptions: number;
      mrrInr: number;
      pendingRefunds: number;
      pendingPayoutsInr: number;
    };
  } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/finance", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setData(json);
      setAssignForm((prev) => ({
        ...prev,
        shopId: prev.shopId || json.shops?.[0]?.id || "",
        planId: prev.planId || json.plans?.find((p: PlanRow) => p.active)?.id || json.plans?.[0]?.id || "",
      }));
    }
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
      return false;
    }
    toast.success(msg);
    await load();
    return true;
  };

  const sum = data?.summary;

  return (
    <AdminShell
      resource="finance"
      title="Subscriptions, Plans & Finance"
      subtitle="Activate Swiggy-style partner plans, manage shop renewals, generate commission payouts & verify payment webhooks"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "finance", "update") && !user.readOnlySupport;
        const canExport = hasPerm(user.permissions, "finance", "export");

        return (
          <div className="space-y-5">
            {/* Revenue & Subscriptions Summary Strip */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: "Active Plans", val: sum ? String(sum.activePlans) : "—", cls: "text-cyan-300" },
                { label: "Active Shop Subs", val: sum ? String(sum.activeSubscriptions) : "—", cls: "text-emerald-300" },
                { label: "Trialing Shops", val: sum ? String(sum.trialingSubscriptions) : "—", cls: "text-amber-300" },
                { label: "Monthly MRR", val: sum ? `₹${sum.mrrInr.toLocaleString("en-IN")}` : "—", cls: "text-white" },
                { label: "Pending Payouts", val: sum ? `₹${sum.pendingPayoutsInr.toLocaleString("en-IN")}` : "—", cls: "text-orange-300" },
              ].map((k) => (
                <div key={k.label} className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{k.label}</p>
                  <p className={`mt-1 font-mono text-xl font-extrabold ${k.cls}`}>{k.val}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {(["plans", "subscriptions", "payouts", "refunds", "webhooks"] as FinTab[]).map((t) => (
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
              <button
                type="button"
                onClick={() => void load()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/5 px-3 text-xs font-bold text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>

            {/* PLANS TAB */}
            {tab === "plans" && (
              <div className="space-y-4">
                {canWrite && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setNewPlanOpen((v) => !v)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-500 px-4 text-xs font-extrabold text-[#061526] cursor-pointer"
                    >
                      <Plus className="h-4 w-4" /> {newPlanOpen ? "Close New Plan Form" : "Create New Plan"}
                    </button>
                  </div>
                )}

                {canWrite && newPlanOpen && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await mutate(
                        {
                          action: "create_plan",
                          name: newPlan.name,
                          priceInr: Number(newPlan.price),
                          originalPriceInr: newPlan.originalPrice ? Number(newPlan.originalPrice) : null,
                          discountPercent: Number(newPlan.discountPercent || 0),
                          durationDays: Number(newPlan.durationDays || 30),
                          isPremium: newPlan.isPremium,
                          billingCycle: newPlan.billingCycle,
                          trialDays: Number(newPlan.trialDays),
                          commissionPct: Number(newPlan.commissionPct),
                          maxProducts: Number(newPlan.maxProducts),
                          badgeLabel: newPlan.badgeLabel,
                          features: newPlan.featuresText.split("\n").map((s) => s.trim()).filter(Boolean),
                          active: true,
                        },
                        "New subscription plan created & activated!"
                      );
                      if (ok) {
                        setNewPlanOpen(false);
                        setNewPlan((prev) => ({ ...prev, name: "", badgeLabel: "" }));
                      }
                    }}
                    className="rounded-2xl bg-[#0A1929] p-5 ring-2 ring-cyan-500/40 space-y-3"
                  >
                    <h3 className="text-sm font-extrabold text-white">Create Subscription Plan</h3>
                    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      <input required value={newPlan.name} onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })} placeholder="Plan Name *" className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15 sm:col-span-2" />
                      <input required type="number" min={0} value={newPlan.price} onChange={(e) => setNewPlan({ ...newPlan, price: e.target.value })} placeholder="Price ₹" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                      <select value={newPlan.billingCycle} onChange={(e) => setNewPlan({ ...newPlan, billingCycle: e.target.value as "monthly" | "quarterly" | "yearly" })} className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15">
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly</option>
                        <option value="yearly">Yearly</option>
                      </select>
                      <input type="number" min={0} max={50} step="0.5" value={newPlan.commissionPct} onChange={(e) => setNewPlan({ ...newPlan, commissionPct: e.target.value })} placeholder="Comm %" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                      <input type="number" min={0} value={newPlan.trialDays} onChange={(e) => setNewPlan({ ...newPlan, trialDays: e.target.value })} placeholder="Trial Days" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                      <input type="number" min={0} value={newPlan.originalPrice} onChange={(e) => setNewPlan({ ...newPlan, originalPrice: e.target.value })} placeholder="Original Price ₹ (optional)" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                      <input type="number" min={0} max={99} value={newPlan.discountPercent} onChange={(e) => setNewPlan({ ...newPlan, discountPercent: e.target.value })} placeholder="Discount %" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                      <input type="number" min={1} value={newPlan.durationDays} onChange={(e) => setNewPlan({ ...newPlan, durationDays: e.target.value })} placeholder="Validity Days (30/90/365)" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                      <input type="number" min={1} value={newPlan.maxProducts} onChange={(e) => setNewPlan({ ...newPlan, maxProducts: e.target.value })} placeholder="Max Products" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                      <label className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-500/15 px-3 text-xs font-extrabold text-amber-200 ring-1 ring-amber-400/30 cursor-pointer">
                        <input type="checkbox" checked={newPlan.isPremium} onChange={(e) => setNewPlan({ ...newPlan, isPremium: e.target.checked })} className="h-4 w-4 accent-amber-400" />
                        Premium ★
                      </label>
                    </div>
                    <input value={newPlan.badgeLabel} onChange={(e) => setNewPlan({ ...newPlan, badgeLabel: e.target.value })} placeholder="Badge (e.g. Best Value, 50% OFF)" className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15" />
                    <textarea rows={3} value={newPlan.featuresText} onChange={(e) => setNewPlan({ ...newPlan, featuresText: e.target.value })} placeholder="One feature per line..." className="w-full rounded-xl bg-[#061526] p-3 text-xs text-white ring-1 ring-white/15" />
                    <button type="submit" className="min-h-[42px] rounded-xl bg-emerald-600 px-5 text-xs font-extrabold text-white cursor-pointer">
                      Save &amp; Activate Plan
                    </button>
                  </form>
                )}

                <div className="grid gap-4 md:grid-cols-3">
                  {(data?.plans || []).map((p) => {
                    const feats = Array.isArray(p.features) ? p.features : [];
                    const isEditing = editingPlan?.id === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`rounded-2xl bg-[#0A1929] p-5 space-y-3 ring-1 ${
                          p.active ? "ring-cyan-400/30" : "ring-white/10 opacity-75"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h2 className="text-lg font-extrabold text-white flex items-center gap-1.5">
                              {p.name}
                              {p.badge_label && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                                  <Sparkles className="h-3 w-3" /> {p.badge_label}
                                </span>
                              )}
                            </h2>
                            <p className="text-[11px] font-bold uppercase text-slate-400">
                              {p.active ? "● ACTIVE ON PLATFORM" : "○ PAUSED"}
                            </p>
                          </div>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() =>
                                void mutate(
                                  { action: "update_plan", planId: p.id, active: !p.active },
                                  p.active ? "Plan paused." : "Plan activated!"
                                )
                              }
                              className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold cursor-pointer ${
                                p.active ? "bg-rose-500/20 text-rose-200" : "bg-emerald-500/20 text-emerald-200"
                              }`}
                            >
                              {p.active ? "Pause" : "Activate"}
                            </button>
                          )}
                        </div>

                        <p className="font-mono text-2xl font-bold text-cyan-300">
                          {p.original_price_inr && p.original_price_inr > p.price_inr && (
                            <span className="mr-2 text-sm line-through text-slate-400">
                              ₹{Number(p.original_price_inr).toLocaleString("en-IN")}
                            </span>
                          )}
                          ₹{Number(p.price_inr).toLocaleString("en-IN")}{" "}
                          <span className="text-xs text-slate-400">/ {p.duration_days || 30}d ({p.billing_cycle})</span>
                        </p>
                        <div className="flex flex-wrap gap-2 text-[11px] font-bold text-slate-200">
                          {p.is_premium && (
                            <span className="rounded-lg bg-amber-400 px-2 py-1 text-[#031628] font-extrabold">★ PREMIUM</span>
                          )}
                          {Boolean(p.discount_percent && p.discount_percent > 0) && (
                            <span className="rounded-lg bg-emerald-500/20 px-2 py-1 text-emerald-200">{p.discount_percent}% OFF</span>
                          )}
                          <span className="rounded-lg bg-white/5 px-2 py-1">Comm: {p.commission_pct ?? 8}%</span>
                          <span className="rounded-lg bg-white/5 px-2 py-1">Trial: {p.trial_days}d</span>
                          <span className="rounded-lg bg-white/5 px-2 py-1">
                            Items: {p.max_products >= 9999 ? "Unlimited" : p.max_products}
                          </span>
                        </div>

                        {feats.length > 0 && !isEditing && (
                          <ul className="space-y-1 text-xs text-slate-300 pt-1">
                            {feats.map((f, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                <span>{f}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {canWrite && !isEditing && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingPlan({
                                id: p.id,
                                name: p.name,
                                price: String(p.price_inr),
                                originalPrice: p.original_price_inr ? String(p.original_price_inr) : "",
                                discountPercent: String(p.discount_percent ?? 0),
                                durationDays: String(p.duration_days ?? 30),
                                isPremium: Boolean(p.is_premium),
                                billingCycle: p.billing_cycle || "monthly",
                                trialDays: String(p.trial_days),
                                commissionPct: String(p.commission_pct ?? 8),
                                maxProducts: String(p.max_products ?? 50),
                                badgeLabel: p.badge_label || "",
                                featuresText: feats.join("\n"),
                                active: p.active,
                              })
                            }
                            className="min-h-[42px] w-full rounded-xl bg-white/10 text-xs font-bold text-white hover:bg-white/15 cursor-pointer"
                          >
                            Edit Plan Details
                          </button>
                        )}

                        {canWrite && isEditing && editingPlan && (
                          <div className="space-y-2 pt-2 border-t border-white/10">
                            <input value={editingPlan.name} onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })} placeholder="Name" className="w-full min-h-[38px] rounded-lg bg-[#061526] px-2.5 text-xs text-white ring-1 ring-white/15" />
                            <div className="grid grid-cols-2 gap-2">
                              <input type="number" min={0} value={editingPlan.price} onChange={(e) => setEditingPlan({ ...editingPlan, price: e.target.value })} placeholder="Price ₹" className="min-h-[38px] rounded-lg bg-[#061526] px-2.5 font-mono text-xs text-white ring-1 ring-white/15" />
                              <input type="number" min={0} value={editingPlan.originalPrice} onChange={(e) => setEditingPlan({ ...editingPlan, originalPrice: e.target.value })} placeholder="Orig ₹" className="min-h-[38px] rounded-lg bg-[#061526] px-2.5 font-mono text-xs text-white ring-1 ring-white/15" />
                              <input type="number" min={0} max={99} value={editingPlan.discountPercent} onChange={(e) => setEditingPlan({ ...editingPlan, discountPercent: e.target.value })} placeholder="Disc %" className="min-h-[38px] rounded-lg bg-[#061526] px-2.5 font-mono text-xs text-white ring-1 ring-white/15" />
                              <input type="number" min={1} value={editingPlan.durationDays} onChange={(e) => setEditingPlan({ ...editingPlan, durationDays: e.target.value })} placeholder="Days" className="min-h-[38px] rounded-lg bg-[#061526] px-2.5 font-mono text-xs text-white ring-1 ring-white/15" />
                              <input type="number" min={0} max={50} step="0.5" value={editingPlan.commissionPct} onChange={(e) => setEditingPlan({ ...editingPlan, commissionPct: e.target.value })} placeholder="Comm %" className="min-h-[38px] rounded-lg bg-[#061526] px-2.5 font-mono text-xs text-white ring-1 ring-white/15" />
                              <input type="number" min={0} value={editingPlan.trialDays} onChange={(e) => setEditingPlan({ ...editingPlan, trialDays: e.target.value })} placeholder="Trial days" className="min-h-[38px] rounded-lg bg-[#061526] px-2.5 font-mono text-xs text-white ring-1 ring-white/15" />
                              <input type="number" min={1} value={editingPlan.maxProducts} onChange={(e) => setEditingPlan({ ...editingPlan, maxProducts: e.target.value })} placeholder="Max items" className="min-h-[38px] rounded-lg bg-[#061526] px-2.5 font-mono text-xs text-white ring-1 ring-white/15" />
                              <label className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-2 text-xs font-bold text-amber-200 cursor-pointer">
                                <input type="checkbox" checked={editingPlan.isPremium} onChange={(e) => setEditingPlan({ ...editingPlan, isPremium: e.target.checked })} className="h-3.5 w-3.5 accent-amber-400" />
                                Premium
                              </label>
                            </div>
                            <textarea rows={3} value={editingPlan.featuresText} onChange={(e) => setEditingPlan({ ...editingPlan, featuresText: e.target.value })} className="w-full rounded-lg bg-[#061526] p-2 text-xs text-white ring-1 ring-white/15" />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  const ok = await mutate(
                                    {
                                      action: "update_plan",
                                      planId: p.id,
                                      name: editingPlan.name,
                                      priceInr: Number(editingPlan.price),
                                      originalPriceInr: editingPlan.originalPrice ? Number(editingPlan.originalPrice) : null,
                                      discountPercent: Number(editingPlan.discountPercent || 0),
                                      durationDays: Number(editingPlan.durationDays || 30),
                                      isPremium: editingPlan.isPremium,
                                      billingCycle: editingPlan.billingCycle,
                                      trialDays: Number(editingPlan.trialDays),
                                      commissionPct: Number(editingPlan.commissionPct),
                                      maxProducts: Number(editingPlan.maxProducts),
                                      badgeLabel: editingPlan.badgeLabel,
                                      features: editingPlan.featuresText.split("\n").map((s) => s.trim()).filter(Boolean),
                                      active: editingPlan.active,
                                    },
                                    "Plan updated & audited."
                                  );
                                  if (ok) setEditingPlan(null);
                                }}
                                className="flex-1 min-h-[38px] rounded-lg bg-cyan-600 text-xs font-extrabold text-white cursor-pointer"
                              >
                                Save
                              </button>
                              <button type="button" onClick={() => setEditingPlan(null)} className="min-h-[38px] rounded-lg bg-white/10 px-3 text-xs font-bold text-white cursor-pointer">
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SUBSCRIPTIONS TAB (Activate / Assign / Renew any Shop) */}
            {tab === "subscriptions" && (
              <div className="space-y-4">
                {canWrite && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!assignForm.shopId || !assignForm.planId) {
                        toast.error("Select both a shop and a plan.");
                        return;
                      }
                      await mutate(
                        {
                          action: "assign_subscription",
                          shopId: assignForm.shopId,
                          planId: assignForm.planId,
                          status: assignForm.status,
                          durationDays: Number(assignForm.durationDays || 30),
                          renewalDate: assignForm.renewalDate || undefined,
                          paymentRef: assignForm.paymentRef,
                          notes: assignForm.notes,
                        },
                        "Shop subscription activated & synced!"
                      );
                      setAssignForm((prev) => ({ ...prev, renewalDate: "", paymentRef: "", notes: "" }));
                    }}
                    className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-emerald-500/30 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-white">
                        Activate / Assign Subscription Plan for a Shop
                      </h3>
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await fetch("/api/admin/cron-expiry", { method: "POST" });
                          const d = (await r.json()) as { checked?: number; alertsCreated?: number; autoSuspended?: number; error?: string };
                          if (r.ok) {
                            toast.success(`Checked ${d.checked ?? 0} shops • ${d.alertsCreated ?? 0} alert(s) • ${d.autoSuspended ?? 0} auto-suspended!`);
                            await load();
                          } else {
                            toast.error(d.error || "Could not run expiry check.");
                          }
                        }}
                        className="min-h-[38px] rounded-xl bg-rose-600/25 px-3 text-xs font-extrabold text-rose-200 ring-1 ring-rose-400/35 hover:bg-rose-600/40 cursor-pointer"
                      >
                        Run Expiry &amp; Auto-Suspend Check Now
                      </button>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
                      <select
                        required
                        value={assignForm.shopId}
                        onChange={(e) => setAssignForm({ ...assignForm, shopId: e.target.value })}
                        className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15 lg:col-span-2"
                      >
                        <option value="">Select Shop…</option>
                        {(data?.shops || []).map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} {s.is_demo ? "(DEMO)" : s.area ? `• ${s.area}` : ""}
                          </option>
                        ))}
                      </select>
                      <select
                        required
                        value={assignForm.planId}
                        onChange={(e) => setAssignForm({ ...assignForm, planId: e.target.value })}
                        className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
                      >
                        {(data?.plans || []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (₹{p.price_inr}/{p.billing_cycle})
                          </option>
                        ))}
                      </select>
                      <select
                        value={assignForm.status}
                        onChange={(e) => setAssignForm({ ...assignForm, status: e.target.value as SubRow["status"] })}
                        className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
                      >
                        <option value="active">Active (Paid)</option>
                        <option value="trialing">Trialing</option>
                        <option value="past_due">Past Due</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={assignForm.durationDays}
                        onChange={(e) => setAssignForm({ ...assignForm, durationDays: e.target.value })}
                        placeholder="Days (30)"
                        className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15"
                      />
                      <button type="submit" className="min-h-[42px] rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white hover:bg-emerald-500 cursor-pointer">
                        Activate Plan
                      </button>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <input type="date" aria-label="Exact renewal date" value={assignForm.renewalDate} onChange={(e) => setAssignForm({ ...assignForm, renewalDate: e.target.value })} className="min-h-[40px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                      <input value={assignForm.paymentRef} onChange={(e) => setAssignForm({ ...assignForm, paymentRef: e.target.value })} placeholder="UPI / Razorpay UTR Ref (optional)" className="min-h-[40px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                      <input value={assignForm.notes} onChange={(e) => setAssignForm({ ...assignForm, notes: e.target.value })} placeholder="Internal note (optional)" className="min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15" />
                    </div>
                  </form>
                )}

                <div className="rounded-2xl bg-[#0A1929] ring-1 ring-white/10 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                      <tr>
                        <th className="p-4">Shop</th>
                        <th className="p-4">Plan</th>
                        <th className="p-4">Status</th>
                        <th className="p-4">Amount</th>
                        <th className="p-4">Renewal</th>
                        <th className="p-4">Payment Ref</th>
                        <th className="p-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {(data?.subscriptions || []).length === 0 ? (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-xs text-slate-400">
                            No shop subscriptions yet — use the form above to activate a plan for any shop.
                          </td>
                        </tr>
                      ) : (
                        (data?.subscriptions || []).map((s) => (
                          <tr key={s.id}>
                            <td className="p-4 font-bold text-white flex items-center gap-2">
                              {s.shop_name} <DemoTag isDemo={s.is_demo} />
                            </td>
                            <td className="p-4 text-xs">{s.plan_name}</td>
                            <td className="p-4"><StatusPill status={s.status} /></td>
                            <td className="p-4 font-mono text-xs text-emerald-300">₹{s.amount_inr}</td>
                            <td className="p-4 font-mono text-xs text-slate-400">
                              {s.renewal_date ? new Date(s.renewal_date).toLocaleDateString("en-IN") : "—"}
                            </td>
                            <td className="p-4 font-mono text-[11px] text-slate-300">{s.payment_ref || "—"}</td>
                            <td className="p-4">
                              {canWrite && (
                                <div className="flex flex-wrap gap-1.5">
                                  {s.status !== "active" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void mutate(
                                          { action: "update_subscription", subscriptionId: s.id, status: "active", durationDays: 30 },
                                          "Subscription activated (+30d)!"
                                        )
                                      }
                                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                                    >
                                      Activate
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void mutate(
                                        { action: "update_subscription", subscriptionId: s.id, status: "active", durationDays: 30 },
                                        "Renewed +30 days!"
                                      )
                                    }
                                    className="rounded-lg bg-cyan-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                                  >
                                    +30d
                                  </button>
                                  {s.status !== "cancelled" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void mutate(
                                          { action: "update_subscription", subscriptionId: s.id, status: "cancelled" },
                                          "Subscription cancelled."
                                        )
                                      }
                                      className="rounded-lg bg-rose-600/80 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* PAYOUTS TAB */}
            {tab === "payouts" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
                  {canWrite && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={payoutPeriod}
                        onChange={(e) => setPayoutPeriod(e.target.value)}
                        placeholder="Period label (e.g. Week Dec 18–25)"
                        className="min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void mutate(
                            { action: "generate_payouts", periodLabel: payoutPeriod },
                            "Settlement payout batch generated from real orders!"
                          )
                        }
                        className="min-h-[40px] rounded-xl bg-cyan-500 px-4 text-xs font-extrabold text-[#061526] cursor-pointer"
                      >
                        Generate Payout Batch
                      </button>
                    </div>
                  )}
                  {canExport && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv(
                          "fisso-payouts.csv",
                          ["Shop", "Period", "Gross GMV", "Commission", "Net Payout", "Status", "UTR"],
                          (data?.payouts || []).map((p) => [p.shop_name, p.period_label, p.gross_gmv, p.commission_inr, p.net_payout_inr, p.status, p.utr_ref || ""])
                        )
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Download className="h-4 w-4 text-cyan-300" /> Export CSV
                    </button>
                  )}
                </div>

                {utrPrompt && (
                  <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#0A1929] p-4 ring-2 ring-emerald-500/50">
                    <input
                      value={utrPrompt.utr}
                      onChange={(e) => setUtrPrompt({ ...utrPrompt, utr: e.target.value })}
                      placeholder="Enter Bank / IMPS / UPI UTR Reference..."
                      className="flex-1 min-w-[200px] min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await mutate(
                          { action: "payout_status", payoutId: utrPrompt.payoutId, status: "paid", utrRef: utrPrompt.utr.trim() || `UTR${Date.now()}` },
                          "Payout marked PAID & audited."
                        );
                        setUtrPrompt(null);
                      }}
                      className="min-h-[42px] rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white cursor-pointer"
                    >
                      Confirm Paid
                    </button>
                    <button type="button" onClick={() => setUtrPrompt(null)} className="min-h-[42px] rounded-xl bg-white/10 px-3 text-xs font-bold text-white cursor-pointer">
                      Cancel
                    </button>
                  </div>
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
                              <div className="flex flex-wrap gap-1.5">
                                {p.status === "scheduled" && (
                                  <button type="button" onClick={() => void mutate({ action: "payout_status", payoutId: p.id, status: "approved" }, "Payout approved.")} className="rounded-lg bg-cyan-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer">
                                    Approve
                                  </button>
                                )}
                                <button type="button" onClick={() => setUtrPrompt({ payoutId: p.id, utr: "" })} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer">
                                  Mark Paid
                                </button>
                                {p.status !== "hold" && (
                                  <button type="button" onClick={() => void mutate({ action: "payout_status", payoutId: p.id, status: "hold" }, "Payout put on hold.")} className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer">
                                    Hold
                                  </button>
                                )}
                              </div>
                            )}
                            {p.utr_ref && <p className="font-mono text-[10px] text-slate-400 mt-1">UTR: {p.utr_ref}</p>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* REFUNDS TAB */}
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
                            <div className="space-y-1.5">
                              <input
                                value={refundNote[r.id] || ""}
                                onChange={(e) => setRefundNote({ ...refundNote, [r.id]: e.target.value })}
                                placeholder="Decision note..."
                                className="w-36 min-h-[32px] rounded-lg bg-[#061526] px-2 text-[11px] text-white ring-1 ring-white/15"
                              />
                              <div className="flex gap-1.5">
                                <button type="button" onClick={() => void mutate({ action: "refund_decision", refundId: r.id, decision: "approved", decisionNote: refundNote[r.id] || "Approved" }, "Refund approved.")} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer">Approve</button>
                                <button type="button" onClick={() => void mutate({ action: "refund_decision", refundId: r.id, decision: "rejected", decisionNote: refundNote[r.id] || "Rejected" }, "Refund rejected.")} className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer">Reject</button>
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* WEBHOOKS TAB */}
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
          </div>
        );
      }}
    </AdminShell>
  );
}
