"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crown,
  Mail,
  MessageCircle,
  Rocket,
  Send,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

export interface ComposerShopOption {
  id: string;
  name: string;
  area?: string;
  owner_phone?: string;
  plan_type?: string;
  sub_status?: string;
  current_period_end?: string | null;
  next_payment_amount?: number;
  is_lifetime_access?: boolean;
}

export interface ComposerPlanOption {
  id: string;
  name: string;
  price_inr: number;
  original_price_inr?: number | null;
  discount_percent?: number;
  duration_days?: number;
  is_premium?: boolean;
  commission_pct?: number;
  max_products?: number;
  badge_label?: string | null;
  features?: string[];
  active?: boolean;
}

type ReminderType =
  | "offer"
  | "friendly_reminder"
  | "motivational_grow"
  | "last_reminder"
  | "expired_reactivate"
  | "premium_upgrade_offer";

type BannerTheme = "gold" | "emerald" | "ocean" | "urgent";

const PRESETS: Array<{
  id: ReminderType;
  label: string;
  badge: string;
  title: string;
  message: string;
  theme: BannerTheme;
  cta: string;
  icon: typeof Crown;
}> = [
  {
    id: "motivational_grow",
    label: "Motivate & Grow",
    badge: "KEEP GROWING 🚀",
    title: "Your Shop Is Growing! Renew to Keep Orders Flowing",
    message:
      "Customers in your area are actively searching for fresh fish today. Renew your plan now to stay visible on top and grow your daily sales! (உங்கள் கடை தொடர்ந்து வாடிக்கையாளர்களிடம் செல்ல இப்போதே புதுப்பிக்கவும்!)",
    theme: "emerald",
    cta: "Pay & Continue Growing",
    icon: Rocket,
  },
  {
    id: "last_reminder",
    label: "Last Reminder",
    badge: "LAST REMINDER",
    title: "Final Reminder: Renew Today to Avoid Shop Pause",
    message:
      "This is your last reminder before your subscription ends. Pay today to keep accepting online orders, WhatsApp bills & delivery slots without interruption!",
    theme: "urgent",
    cta: "Pay & Continue Now",
    icon: AlertTriangle,
  },
  {
    id: "premium_upgrade_offer",
    label: "Premium Discount",
    badge: "PREMIUM OFFER",
    title: "Limited-Time Premium Upgrade Discount!",
    message:
      "Unlock featured top ranking, lowest commission, unlimited items & priority WhatsApp alerts with an exclusive partner discount.",
    theme: "gold",
    cta: "Claim Premium Discount",
    icon: Crown,
  },
  {
    id: "friendly_reminder",
    label: "Friendly Reminder",
    badge: "PLAN REMINDER",
    title: "Your Plan Ends Soon — Renew in 1 Minute",
    message:
      "Thank you for partnering with FissoFish! Renew early to keep your shop open, keep your ratings & avoid any downtime.",
    theme: "ocean",
    cta: "Renew My Plan",
    icon: Clock,
  },
  {
    id: "expired_reactivate",
    label: "Expired Reactivate",
    badge: "COME BACK OFFER",
    title: "Restart Your Shop Today With a Special Discount",
    message:
      "Your subscription period has ended, so your storefront is paused. Reactivate now at a special partner price and start taking fresh orders today!",
    theme: "urgent",
    cta: "Reactivate Shop Now",
    icon: Sparkles,
  },
];

export const PREMIUM_BANNER_STYLES: Record<BannerTheme, string> = {
  gold: "bg-[radial-gradient(circle_at_top_right,rgba(251,191,36,0.34),transparent_48%),linear-gradient(135deg,#071525_0%,#132338_55%,#3b2806_100%)] text-white ring-2 ring-amber-400/60 shadow-xl shadow-amber-950/30",
  urgent:
    "bg-[radial-gradient(circle_at_top_right,rgba(251,146,60,0.36),transparent_46%),linear-gradient(135deg,#450a0a_0%,#881337_52%,#9a3412_100%)] text-white ring-2 ring-rose-400/70 shadow-xl shadow-rose-950/35",
  emerald:
    "bg-[radial-gradient(circle_at_top_right,rgba(52,211,153,0.30),transparent_46%),linear-gradient(135deg,#022c22_0%,#064e3b_52%,#0f766e_100%)] text-white ring-2 ring-emerald-400/55 shadow-xl shadow-emerald-950/30",
  ocean:
    "bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.30),transparent_46%),linear-gradient(135deg,#031628_0%,#0c2a46_55%,#075985_100%)] text-white ring-2 ring-cyan-400/55 shadow-xl shadow-cyan-950/30",
};

