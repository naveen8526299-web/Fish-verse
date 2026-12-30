"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { Mail, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  SubscriptionReminderComposer,
  type ComposerPlanOption,
  type ComposerShopOption,
} from "@/components/admin/SubscriptionReminderComposer";

interface CouponRow {
  id: string;
  code: string;
  discount_type: string;
  discount_value: number;
  max_discount_inr: number | null;
  min_order_inr: number;
  usage_limit_total: number;
  usage_count: number;
  per_customer_limit: number;
  active: boolean;
  valid_until: string;
  is_demo: boolean;
}

interface PartnerOfferRow {
  id: string;
  title: string;
  message: string;
  badge_text: string;
  reminder_type?: string;
  plan_name?: string | null;
  plan_duration_days?: number | null;
  original_price: number | null;
  offer_price: number | null;
  discount_percent?: number | null;
  discount_label: string | null;
  cta_label: string;
  banner_theme: "gold" | "emerald" | "ocean" | "urgent";
  target_scope: string;
  valid_until: string;
  is_active: boolean;
  is_dismissible: boolean;
}

export default function AdminOffersPage() {
  const [section, setSection] = useState<"banners" | "coupons">("banners");
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [partnerOffers, setPartnerOffers] = useState<PartnerOfferRow[]>([]);
  const [partnerShops, setPartnerShops] = useState<ComposerShopOption[]>([]);
  const [partnerPlans, setPartnerPlans] = useState<ComposerPlanOption[]>([]);
  const [code, setCode] = useState("");
  const [type, setType] = useState<"flat" | "percent">("flat");
  const [value, setValue] = useState(100);
  const [minOrder, setMinOrder] = useState(499);
  const [autoPreview, setAutoPreview] = useState<{
    eligibleCount: number;
    alreadySentCount: number;
    activeOffersCount: number;
    activeCouponsCount: number;
  } | null>(null);
  const [adHeadline, setAdHeadline] = useState("");
  const [adMessage, setAdMessage] = useState("");
  const [adSending, setAdSending] = useState(false);

  const load = useCallback(async () => {
    const [cRes, pRes, aRes] = await Promise.all([
      fetch("/api/admin/offers", { cache: "no-store" }),
      fetch("/api/admin/partner-offers", { cache: "no-store" }),
      fetch("/api/cron/daily-offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun: true }),
      }),
    ]);
    if (cRes.ok) {
      const d = await cRes.json();
      setCoupons(d.coupons || []);
    }
    if (pRes.ok) {
      const d = await pRes.json();
      setPartnerOffers(d.offers || []);
      setPartnerShops(d.shops || []);
      setPartnerPlans(d.plans || []);
    }
    if (aRes.ok) {
      const d = await aRes.json();
      setAutoPreview({
        eligibleCount: Number(d.eligibleCount || 0),
        alreadySentCount: Number(d.alreadySentCount || 0),
        activeOffersCount: Number(d.activeOffersCount || 0),
        activeCouponsCount: Number(d.activeCouponsCount || 0),
      });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/offers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create", code, discount_type: type, discount_value: value, min_order_inr: minOrder }),
    });
    if (res.ok) {
      setCode("");
      toast.success("Coupon created (atomic redemption enabled).");
      await load();
    } else {
      const err = (await res.json()) as { error?: string };
      toast.error(err.error || "Failed.");
    }
  };

  return (
    <AdminShell
      resource="offers"
      title="Offers, Banners & Platform Coupons"
      subtitle="Push subscription & renewal offer banners directly to shop owners + manage customer coupons"
    >
      {({ user }) => {
        const canCreate = hasPerm(user.permissions, "offers", "create") && !user.readOnlySupport;
        const canUpdate = hasPerm(user.permissions, "offers", "update") && !user.readOnlySupport;
        const canDelete = hasPerm(user.permissions, "offers", "delete") && !user.readOnlySupport;

        return (
          <div className="space-y-6">
            {/* Automated Daily Offer & Ad Email Sender (DPDP Consent-Safe) */}
            <div className="rounded-2xl bg-[#0A1929] p-4 sm:p-5 ring-1 ring-emerald-400/25 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="font-display text-base font-extrabold text-white flex items-center gap-2">
                    <Mail className="h-4 w-4 text-emerald-300" />
                    Automated Customer Offer &amp; Ad Emails
                  </h2>
                  <p className="text-xs text-slate-300">
                    Runs automatically every morning at <strong>08:30 AM IST</strong> (Vercel Cron) for opted-in customers only, with 1-click unsubscribe &amp; duplicate protection.
                  </p>
                </div>
                <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-extrabold text-emerald-200 ring-1 ring-emerald-400/30">
                  Daily Cron Active • 08:30 IST
                </span>
              </div>

              {autoPreview && (
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-lg bg-white/5 px-2.5 py-1 text-cyan-200 font-bold">
                    Opted-in Queue: {autoPreview.eligibleCount}
                  </span>
                  <span className="rounded-lg bg-white/5 px-2.5 py-1 text-emerald-200 font-bold">
                    Sent Today: {autoPreview.alreadySentCount}
                  </span>
                  <span className="rounded-lg bg-white/5 px-2.5 py-1 text-amber-200 font-bold">
                    Live Offers: {autoPreview.activeOffersCount} • Coupons: {autoPreview.activeCouponsCount}
                  </span>
                </div>
              )}

              {canCreate && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={adHeadline}
                    onChange={(e) => setAdHeadline(e.target.value)}
                    placeholder="Custom subject (optional, e.g. Sunday Fresh Vanjaram Offer!)"
                    className="min-h-[42px] rounded-xl bg-[#031628] px-3 text-xs text-white ring-1 ring-white/15"
                  />
                  <input
                    value={adMessage}
                    onChange={(e) => setAdMessage(e.target.value)}
                    placeholder="Short ad message (optional)"
                    className="min-h-[42px] rounded-xl bg-[#031628] px-3 text-xs text-white ring-1 ring-white/15"
                  />
                </div>
              )}

              {canCreate && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={adSending}
                    onClick={async () => {
                      setAdSending(true);
                      try {
                        const r = await fetch("/api/cron/daily-offers", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            dryRun: false,
                            customHeadline: adHeadline || undefined,
                            customMessage: adMessage || undefined,
                          }),
                        });
                        const d = await r.json();
                        if (d.domainWarning) toast.warning(d.domainWarning);
                        else if (d.error) toast.error(d.error);
                        else toast.success(`Sent ${d.sentCount} offer email(s)! (${d.failedCount} failed)`);
                        await load();
                      } finally {
                        setAdSending(false);
                      }
                    }}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-[#031628] hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {adSending ? "Sending..." : "Send Offer Ad Emails Now"}
                  </button>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button type="button" onClick={() => setSection("banners")} className={`min-h-[40px] rounded-xl px-4 text-xs font-bold uppercase cursor-pointer ${section === "banners" ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-300"}`}>
                Shop Owner Offer Banners ({partnerOffers.length})
              </button>
              <button type="button" onClick={() => setSection("coupons")} className={`min-h-[40px] rounded-xl px-4 text-xs font-bold uppercase cursor-pointer ${section === "coupons" ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-300"}`}>
                Customer Coupons ({coupons.length})
              </button>
            </div>

            {section === "banners" && (
              <div className="space-y-5">
                {canCreate && (
                  <SubscriptionReminderComposer
                    shops={partnerShops}
                    plans={partnerPlans}
                    onSent={load}
                  />
                )}

                <div className="grid gap-4 md:grid-cols-2">
                  {partnerOffers.map((o) => (
                    <div key={o.id} className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap gap-1.5">
                            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">{o.badge_text}</span>
                            {o.plan_name && (
                              <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold text-cyan-200">{o.plan_name}</span>
                            )}
                          </div>
                          <p className="mt-1 font-bold text-white">{o.title}</p>
                        </div>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-200">{o.target_scope}</span>
                      </div>
                      <p className="text-xs text-slate-300">{o.message}</p>
                      <p className="text-[11px] font-mono text-slate-400">
                        {o.offer_price !== null ? `₹${o.offer_price}` : ""}
                        {o.discount_percent ? ` (${o.discount_percent}% OFF)` : ""}
                        {o.plan_duration_days ? ` • ${o.plan_duration_days}d` : ""}
                        {" • "}Valid until {new Date(o.valid_until).toLocaleDateString("en-IN")}
                      </p>
                      <div className="flex gap-2">
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/admin/partner-offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "toggle", id: o.id, isActive: !o.is_active }) });
                              await load();
                            }}
                            className={`rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${o.is_active ? "bg-emerald-600/20 text-emerald-200" : "bg-slate-600/40 text-slate-300"}`}
                          >
                            {o.is_active ? "Active" : "Paused"}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/admin/partner-offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", id: o.id }) });
                              await load();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600/20 px-3 py-1 text-xs font-bold text-rose-200 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {section === "coupons" && (
              <div className="space-y-6">
                {canCreate && (
                  <form onSubmit={createCoupon} className="flex flex-wrap items-end gap-3 rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">Coupon Code</label>
                      <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="KOVAI50" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-sm text-white ring-1 ring-white/15" />
                    </div>
                    <select aria-label="Discount type" value={type} onChange={(e) => setType(e.target.value as "flat" | "percent")} className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15">
                      <option value="flat">Flat ₹</option>
                      <option value="percent">Percent %</option>
                    </select>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">Value</label>
                      <input type="number" min={1} value={value} onChange={(e) => setValue(Number(e.target.value))} className="w-24 min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-sm text-white ring-1 ring-white/15" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">Min Order (₹)</label>
                      <input type="number" min={0} value={minOrder} onChange={(e) => setMinOrder(Number(e.target.value))} className="w-28 min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-sm text-white ring-1 ring-white/15" />
                    </div>
                    <button type="submit" className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-500 px-4 text-xs font-extrabold text-[#061526] cursor-pointer">
                      <Plus className="h-4 w-4" /> Create Coupon
                    </button>
                  </form>
                )}

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {coupons.map((c) => (
                    <div key={c.id} className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-lg font-extrabold text-cyan-200">{c.code}</span>
                        <DemoTag isDemo={c.is_demo} />
                      </div>
                      <p className="text-sm font-bold text-white">
                        {c.discount_type === "percent" ? `${c.discount_value}% OFF` : `Flat ₹${c.discount_value} OFF`}
                        {c.max_discount_inr ? ` (cap ₹${c.max_discount_inr})` : ""}
                      </p>
                      <p className="text-xs text-slate-400">
                        Min bill ₹{c.min_order_inr} • Used {c.usage_count} / {c.usage_limit_total} • Limit {c.per_customer_limit}/phone
                      </p>
                      <div className="flex gap-2 pt-2">
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/admin/offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "toggle", id: c.id, active: !c.active }) });
                              await load();
                            }}
                            className={`min-h-[36px] rounded-lg px-3 text-xs font-bold cursor-pointer ${c.active ? "bg-emerald-600/20 text-emerald-200" : "bg-slate-600/40 text-slate-300"}`}
                          >
                            {c.active ? "Active" : "Paused"}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/admin/offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", id: c.id }) });
                              await load();
                            }}
                            aria-label={`Delete ${c.code}`}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-rose-600/20 px-3 text-xs font-bold text-rose-200 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      }}
    </AdminShell>
  );
}
