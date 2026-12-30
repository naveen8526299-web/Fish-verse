"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Gift,
  Mail,
  MessageCircle,
  Plus,
  Sparkles,
  X,
} from "lucide-react";

interface PartnerOpsData {
  subscription: {
    id: string;
    name: string;
    plan_type: string;
    sub_status: string;
    effective_status: "lifetime" | "paused" | "cancelled" | "trial" | "active" | "expiring_soon" | "grace_period" | "expired";
    days_remaining: number | null;
    current_period_start: string | null;
    current_period_end: string | null;
    next_payment_amount: number;
    deposit_amount_paid: number;
    is_lifetime_access: boolean;
    notification_credits: number;
    item_count: number;
  };
  offers: Array<{
    id: string;
    title: string;
    message: string;
    badge_text: string;
    reminder_type?: string;
    plan_id?: string | null;
    plan_name?: string | null;
    plan_duration_days?: number | null;
    plan_features?: string[];
    original_price: number | null;
    offer_price: number | null;
    discount_percent?: number | null;
    discount_label: string | null;
    days_remaining_override?: number | null;
    cta_label: string;
    cta_url: string | null;
    banner_theme: "gold" | "emerald" | "ocean" | "urgent";
    valid_until: string;
    days_valid: number | null;
    is_dismissible: boolean;
  }>;
  availablePlans?: Array<{
    id: string;
    name: string;
    price_inr: number;
    original_price_inr?: number | null;
    discount_percent?: number;
    duration_days?: number;
    is_premium?: boolean;
    billing_cycle: string;
    commission_pct: number;
    max_products: number;
    badge_label: string | null;
    features: string[];
  }>;
  messages: Array<{
    id: string;
    title: string;
    body: string;
    category: string;
    priority: "normal" | "urgent";
    cta_url: string | null;
    is_read: boolean;
    created_at: string;
  }>;
  unreadMessages: number;
  payments: Array<{
    id: string;
    plan_type: string;
    amount: number;
    period_days: number;
    utr_number: string;
    status: "pending" | "approved" | "rejected";
    admin_note: string | null;
    created_at: string;
  }>;
}

const THEME_CLASSES: Record<string, string> = {
  gold: "bg-[radial-gradient(circle_at_top_right,rgba(251,191,36,0.34),transparent_48%),linear-gradient(135deg,#071525_0%,#132338_55%,#3b2806_100%)] text-white ring-2 ring-amber-400/60 shadow-xl shadow-amber-950/30",
  emerald:
    "bg-[radial-gradient(circle_at_top_right,rgba(52,211,153,0.30),transparent_46%),linear-gradient(135deg,#022c22_0%,#064e3b_52%,#0f766e_100%)] text-white ring-2 ring-emerald-400/55 shadow-xl shadow-emerald-950/30",
  ocean:
    "bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.30),transparent_46%),linear-gradient(135deg,#031628_0%,#0c2a46_55%,#075985_100%)] text-white ring-2 ring-cyan-400/55 shadow-xl shadow-cyan-950/30",
  urgent:
    "bg-[radial-gradient(circle_at_top_right,rgba(251,146,60,0.36),transparent_46%),linear-gradient(135deg,#450a0a_0%,#881337_52%,#9a3412_100%)] text-white ring-2 ring-rose-400/70 shadow-xl shadow-rose-950/35",
};