export function SubscriptionReminderComposer({
  shops,
  plans,
  lockedShopId,
  lockedShopName,
  onSent,
}: {
  shops: ComposerShopOption[];
  plans: ComposerPlanOption[];
  lockedShopId?: string;
  lockedShopName?: string;
  onSent?: () => void | Promise<void>;
}) {
  const [reminderType, setReminderType] = useState<ReminderType>("last_reminder");
  const [targetScope, setTargetScope] = useState<
    "all" | "expired_only" | "trial_only" | "no_items_only" | "selected_shops"
  >(lockedShopId ? "selected_shops" : "selected_shops");
  const [selectedShopIds, setSelectedShopIds] = useState<string[]>(
    lockedShopId ? [lockedShopId] : []
  );
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [planName, setPlanName] = useState<string>("");
  const [planDurationDays, setPlanDurationDays] = useState<string>("30");
  const [featuresText, setFeaturesText] = useState<string>("");
  const [title, setTitle] = useState(PRESETS[1].title);
  const [message, setMessage] = useState(PRESETS[1].message);
  const [badgeText, setBadgeText] = useState(PRESETS[1].badge);
  const [theme, setTheme] = useState<BannerTheme>(PRESETS[1].theme);
  const [ctaLabel, setCtaLabel] = useState(PRESETS[1].cta);
  const [origPrice, setOrigPrice] = useState<string>("1999");
  const [discountPct, setDiscountPct] = useState<string>("25");
  const [offerPrice, setOfferPrice] = useState<string>("1499");
  const [daysLeftOverride, setDaysLeftOverride] = useState<string>("");
  const [validDays, setValidDays] = useState<string>("3");
  const [isDismissible, setIsDismissible] = useState(false);
  const [notifyNow, setNotifyNow] = useState(true);
  const [alsoInbox, setAlsoInbox] = useState(true);
  const [alsoEmail, setAlsoEmail] = useState(false);
  const [busy, setBusy] = useState(false);

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setReminderType(p.id);
    setBadgeText(p.badge);
    setTitle(p.title);
    setMessage(p.message);
    setTheme(p.theme);
    setCtaLabel(p.cta);
    if (p.id === "last_reminder" || p.id === "expired_reactivate") {
      setIsDismissible(false);
    } else {
      setIsDismissible(true);
    }
  };

  const applyPlan = (planId: string) => {
    setSelectedPlanId(planId);
    const plan = plans.find((x) => x.id === planId);
    if (!plan) return;
    setPlanName(plan.name);
    setPlanDurationDays(String(plan.duration_days || 30));
    const baseOrig = Number(plan.original_price_inr || plan.price_inr || 0);
    setOrigPrice(String(baseOrig));
    const pct = Number(plan.discount_percent || 0);
    setDiscountPct(String(pct));
    setOfferPrice(
      String(pct > 0 ? Math.round(baseOrig * (1 - pct / 100)) : Number(plan.price_inr || 0))
    );
    setFeaturesText(Array.isArray(plan.features) ? plan.features.join("\n") : "");
    if (plan.is_premium) {
      setTheme("gold");
      setBadgeText("PREMIUM OFFER");
    }
  };

  const handleOrigOrPctChange = (nextOrig: string, nextPct: string) => {
    setOrigPrice(nextOrig);
    setDiscountPct(nextPct);
    const o = Number(nextOrig);
    const pct = Number(nextPct);
    if (Number.isFinite(o) && o > 0 && Number.isFinite(pct) && pct >= 0 && pct <= 99) {
      setOfferPrice(String(Math.round(o * (1 - pct / 100))));
    }
  };

  const savingsInr = useMemo(() => {
    const o = Number(origPrice || 0);
    const off = Number(offerPrice || 0);
    return o > off ? Math.round(o - off) : 0;
  }, [origPrice, offerPrice]);

  const featurePreview = useMemo(
    () =>
      featuresText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4),
    [featuresText]
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveScope = lockedShopId ? "selected_shops" : targetScope;
    const effectiveIds = lockedShopId ? [lockedShopId] : selectedShopIds;
    if (effectiveScope === "selected_shops" && effectiveIds.length === 0) {
      toast.error("Please select at least one shop.");
      return;
    }
    setBusy(true);
    try {
      const validUntil = new Date(
        Date.now() + Math.max(1, Number(validDays || 7)) * 86_400_000
      ).toISOString();
      const res = await fetch("/api/admin/partner-offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          reminderType,
          targetScope: effectiveScope,
          targetShopIds: effectiveIds,
          planId: selectedPlanId || null,
          planName: planName.trim() || null,
          planDurationDays: planDurationDays ? Number(planDurationDays) : null,
          planFeatures: featuresText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          title,
          message,
          badgeText,
          originalPrice: origPrice ? Number(origPrice) : null,
          offerPrice: offerPrice ? Number(offerPrice) : null,
          discountPercent: discountPct ? Number(discountPct) : null,
          daysRemainingOverride: daysLeftOverride !== "" ? Number(daysLeftOverride) : null,
          ctaLabel,
          bannerTheme: theme,
          validUntil,
          isDismissible,
          notifyNow,
          alsoSendInboxMessage: alsoInbox,
          alsoSendEmail: alsoEmail,
        }),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        error?: string;
        recipientCount?: number;
        emailSentCount?: number;
        emailWarning?: string;
      };
      if (!res.ok) {
        toast.error(d.error || "Could not send reminder.");
        return;
      }
      if (d.emailWarning) {
        toast.warning(d.emailWarning);
      } else {
        toast.success(
          `Sent to ${d.recipientCount ?? 1} shop(s)!${d.emailSentCount ? ` (${d.emailSentCount} email sent)` : ""}`
        );
      }
      await onSent?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl bg-[#0A1929] p-4 sm:p-5 ring-1 ring-amber-400/35 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-extrabold text-white flex items-center gap-2">
            <Crown className="h-4 w-4 text-amber-400" />
            {lockedShopName
              ? `Send Payment Reminder / Offer to ${lockedShopName}`
              : "Send Subscription Reminder, Last Alert & Premium Discount"}
          </h3>
          <p className="text-xs text-slate-300">
            Pushes a rich Premium background banner + urgent alert + inbox message directly to the shop owner&apos;s Partner Dashboard.
          </p>
        </div>
      </div>

      {/* Quick Motivational Presets */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          One-Click Reminder &amp; Motivation Templates
        </p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const Icon = p.icon;
            const active = reminderType === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold cursor-pointer transition ${
                  active
                    ? "bg-amber-400 text-[#031628]"
                    : "bg-white/5 text-slate-200 hover:bg-white/10 ring-1 ring-white/10"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Target Shop(s) Selector (hidden when locked to one shop page) */}
      {!lockedShopId && (
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">
              Target Audience
            </label>
            <select
              value={targetScope}
              onChange={(e) => setTargetScope(e.target.value as typeof targetScope)}
              className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
            >
              <option value="selected_shops">Choose Specific Shop(s)</option>
              <option value="all">All Registered Shops</option>
              <option value="expired_only">Expired / Grace Period Only</option>
              <option value="trial_only">Trial / Expiring Soon Only</option>
              <option value="no_items_only">No Items Added Yet</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">
              Choose Plan to Promote (Auto-fills Price &amp; Features)
            </label>
            <select
              value={selectedPlanId}
              onChange={(e) => applyPlan(e.target.value)}
              className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
            >
              <option value="">Custom Offer / Keep Manual Details</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — ₹{p.price_inr} ({p.duration_days || 30}d)
                  {p.is_premium ? " ★ PREMIUM" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {lockedShopId && (
        <div>
          <label className="block text-[11px] font-bold text-slate-300 mb-1">
            Choose Plan to Send / Promote
          </label>
          <select
            value={selectedPlanId}
            onChange={(e) => applyPlan(e.target.value)}
            className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
          >
            <option value="">Custom Plan / Keep Manual Details</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — ₹{p.price_inr} ({p.duration_days || 30}d)
                {p.is_premium ? " ★ PREMIUM" : ""}
              </option>
            ))}
          </select>
        </div>
      )}

      {!lockedShopId && targetScope === "selected_shops" && (
        <div className="rounded-xl bg-[#061526] p-3 ring-1 ring-white/10 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
            <span>Select Shop(s) ({selectedShopIds.length} selected)</span>
            <button
              type="button"
              onClick={() =>
                setSelectedShopIds(
                  selectedShopIds.length === shops.length ? [] : shops.map((s) => s.id)
                )
              }
              className="text-cyan-300 hover:underline cursor-pointer"
            >
              {selectedShopIds.length === shops.length ? "Clear All" : "Select All"}
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-44 overflow-y-auto">
            {shops.map((s) => {
              const checked = selectedShopIds.includes(s.id);
              const digits = (s.owner_phone || "").replace(/\D/g, "").slice(-10);
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-2.5 py-2 text-xs"
                >
                  <label className="flex items-center gap-2 cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedShopIds((prev) =>
                          e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                        )
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                    <span className="truncate font-semibold text-white">
                      {s.name}
                      <span className="block text-[10px] font-normal text-slate-400">
                        {s.area || "Coimbatore"} • {(s.sub_status || "trial").toUpperCase()}
                      </span>
                    </span>
                  </label>
                  {digits.length === 10 && (
                    <a
                      href={`https://wa.me/91${digits}?text=${encodeURIComponent(`${badgeText}: ${title}\n\n${message}\n\nOffer: ₹${offerPrice} (${planName || "Subscription"})`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Send on WhatsApp"
                      className="text-emerald-400 shrink-0"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Copy & Pricing Controls */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Headline *"
          className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15 sm:col-span-2"
        />
        <input
          value={badgeText}
          onChange={(e) => setBadgeText(e.target.value)}
          placeholder="Badge (e.g. LAST REMINDER)"
          className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
        />
        <input
          value={planName}
          onChange={(e) => setPlanName(e.target.value)}
          placeholder="Plan Label (e.g. Pro Premium)"
          className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
        />
        <input
          type="number"
          min={0}
          value={origPrice}
          onChange={(e) => handleOrigOrPctChange(e.target.value, discountPct)}
          placeholder="Original Price ₹"
          className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15"
        />
        <input
          type="number"
          min={0}
          max={99}
          value={discountPct}
          onChange={(e) => handleOrigOrPctChange(origPrice, e.target.value)}
          placeholder="Discount %"
          className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15"
        />
        <input
          type="number"
          min={0}
          value={offerPrice}
          onChange={(e) => setOfferPrice(e.target.value)}
          placeholder="Final Offer Price ₹"
          className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs font-bold text-amber-300 ring-1 ring-amber-400/40"
        />
        <input
          type="number"
          min={1}
          value={planDurationDays}
          onChange={(e) => setPlanDurationDays(e.target.value)}
          placeholder="Plan Days (e.g. 30)"
          className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15"
        />
      </div>

      <textarea
        required
        rows={2}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Motivational English / Tamil message..."
        className="w-full rounded-xl bg-[#061526] p-3 text-xs text-white ring-1 ring-white/15"
      />

      <div className="grid gap-3 md:grid-cols-2">
        <textarea
          rows={2}
          value={featuresText}
          onChange={(e) => setFeaturesText(e.target.value)}
          placeholder="Optional plan highlights (one per line, e.g. Featured Top Listing, Lowest 5% Commission, Unlimited Items)"
          className="w-full rounded-xl bg-[#061526] p-3 text-xs text-white ring-1 ring-white/15"
        />
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 mb-1">
              Show Days Left (optional)
            </label>
            <input
              type="number"
              min={0}
              value={daysLeftOverride}
              onChange={(e) => setDaysLeftOverride(e.target.value)}
              placeholder="e.g. 2 (auto if empty)"
              className="w-full min-h-[40px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-400 mb-1">
              Banner Valid Days
            </label>
            <input
              type="number"
              min={1}
              value={validDays}
              onChange={(e) => setValidDays(e.target.value)}
              className="w-full min-h-[40px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15"
            />
          </div>
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value as BannerTheme)}
            className="min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
          >
            <option value="gold">BG: Premium Gold</option>
            <option value="urgent">BG: Last Reminder Red</option>
            <option value="emerald">BG: Growth Emerald</option>
            <option value="ocean">BG: Deep Ocean</option>
          </select>
          <input
            value={ctaLabel}
            onChange={(e) => setCtaLabel(e.target.value)}
            placeholder="Button text"
            className="min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
          />
        </div>
      </div>

      {/* Delivery Channels */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
        <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
          <input type="checkbox" checked={notifyNow} onChange={(e) => setNotifyNow(e.target.checked)} className="h-4 w-4 accent-amber-400" />
          Popup Alert Bell
        </label>
        <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
          <input type="checkbox" checked={alsoInbox} onChange={(e) => setAlsoInbox(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
          Save in Shop Inbox
        </label>
        <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
          <input type="checkbox" checked={alsoEmail} onChange={(e) => setAlsoEmail(e.target.checked)} className="h-4 w-4 accent-emerald-400" />
          <Mail className="h-3.5 w-3.5 text-emerald-300" /> Also Send Email (Resend)
        </label>
        <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
          <input type="checkbox" checked={isDismissible} onChange={(e) => setIsDismissible(e.target.checked)} className="h-4 w-4 accent-slate-400" />
          Allow Owner to Dismiss
        </label>
      </div>

      {/* LIVE PREMIUM BACKGROUND PREVIEW */}
      <div className="space-y-1.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Live Preview — Exact Shop Owner Banner
        </p>
        <div className={`rounded-3xl p-5 ${PREMIUM_BANNER_STYLES[theme]}`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider ring-1 ring-white/25">
                  <Sparkles className="h-3 w-3 text-amber-300" /> {badgeText || "SPECIAL OFFER"}
                </span>
                {planName && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#031628]">
                    <Crown className="h-3 w-3" /> {planName}
                  </span>
                )}
                {daysLeftOverride !== "" && (
                  <span className="rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-200">
                    ⏳ {daysLeftOverride === "0" ? "FINAL DAY" : `${daysLeftOverride} Day(s) Left`}
                  </span>
                )}
              </div>
              <p className="font-display text-lg sm:text-xl font-extrabold leading-tight">
                {title || "Your Reminder Headline"}
              </p>
              <p className="text-xs sm:text-sm text-white/90 max-w-2xl leading-relaxed">
                {message || "Motivational message preview appears here."}
              </p>
              {featurePreview.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {featurePreview.map((f, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/95"
                    >
                      <CheckCircle2 className="h-3 w-3 text-emerald-300" /> {f}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="shrink-0 space-y-2 text-left sm:text-right">
              {offerPrice !== "" && (
                <div>
                  <div className="flex sm:justify-end items-baseline gap-2">
                    {origPrice && Number(origPrice) > Number(offerPrice) && (
                      <span className="text-sm line-through text-white/60">₹{origPrice}</span>
                    )}
                    <span className="font-mono text-3xl font-extrabold text-amber-300">
                      ₹{offerPrice}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-emerald-300">
                    {planDurationDays ? `${planDurationDays} days` : ""}
                    {discountPct && Number(discountPct) > 0 ? ` • ${discountPct}% OFF` : ""}
                    {savingsInr > 0 ? ` (Save ₹${savingsInr})` : ""}
                  </p>
                </div>
              )}
              <span className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-white px-5 text-xs font-extrabold text-[#031628] shadow">
                {ctaLabel || "Pay & Continue"} →
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-amber-400 px-6 text-xs sm:text-sm font-extrabold text-[#031628] hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
        >
          <Send className="h-4 w-4" />
          {busy ? "Sending Alert..." : "Send Banner & Notification Alert Now"}
        </button>
      </div>
    </form>
  );
}
