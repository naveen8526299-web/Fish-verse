"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { Mail, Plus, Send, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";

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
  original_price: number | null;
  offer_price: number | null;
  discount_label: string | null;
  cta_label: string;
  banner_theme: "gold" | "emerald" | "ocean" | "urgent";
  target_scope: string;
  valid_until: string;
  is_active: boolean;
  is_dismissible: boolean;
}

const PREVIEW_THEMES: Record<string, string> = {
  gold: "from-amber-500 via-yellow-500 to-orange-500 text-[#031628]",
  emerald: "from-emerald-600 via-teal-600 to-emerald-700 text-white",
  ocean: "from-[#031628] via-[#0F2942] to-cyan-700 text-white",
  urgent: "from-rose-600 via-red-600 to-orange-600 text-white",
};

export default function AdminOffersPage() {
  const [section, setSection] = useState<"banners" | "coupons">("banners");
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [partnerOffers, setPartnerOffers] = useState<PartnerOfferRow[]>([]);
  const [code, setCode] = useState("");
  const [type, setType] = useState<"flat" | "percent">("flat");
  const [value, setValue] = useState(100);
  const [minOrder, setMinOrder] = useState(499);

  // Partner Banner Form
  const [bTitle, setBTitle] = useState("");
  const [bMsg, setBMsg] = useState("");
  const [bBadge, setBBadge] = useState("CHRISTMAS OFFER");
  const [bOrig, setBOrig] = useState("1999");
  const [bOffer, setBOffer] = useState("500");
  const [bTheme, setBTheme] = useState<"gold" | "emerald" | "ocean" | "urgent">("gold");
  const [bScope, setBScope] = useState<"all" | "expired_only" | "trial_only" | "no_items_only">("all");
  const [bDays, setBDays] = useState("7");
  const [bCta, setBCta] = useState("Claim Offer");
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

  const createBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const validUntil = new Date(Date.now() + Math.max(1, Number(bDays || 7)) * 86_400_000).toISOString();
    const res = await fetch("/api/admin/partner-offers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        title: bTitle,
        message: bMsg,
        badgeText: bBadge,
        originalPrice: bOrig ? Number(bOrig) : null,
        offerPrice: bOffer ? Number(bOffer) : null,
        discountLabel: bOrig && bOffer ? `Save ₹${Math.max(0, Number(bOrig) - Number(bOffer))}` : null,
        ctaLabel: bCta,
        bannerTheme: bTheme,
        targetScope: bScope,
        validUntil,
        notifyNow: true,
      }),
    });
    if (res.ok) {
      setBTitle("");
      setBMsg("");
      toast.success("Partner offer banner published & popup alert sent!");
      await load();
    } else {
      const err = (await res.json()) as { error?: string };
      toast.error(err.error || "Could not create banner.");
    }
  };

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
                  <form onSubmit={createBanner} className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-amber-400/30 space-y-4">
                    <h2 className="text-base font-extrabold text-white">Create Shop Owner Offer Banner</h2>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <input required value={bTitle} onChange={(e) => setBTitle(e.target.value)} placeholder="Banner Title (e.g. ₹500 One-Time Offer!)" className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15" />
                      <input value={bBadge} onChange={(e) => setBBadge(e.target.value)} placeholder="Badge Text" className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15" />
                      <select value={bScope} onChange={(e) => setBScope(e.target.value as typeof bScope)} className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15">
                        <option value="all">Target: All Shops</option>
                        <option value="expired_only">Target: Expired / Grace Only</option>
                        <option value="trial_only">Target: Trial / Expiring Only</option>
                        <option value="no_items_only">Target: No Items Added</option>
                      </select>
                      <input type="number" min={0} value={bOrig} onChange={(e) => setBOrig(e.target.value)} placeholder="Original ₹" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                      <input type="number" min={0} value={bOffer} onChange={(e) => setBOffer(e.target.value)} placeholder="Offer ₹" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                      <input type="number" min={1} value={bDays} onChange={(e) => setBDays(e.target.value)} placeholder="Valid Days" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                    </div>
                    <textarea required rows={2} value={bMsg} onChange={(e) => setBMsg(e.target.value)} placeholder="Short offer message for shop owners..." className="w-full rounded-xl bg-[#061526] p-3 text-xs text-white ring-1 ring-white/15" />
                    <div className="flex flex-wrap items-center gap-3">
                      <select value={bTheme} onChange={(e) => setBTheme(e.target.value as typeof bTheme)} className="min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15">
                        <option value="gold">Theme: Gold</option>
                        <option value="emerald">Theme: Emerald</option>
                        <option value="ocean">Theme: Ocean</option>
                        <option value="urgent">Theme: Urgent Red</option>
                      </select>
                      <input value={bCta} onChange={(e) => setBCta(e.target.value)} placeholder="Button Text" className="min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15" />
                      <button type="submit" className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-400 px-5 text-xs font-extrabold text-[#031628] cursor-pointer">
                        <Plus className="h-4 w-4" /> Publish &amp; Alert Shops
                      </button>
                    </div>

                    {/* Live Mobile Banner Preview */}
                    <div className={`rounded-2xl bg-gradient-to-r p-4 ${PREVIEW_THEMES[bTheme]}`}>
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                        <Sparkles className="h-3 w-3" /> {bBadge || "SPECIAL OFFER"}
                      </span>
                      <p className="mt-1 text-sm font-extrabold">{bTitle || "Your Banner Title Preview"}</p>
                      <p className="text-xs opacity-90">{bMsg || "Your offer message will appear here on Partner Dashboard."}</p>
                    </div>
                  </form>
                )}

                <div className="grid gap-4 md:grid-cols-2">
                  {partnerOffers.map((o) => (
                    <div key={o.id} className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">{o.badge_text}</span>
                          <p className="mt-1 font-bold text-white">{o.title}</p>
                        </div>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-200">{o.target_scope}</span>
                      </div>
                      <p className="text-xs text-slate-300">{o.message}</p>
                      <p className="text-[11px] font-mono text-slate-400">
                        {o.offer_price !== null ? `₹${o.offer_price}` : ""} • Valid until {new Date(o.valid_until).toLocaleDateString("en-IN")}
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