export function PartnerSubscriptionAndOfferBanners({
  itemCount,
  onAddFishClick,
}: {
  itemCount: number;
  onAddFishClick: () => void;
}) {
  const [ops, setOps] = useState<PartnerOpsData | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [renewOpen, setRenewOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [utr, setUtr] = useState("");
  const [selectedOffer, setSelectedOffer] = useState<{ title: string; amount: number; planType: string; days: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadOps = useCallback(async () => {
    try {
      const res = await fetch("/api/partner/ops", { cache: "no-store" });
      if (res.ok) setOps(await res.json());
    } catch {
      // Ignore transient failure
    }
  }, []);

  useEffect(() => {
    void loadOps();
    const t = window.setInterval(() => void loadOps(), 30_000);
    return () => window.clearInterval(t);
  }, [loadOps]);

  const submitRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (utr.trim().length < 6) {
      toast.error("Enter a valid 6+ digit UPI UTR reference ID.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/partner/ops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_renewal_utr",
          planType: selectedOffer?.planType || "monthly",
          amount: selectedOffer?.amount ?? ops?.subscription.next_payment_amount ?? 499,
          periodDays: selectedOffer?.days || 30,
          utrNumber: utr.trim(),
        }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(d.error || "Could not submit payment proof.");
        return;
      }
      toast.success("Renewal UTR submitted! FissoFish team will verify & activate shortly.");
      setUtr("");
      setRenewOpen(false);
      await loadOps();
    } finally {
      setSubmitting(false);
    }
  };

  const markMsgRead = async (messageId: string) => {
    setOps((prev) =>
      prev
        ? {
            ...prev,
            messages: prev.messages.map((m) => (m.id === messageId ? { ...m, is_read: true } : m)),
            unreadMessages: Math.max(0, prev.unreadMessages - 1),
          }
        : prev
    );
    await fetch("/api/partner/ops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_message_read", messageId }),
    }).catch(() => {});
  };

  const sub = ops?.subscription;
  const visibleOffers = (ops?.offers || []).filter((o) => !dismissedIds.includes(o.id));
  const status = sub?.effective_status;
  const expiredOrGrace =
    status === "expired" || status === "grace_period" || status === "cancelled";
  const expiringSoon = status === "expiring_soon";
  const topOffer = visibleOffers[0];

  return (
    <div className="space-y-3">
      {/* 1. Missing Fish Items Nudge */}
      {itemCount === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 ring-2 ring-amber-400 text-[#031628]">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm sm:text-base font-extrabold">
                No fish items added yet! (மீன் இன்னும் சேர்க்கப்படவில்லை)
              </p>
              <p className="text-xs sm:text-sm text-slate-700">
                Add your fish &amp; today&apos;s prices to start getting online orders and appear in your area.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onAddFishClick}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#C2410C] px-4 text-xs sm:text-sm font-extrabold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Fish Now
          </button>
        </div>
      )}

      {/* 2. Subscription Status Banner */}
      {sub && (
        <>
          {status === "lifetime" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-[#031628] via-emerald-900 to-[#031628] px-4 py-3 text-white ring-1 ring-amber-400/50">
              <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold">
                <Crown className="h-4 w-4 text-amber-400" />
                Lifetime Core Access Active • ₹0/month
              </span>
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="rounded-full bg-white/15 px-2.5 py-0.5">
                  Credits: {sub.notification_credits}
                </span>
                <button
                  type="button"
                  onClick={() => setInboxOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-[#031628] cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Offers &amp; Messages
                  {(ops?.unreadMessages || 0) > 0 && (
                    <span className="rounded-full bg-rose-600 px-1.5 text-[10px] text-white">
                      {ops?.unreadMessages}
                    </span>
                  )}
                </button>
              </div>
            </div>
          ) : expiredOrGrace ? (
            <div className="rounded-3xl bg-gradient-to-r from-rose-700 via-red-600 to-orange-600 p-5 text-white shadow-xl space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-rose-700">
                    {status === "cancelled"
                      ? "SUBSCRIPTION CANCELLED"
                      : status === "grace_period"
                      ? "GRACE PERIOD — PAY NOW TO AVOID SUSPENSION"
                      : "TRIAL / PLAN OVER — SUSPENDED IF UNPAID"}
                  </span>
                  <h3 className="mt-1 font-display text-lg sm:text-xl font-extrabold">
                    {status === "cancelled"
                      ? "Your Subscription Was Cancelled — Pay Premium to Continue"
                      : "Your Trial / Subscription Is Over — Pay Premium to Continue"}
                  </h3>
                  <p className="text-xs sm:text-sm text-white/95">
                    {sub.current_period_end && `Ended: ${new Date(sub.current_period_end).toLocaleDateString("en-IN")} • `}
                    Next Payment: <strong>₹{sub.next_payment_amount}</strong>
                    {topOffer?.offer_price ? ` • Active Offer: ₹${topOffer.offer_price} (${topOffer.badge_text})` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOffer(
                        topOffer?.offer_price
                          ? { title: topOffer.title, amount: topOffer.offer_price, planType: "christmas_lifetime", days: 365 }
                          : { title: "Monthly Renewal", amount: sub.next_payment_amount || 499, planType: "monthly", days: 30 }
                      );
                      setRenewOpen(true);
                    }}
                    className="min-h-[46px] rounded-xl bg-white px-4 text-xs sm:text-sm font-extrabold text-rose-700 shadow cursor-pointer"
                  >
                    Renew / Claim Offer
                  </button>
                  <a
                    href="https://wa.me/919363228912?text=Hi%20FissoFish%2C%20I%20want%20to%20renew%20my%20shop%20subscription."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#031628] px-4 text-xs font-extrabold text-white"
                  >
                    <MessageCircle className="h-4 w-4 text-emerald-400" /> WhatsApp Support
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 ring-1 ${
                expiringSoon
                  ? "bg-amber-50 ring-amber-400 text-amber-950"
                  : "bg-white ring-slate-200 text-[#0F2942]"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#031628] px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-white">
                  {sub.plan_type.replace("_", " ")}
                </span>
                <span>
                  Valid for <strong>{Math.max(0, sub.days_remaining ?? 0)} days</strong>
                </span>
                {sub.current_period_end && (
                  <span className="opacity-75">
                    • Expires {new Date(sub.current_period_end).toLocaleDateString("en-IN")}
                  </span>
                )}
                <span>• Next Pay: <strong>₹{sub.next_payment_amount}</strong></span>
                <span className="opacity-75">• Credits: {sub.notification_credits}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setInboxOpen(true)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-extrabold text-[#0F2942] ring-1 ring-slate-300 cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5 text-[#C2410C]" />
                  Offers &amp; Messages
                  {(ops?.unreadMessages || 0) > 0 && (
                    <span className="rounded-full bg-rose-600 px-1.5 text-[10px] text-white">
                      {ops?.unreadMessages}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOffer({
                      title: "Renew Subscription",
                      amount: sub.next_payment_amount || 499,
                      planType: "monthly",
                      days: 30,
                    });
                    setRenewOpen(true);
                  }}
                  className="min-h-[38px] rounded-xl bg-emerald-600 px-3.5 text-xs font-extrabold text-white cursor-pointer"
                >
                  {expiringSoon ? "Renew Now" : "Plan & Payments"}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* 3. Active Admin-Pushed Premium Reminder & Discount Banners */}
      {visibleOffers.map((o) => {
        const feats = Array.isArray(o.plan_features) ? o.plan_features.slice(0, 5) : [];
        const daysLabel =
          o.days_remaining_override !== null && o.days_remaining_override !== undefined
            ? o.days_remaining_override === 0
              ? "FINAL DAY"
              : `${o.days_remaining_override} Day(s) Left`
            : o.days_valid !== null
            ? `Valid ${Math.max(0, o.days_valid)} day(s)`
            : null;
        const savings =
          o.original_price && o.offer_price !== null && o.original_price > o.offer_price
            ? Math.round(o.original_price - o.offer_price)
            : 0;
        return (
          <div
            key={o.id}
            className={`rounded-3xl p-5 sm:p-6 ${THEME_CLASSES[o.banner_theme] || THEME_CLASSES.gold}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white ring-1 ring-white/25">
                    <Sparkles className="h-3 w-3 text-amber-300" /> {o.badge_text}
                  </span>
                  {o.plan_name && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#031628]">
                      <Crown className="h-3 w-3" /> {o.plan_name}
                    </span>
                  )}
                  {daysLabel && (
                    <span className="rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-200">
                      ⏳ {daysLabel}
                    </span>
                  )}
                </div>
                <p className="font-display text-lg sm:text-xl font-extrabold text-white leading-snug">
                  {o.title}
                </p>
                <p className="text-xs sm:text-sm text-white/90 max-w-2xl leading-relaxed">
                  {o.message}
                </p>
                {feats.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {feats.map((f, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/95"
                      >
                        <CheckCircle2 className="h-3 w-3 text-emerald-300 shrink-0" /> {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
                {o.offer_price !== null && (
                  <div className="sm:text-right">
                    <div className="flex sm:justify-end items-baseline gap-2">
                      {o.original_price && o.original_price > o.offer_price && (
                        <span className="text-sm line-through text-white/60">
                          ₹{o.original_price}
                        </span>
                      )}
                      <span className="font-mono text-3xl font-extrabold text-amber-300">
                        ₹{o.offer_price}
                      </span>
                    </div>
                    <p className="text-[11px] font-bold text-emerald-300">
                      {o.plan_duration_days ? `${o.plan_duration_days} days` : ""}
                      {o.discount_percent ? ` • ${o.discount_percent}% OFF` : ""}
                      {savings > 0 ? ` (Save ₹${savings})` : o.discount_label ? ` • ${o.discount_label}` : ""}
                    </p>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOffer({
                        title: o.plan_name ? `${o.plan_name} — ${o.title}` : o.title,
                        amount: o.offer_price ?? sub?.next_payment_amount ?? 499,
                        planType: o.plan_name || "monthly",
                        days: o.plan_duration_days || 30,
                      });
                      setRenewOpen(true);
                    }}
                    className="min-h-[46px] rounded-xl bg-white px-5 text-xs sm:text-sm font-extrabold text-[#031628] shadow-lg hover:bg-amber-50 cursor-pointer"
                  >
                    {o.cta_label || "Pay & Continue"} →
                  </button>
                  {o.is_dismissible && (
                    <button
                      type="button"
                      aria-label="Dismiss offer"
                      onClick={() => setDismissedIds((prev) => [...prev, o.id])}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-black/25 flex items-center justify-center text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* Renewal / Choose Plan & Payment Proof Modal */}
      {renewOpen && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={submitRenewal}
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-4 text-[#031628]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-extrabold">
                  {selectedOffer?.title || "Choose Plan & Renew Subscription"}
                </h3>
                <p className="text-xs text-slate-600">
                  Choose a plan below (including Premium discounts), pay via UPI, and submit your UTR for activation.
                </p>
              </div>
              <button type="button" onClick={() => setRenewOpen(false)} className="rounded-lg bg-slate-100 p-2 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Available Plans Chooser */}
            {(ops?.availablePlans || []).length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Available Plans — Tap to Select
                </p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {(ops?.availablePlans || []).map((pl) => {
                    const selected = selectedOffer?.planType === pl.name;
                    const feats = Array.isArray(pl.features) ? pl.features.slice(0, 4) : [];
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() =>
                          setSelectedOffer({
                            title: pl.name,
                            amount: pl.price_inr,
                            planType: pl.name,
                            days: pl.duration_days || 30,
                          })
                        }
                        className={`rounded-2xl p-3.5 text-left space-y-1.5 transition cursor-pointer ring-2 ${
                          pl.is_premium
                            ? selected
                              ? "bg-[#031628] text-white ring-amber-400"
                              : "bg-[#07192d] text-white ring-amber-400/40"
                            : selected
                            ? "bg-emerald-50 text-[#031628] ring-emerald-600"
                            : "bg-slate-50 text-[#031628] ring-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold flex items-center gap-1">
                            {pl.is_premium && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                            {pl.name}
                          </span>
                          {pl.discount_percent ? (
                            <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold text-[#031628]">
                              {pl.discount_percent}% OFF
                            </span>
                          ) : null}
                        </div>
                        <p className="font-mono text-lg font-extrabold">
                          {pl.original_price_inr && pl.original_price_inr > pl.price_inr && (
                            <span className="mr-1.5 text-xs line-through opacity-60">
                              ₹{pl.original_price_inr}
                            </span>
                          )}
                          ₹{pl.price_inr}
                          <span className="text-[10px] font-normal opacity-75">
                            {" "}/ {pl.duration_days || 30}d
                          </span>
                        </p>
                        <p className="text-[10px] opacity-80">
                          {pl.commission_pct}% comm • {pl.max_products >= 9999 ? "Unlimited items" : `${pl.max_products} items`}
                        </p>
                        {feats.length > 0 && (
                          <ul className="space-y-0.5 text-[10px] opacity-90 pt-1">
                            {feats.map((f, i) => (
                              <li key={i}>• {f}</li>
                            ))}
                          </ul>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200 space-y-1 text-center">
              <p className="text-xs font-bold text-emerald-800 uppercase">Amount Payable</p>
              <p className="font-mono text-3xl font-extrabold text-emerald-900">
                ₹{selectedOffer?.amount ?? sub?.next_payment_amount ?? 499}
              </p>
              <p className="text-xs font-mono font-bold text-slate-700 pt-1">
                UPI Support: +91 93632 28912 (FissoFish / VABNEX)
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2942] mb-1">
                UPI UTR / Reference Number *
              </label>
              <input
                required
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                placeholder="e.g. 435912345678"
                className="w-full min-h-[48px] rounded-xl bg-slate-50 px-3.5 font-mono text-base font-bold ring-1 ring-slate-300"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[50px] rounded-xl bg-emerald-600 text-sm font-extrabold text-white cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Payment Proof for Activation"}
            </button>
          </form>
        </div>
      )}

      {/* Offers, Messages & Payment History Drawer Modal */}
      {inboxOpen && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-5 text-[#031628]">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-lg font-extrabold flex items-center gap-2">
                <Gift className="h-5 w-5 text-[#C2410C]" /> Offers, Messages &amp; Subscription
              </h3>
              <button type="button" onClick={() => setInboxOpen(false)} className="rounded-lg bg-slate-100 p-2 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages Inbox */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Messages from FissoFish ({ops?.messages.length || 0})
              </h4>
              {(ops?.messages || []).length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">No messages yet.</p>
              ) : (
                (ops?.messages || []).map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-2xl p-4 ring-1 space-y-1 ${
                      m.is_read ? "bg-slate-50 ring-slate-200" : "bg-amber-50 ring-amber-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-extrabold">
                        {!m.is_read && <span className="mr-1.5 text-rose-600">●</span>}
                        {m.title}
                      </p>
                      {!m.is_read && (
                        <button
                          type="button"
                          onClick={() => void markMsgRead(m.id)}
                          className="rounded-lg bg-[#031628] px-2.5 py-1 text-[10px] font-bold text-white shrink-0 cursor-pointer"
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-700">{m.body}</p>
                    <p className="text-[10px] text-slate-500">
                      {new Date(m.created_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Payment History */}
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Subscription Payment History
              </h4>
              {(ops?.payments || []).length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">No payments submitted yet.</p>
              ) : (
                <div className="space-y-2">
                  {(ops?.payments || []).map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 text-xs">
                      <div>
                        <p className="font-mono font-bold">₹{p.amount} • UTR: {p.utr_number}</p>
                        <p className="text-[11px] text-slate-500">{new Date(p.created_at).toLocaleDateString("en-IN")}</p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                          p.status === "approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : p.status === "rejected"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {p.status === "approved" && <CheckCircle2 className="h-3 w-3" />}
                        {p.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
