"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Award,
  Bell,
  CalendarClock,
  Copy,
  Gift,
  Heart,
  Languages,
  ListChecks,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { OtpAuthWidget } from "@/components/auth/OtpAuthWidget";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";

interface TierObj {
  slug: string;
  nameEn: string;
  nameTa: string;
  minSpend12m: number;
  minOrders12m: number;
  earnMultiplier: number;
  benefits: string[];
}

interface RulesObj {
  enabled: boolean;
  pointsPer100Inr: number;
  pointValueInr: number;
  minOrderForEarn: number;
  minPointsToRedeem: number;
  maxRedemptionPctOfOrder: number;
  maxRedemptionPointsPerOrder: number;
  pointExpiryDays: number;
  firstOrderBonusPoints: number;
  referralReferrerPoints: number;
  referralReferredPoints: number;
  referralMinOrderInr: number;
  maxReferralsPerAccount: number;
  allowCouponStacking: boolean;
  birthdayBonusPoints: number;
}

interface SummaryResp {
  authenticated: boolean;
  rules: RulesObj;
  tiers: TierObj[];
  campaigns: Array<{
    id: string;
    title: string;
    titleTa: string | null;
    description: string | null;
    bonusPoints: number;
    multiplier: number;
    minOrderValue: number;
    endsAt: string;
  }>;
  account?: {
    phone10: string;
    pointsBalance: number;
    pendingPoints: number;
    lifetimePointsEarned: number;
    redeemedPoints: number;
    expiredPoints: number;
    tierSlug: string;
    tierSpend12m: number;
    tierOrders12m: number;
    tierReviewAt: string;
    birthdayMmdd: string | null;
    isSuspended: boolean;
    suspendedReason: string | null;
    referralCode: string;
  };
  tierProgress?: {
    current: TierObj;
    next: TierObj | null;
    progressPct: number;
  };
  transactions?: Array<{
    id: string;
    order_id: string | null;
    tx_type: string;
    points: number;
    rupee_value: number;
    status: string;
    note: string;
    expires_at: string | null;
    created_at: string;
  }>;
  referrals?: Array<{
    id: string;
    code: string;
    status: string;
    referrer_reward_points: number;
    referred_reward_points: number;
    fraud_status: string;
    created_at: string;
  }>;
  favourites?: Array<{
    id: string;
    target_type: string;
    target_id: string;
    notify_restock: boolean;
    notify_price_drop: boolean;
  }>;
  shoppingLists?: Array<{
    id: string;
    name: string;
    items: Array<{ name: string; weightGrams?: number }>;
    updated_at: string;
  }>;
  scheduledOrders?: Array<{
    id: string;
    product_name: string;
    cut_style: string;
    weight_grams: number;
    fulfillment_type: string;
    frequency: string;
    preferred_day: string;
    status: string;
    skip_next: boolean;
    next_run_date: string | null;
  }>;
  notificationPrefs?: {
    inAppEnabled: boolean;
    emailEnabled: boolean;
    smsEnabled: boolean;
    whatsappEnabled: boolean;
    orderUpdates: boolean;
    rewardAlerts: boolean;
    restockAlerts: boolean;
    priceDropAlerts: boolean;
    offerAlerts: boolean;
    weeklyCap: number;
  };
}

type WalletTab = "wallet" | "referral" | "saved" | "scheduled" | "alerts";

const TIER_STYLES: Record<string, string> = {
  starter: "from-[#102B2E] via-[#173D3F] to-[#205651] text-[#F8F7F2]",
  silver: "from-[#334155] via-[#475569] to-[#1E293B] text-white",
  gold: "from-[#7C5A1E] via-[#5C4115] to-[#102B2E] text-[#F8F7F2]",
  platinum: "from-[#0F2027] via-[#203A43] to-[#2C5364] text-[#F8F7F2]",
};

export function RewardsWalletClient() {
  const [lang, setLang] = useState<"en" | "ta">("en");
  const [tab, setTab] = useState<WalletTab>("wallet");
  const [data, setData] = useState<SummaryResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [refInput, setRefInput] = useState("");
  const [birthdayInput, setBirthdayInput] = useState("");
  const [newListName, setNewListName] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/loyalty?scope=summary", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as SummaryResp;
        setData(json);
        if (json.account?.birthdayMmdd) setBirthdayInput(json.account.birthdayMmdd);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const callAction = async (payload: Record<string, unknown>, okMsg: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/loyalty", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || "Action failed.");
        return;
      }
      toast.success(okMsg);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const rules = data?.rules;
  const acct = data?.account;
  const tier = data?.tierProgress;
  const shareUrl = acct?.referralCode
    ? `${LIVE_SITE_URL}/?ref=${encodeURIComponent(acct.referralCode)}`
    : LIVE_SITE_URL;

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#102B2E] pb-20">
      <header className="sticky top-0 z-30 border-b border-[#DCE3DD] bg-[#F8F7F2]/95 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#DCE3DD] bg-white px-3.5 text-xs font-bold text-[#102B2E] hover:bg-[#E7EFE9]"
            >
              <ArrowLeft className="h-4 w-4" />
              {lang === "ta" ? "முகப்பு" : "Back"}
            </Link>
            <h1 className="font-serif text-lg sm:text-xl font-semibold truncate">
              {lang === "ta" ? "FissoFish ரிவார்ட்ஸ்" : "FissoFish Rewards"}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setLang((v) => (v === "en" ? "ta" : "en"))}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#DCE3DD] bg-white px-3 text-xs font-bold cursor-pointer"
          >
            <Languages className="h-4 w-4 text-[#205651]" />
            {lang === "en" ? "தமிழ்" : "EN"}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
        {loading ? (
          <div className="h-48 rounded-3xl bg-[#E7EFE9] animate-pulse" />
        ) : !data?.authenticated || !acct ? (
          <div className="space-y-6">
            {/* Public overview + OTP Sign-In */}
            <div className="rounded-3xl bg-gradient-to-br from-[#102B2E] via-[#173D3F] to-[#205651] p-6 sm:p-8 text-[#F8F7F2] space-y-3">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E7EFE9]">
                <Gift className="h-4 w-4" />
                {lang === "ta" ? "விசுவாச வெகுமதிகள்" : "Loyalty Programme"}
              </p>
              <h2 className="font-serif text-3xl font-medium">
                {lang === "ta"
                  ? "வாங்கும் ஒவ்வொரு முறையும் புள்ளிகள் பெறுங்கள்"
                  : "Earn real rewards on every delivered order."}
              </h2>
              <p className="text-sm text-[#E7EFE9] max-w-xl">
                {rules
                  ? lang === "ta"
                    ? `செலவழிக்கும் ஒவ்வொரு ₹100-க்கும் ${rules.pointsPer100Inr} புள்ளிகள் (ஒவ்வொன்றும் ₹${rules.pointValueInr} மதிப்பு). டெலிவரிக்குப் பின் தானாகச் சேரும் — ரத்து/திருப்பிய ஆர்டர்களுக்கு இல்லை.`
                    : `Earn ${rules.pointsPer100Inr} points per ₹100 spent (worth ₹${rules.pointValueInr} each). Credited automatically after delivery — never on cancelled or refunded orders.`
                  : lang === "ta"
                  ? "உங்கள் புள்ளிகள், நிலை, பரிந்துரைகள் மற்றும் சேமித்த பட்டியல்களைப் பார்க்க உள்நுழையவும்."
                  : "Sign in with your verified mobile number to view your points, tier, referrals, and saved items."}
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-3xl border border-[#DCE3DD] bg-white p-6 space-y-4">
                <h3 className="font-serif text-xl font-medium">
                  {lang === "ta" ? "உங்கள் வாலட்டைத் திறக்கவும்" : "Sign in to view your wallet"}
                </h3>
                <OtpAuthWidget
                  purpose="customer_login"
                  lang={lang}
                  showNameField
                  submitLabel={lang === "ta" ? "சரிபார்த்து உள்நுழை" : "Verify & Open Wallet"}
                  onSuccess={() => void load()}
                />
              </div>

              <div className="rounded-3xl border border-[#DCE3DD] bg-white p-6 space-y-3">
                <h3 className="font-serif text-xl font-medium">
                  {lang === "ta" ? "உறுப்பினர் நிலைகள்" : "Membership Tiers"}
                </h3>
                <div className="space-y-2.5">
                  {(data?.tiers || []).map((t) => (
                    <div
                      key={t.slug}
                      className="rounded-2xl bg-[#F8F7F2] border border-[#DCE3DD] p-3.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm">
                          {lang === "ta" ? t.nameTa : t.nameEn}
                        </span>
                        <span className="rounded-full bg-[#E7EFE9] px-2.5 py-0.5 text-xs font-bold text-[#205651]">
                          {t.earnMultiplier}x pts
                        </span>
                      </div>
                      <p className="text-xs text-[#2E4649]">
                        {t.minSpend12m === 0
                          ? lang === "ta"
                            ? "ஒவ்வொரு வாடிக்கையாளருக்கும் தொடக்க நிலை"
                            : "Default level for every shopper"
                          : lang === "ta"
                          ? `12 மாதங்களில் ₹${t.minSpend12m.toLocaleString("en-IN")} & ${t.minOrders12m} டெலிவரி ஆர்டர்கள்`
                          : `₹${t.minSpend12m.toLocaleString("en-IN")} spend & ${t.minOrders12m} delivered orders / 12m`}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Membership Card */}
            <section
              className={`rounded-3xl bg-gradient-to-br p-6 sm:p-7 shadow-lg space-y-5 ${
                TIER_STYLES[acct.tierSlug] || TIER_STYLES.starter
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest opacity-80 flex items-center gap-1.5">
                    <Award className="h-4 w-4" />
                    FissoFish Rewards · {lang === "ta" ? tier?.current.nameTa : tier?.current.nameEn}
                  </p>
                  <p className="mt-2 font-mono text-4xl sm:text-5xl font-extrabold">
                    {acct.pointsBalance.toLocaleString("en-IN")}{" "}
                    <span className="text-lg font-sans font-medium opacity-85">pts</span>
                  </p>
                  <p className="text-xs opacity-85 mt-1">
                    Worth ₹{(acct.pointsBalance * (rules?.pointValueInr || 1)).toLocaleString("en-IN")} ·{" "}
                    {tier?.current.earnMultiplier || 1}x earn multiplier
                  </p>
                </div>
                {acct.isSuspended && (
                  <span className="rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white">
                    Suspended: {acct.suspendedReason || "Under review"}
                  </span>
                )}
              </div>

              {tier?.next && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold opacity-90">
                    <span>
                      Progress to {lang === "ta" ? tier.next.nameTa : tier.next.nameEn}
                    </span>
                    <span>{tier.progressPct}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/20">
                    <div
                      className="h-full rounded-full bg-[#F2EAE0] transition-all"
                      style={{ width: `${Math.min(100, Math.max(4, tier.progressPct))}%` }}
                    />
                  </div>
                  <p className="text-xs opacity-90">
                    ₹{Math.round(acct.tierSpend12m).toLocaleString("en-IN")} / ₹
                    {tier.next.minSpend12m.toLocaleString("en-IN")} &amp; {acct.tierOrders12m} /{" "}
                    {tier.next.minOrders12m} delivered orders · Review:{" "}
                    {new Date(acct.tierReviewAt).toLocaleDateString("en-IN")}
                  </p>
                </div>
              )}
            </section>

            {/* Points Breakdown KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: lang === "ta" ? "கிடைக்கும் புள்ளிகள்" : "Available", value: acct.pointsBalance },
                { label: lang === "ta" ? "நிலுவையில்" : "Pending", value: acct.pendingPoints },
                { label: lang === "ta" ? "பயன்படுத்தியவை" : "Redeemed", value: acct.redeemedPoints },
                { label: lang === "ta" ? "காலாவதியானவை" : "Expired", value: acct.expiredPoints },
              ].map((k) => (
                <div
                  key={k.label}
                  className="rounded-2xl border border-[#DCE3DD] bg-white p-4"
                >
                  <p className="text-xs font-semibold text-[#2E4649]">{k.label}</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#102B2E]">
                    {k.value.toLocaleString("en-IN")}
                  </p>
                </div>
              ))}
            </div>

            {/* Clean Tab Bar */}
            <nav aria-label="Rewards sections" className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {(
                [
                  { id: "wallet", en: "History & Tiers", ta: "வரலாறு & நிலை", icon: Gift },
                  { id: "referral", en: "Refer & Earn", ta: "பரிந்துரை", icon: Users },
                  { id: "saved", en: "Saved & Lists", ta: "விருப்பம் & பட்டியல்", icon: Heart },
                  { id: "scheduled", en: "Scheduled", ta: "திட்டமிட்ட ஆர்டர்", icon: CalendarClock },
                  { id: "alerts", en: "Alerts & Birthday", ta: "அறிவிப்புகள்", icon: Bell },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`shrink-0 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs sm:text-sm font-bold border cursor-pointer ${
                      active
                        ? "bg-[#205651] border-[#205651] text-[#F8F7F2]"
                        : "bg-white border-[#DCE3DD] text-[#102B2E] hover:bg-[#E7EFE9]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {lang === "ta" ? item.ta : item.en}
                  </button>
                );
              })}
            </nav>

            {/* TAB 1: Wallet History & Tiers */}
            {tab === "wallet" && (
              <div className="grid gap-5 md:grid-cols-[1.5fr_1fr]">
                <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 space-y-3">
                  <h2 className="font-serif text-lg font-medium">
                    {lang === "ta" ? "புள்ளிகள் பரிவர்த்தனை வரலாறு" : "Points transaction history"}
                  </h2>
                  {(data.transactions || []).length === 0 ? (
                    <p className="text-sm text-[#102B2E]/65 py-6 text-center">
                      No point transactions yet. Points credit automatically after your order is delivered.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E7EFE9]">
                      {(data.transactions || []).map((tx) => (
                        <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#102B2E] truncate">
                              {tx.note || tx.tx_type}
                            </p>
                            <p className="text-xs text-[#2E4649]">
                              {new Date(tx.created_at).toLocaleString("en-IN")} · {tx.tx_type.replace("_", " ")}
                            </p>
                          </div>
                          <span
                            className={`font-mono text-sm font-extrabold shrink-0 ${
                              tx.points >= 0 ? "text-[#205651]" : "text-rose-700"
                            }`}
                          >
                            {tx.points >= 0 ? "+" : ""}
                            {tx.points}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 space-y-3">
                  <h2 className="font-serif text-lg font-medium flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-[#205651]" />
                    {lang === "ta" ? "உறுப்பினர் சலுகைகள்" : "Active tier benefits"}
                  </h2>
                  <ul className="space-y-1.5 text-sm text-[#102B2E]/80">
                    {(tier?.current.benefits || []).map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#205651] shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                  {rules && (
                    <div className="rounded-xl bg-[#F2EAE0] border border-[#DFD3C3] p-3 text-xs text-[#4E3D28] space-y-1">
                      <p className="font-bold">Redemption rules</p>
                      <p>Min {rules.minPointsToRedeem} pts · Max {rules.maxRedemptionPctOfOrder}% of order ({rules.maxRedemptionPointsPerOrder} pts cap).</p>
                      <p>Points expire after {rules.pointExpiryDays} days. Cancelled/refunded orders reverse earned points.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: Referral Programme */}
            {tab === "referral" && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 space-y-4">
                  <h2 className="font-serif text-xl font-medium">
                    {lang === "ta" ? "நண்பர்களை அழைத்து வெகுமதி பெறுங்கள்" : "Invite friends & earn together"}
                  </h2>
                  <p className="text-sm text-[#102B2E]/75">
                    Share your code. After your friend&apos;s first eligible delivered order (min ₹
                    {rules?.referralMinOrderInr || 300}), you earn{" "}
                    <strong>{rules?.referralReferrerPoints || 50} pts</strong> and they earn{" "}
                    <strong>{rules?.referralReferredPoints || 50} pts</strong>.
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-2xl bg-[#E7EFE9] border border-[#DCE3DD] px-5 py-3 font-mono text-lg font-extrabold tracking-wider text-[#102B2E]">
                      {acct.referralCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(shareUrl);
                        toast.success("Referral link copied!");
                      }}
                      className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#205651] px-4 text-xs font-bold text-[#F8F7F2] cursor-pointer"
                    >
                      <Copy className="h-4 w-4" /> Copy link
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `Order fresh fish on FissoFish! Use my referral code ${acct.referralCode} and we both earn rewards after your first delivered order: ${shareUrl}`
                      )}`}
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#102B2E] px-4 text-xs font-bold text-[#F8F7F2]"
                    >
                      <Share2 className="h-4 w-4" /> Share on WhatsApp
                    </a>
                  </div>

                  <div className="border-t border-[#DCE3DD] pt-4 flex flex-wrap gap-2">
                    <input
                      value={refInput}
                      onChange={(e) => setRefInput(e.target.value.toUpperCase())}
                      placeholder="Have a friend's referral code?"
                      className="flex-1 min-w-[200px] min-h-[44px] rounded-xl border border-[#DCE3DD] bg-[#F8F7F2] px-3.5 text-sm font-mono"
                    />
                    <button
                      type="button"
                      disabled={busy || !refInput.trim()}
                      onClick={() =>
                        void callAction(
                          { action: "claim_referral", code: refInput },
                          "Referral code saved! Points credit after your first delivered order."
                        )
                      }
                      className="min-h-[44px] rounded-xl bg-[#205651] px-5 text-xs font-bold text-[#F8F7F2] disabled:opacity-50 cursor-pointer"
                    >
                      Apply code
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 space-y-3">
                  <h3 className="font-serif text-lg font-medium">Your referrals ({(data.referrals || []).length})</h3>
                  {(data.referrals || []).length === 0 ? (
                    <p className="text-sm text-[#102B2E]/65">No referrals yet. Self-referrals and duplicate accounts are automatically blocked.</p>
                  ) : (
                    <div className="divide-y divide-[#E7EFE9]">
                      {(data.referrals || []).map((r) => (
                        <div key={r.id} className="py-2.5 flex items-center justify-between text-sm">
                          <span>
                            Code <strong className="font-mono">{r.code}</strong> ·{" "}
                            {new Date(r.created_at).toLocaleDateString("en-IN")}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              r.status === "rewarded"
                                ? "bg-[#E7EFE9] text-[#205651]"
                                : r.fraud_status !== "clean"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-[#F2EAE0] text-[#4E3D28]"
                            }`}
                          >
                            {r.fraud_status !== "clean"
                              ? "Under review"
                              : r.status === "rewarded"
                              ? `Rewarded +${r.referrer_reward_points}`
                              : "Pending delivery"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Saved Favourites & Shopping Lists */}
            {tab === "saved" && (
              <div className="grid gap-5 md:grid-cols-2">
                <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 space-y-3">
                  <h2 className="font-serif text-lg font-medium flex items-center gap-1.5">
                    <Heart className="h-4 w-4 text-[#205651]" /> Favourites ({(data.favourites || []).length})
                  </h2>
                  {(data.favourites || []).length === 0 ? (
                    <p className="text-sm text-[#102B2E]/65">No saved products or shops yet.</p>
                  ) : (
                    <div className="divide-y divide-[#E7EFE9]">
                      {(data.favourites || []).map((f) => (
                        <div key={f.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold capitalize">
                            {f.target_type}: {f.target_id.slice(0, 14)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void callAction(
                                {
                                  action: "toggle_favourite",
                                  targetType: f.target_type,
                                  targetId: f.target_id,
                                  remove: true,
                                },
                                "Removed from favourites."
                              )
                            }
                            className="text-rose-700 font-bold cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 space-y-3">
                  <h2 className="font-serif text-lg font-medium flex items-center gap-1.5">
                    <ListChecks className="h-4 w-4 text-[#205651]" /> Shopping lists
                  </h2>
                  <div className="flex gap-2">
                    <input
                      value={newListName}
                      onChange={(e) => setNewListName(e.target.value)}
                      placeholder="e.g. Sunday Kulambu List"
                      className="flex-1 min-h-[42px] rounded-xl border border-[#DCE3DD] bg-[#F8F7F2] px-3 text-sm"
                    />
                    <button
                      type="button"
                      disabled={busy || !newListName.trim()}
                      onClick={() => {
                        void callAction(
                          { action: "save_shopping_list", name: newListName, items: [] },
                          "Shopping list created."
                        );
                        setNewListName("");
                      }}
                      className="min-h-[42px] rounded-xl bg-[#205651] px-4 text-xs font-bold text-[#F8F7F2] disabled:opacity-50 cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                  {(data.shoppingLists || []).map((l) => (
                    <div
                      key={l.id}
                      className="rounded-xl border border-[#DCE3DD] bg-[#F8F7F2] px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="font-semibold">{l.name}</span>
                      <button
                        type="button"
                        aria-label={`Delete ${l.name}`}
                        onClick={() =>
                          void callAction({ action: "delete_shopping_list", id: l.id }, "List deleted.")
                        }
                        className="text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: Scheduled Orders (NO Auto-Charge!) */}
            {tab === "scheduled" && (
              <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 space-y-4">
                <div>
                  <h2 className="font-serif text-xl font-medium">Scheduled repeat orders</h2>
                  <p className="text-xs text-[#102B2E]/70 mt-0.5">
                    No automatic card charges. Stock, current prices, and delivery availability are confirmed before every scheduled order is placed.
                  </p>
                </div>
                {(data.scheduledOrders || []).length === 0 ? (
                  <p className="text-sm text-[#102B2E]/65 py-6 text-center">
                    No active recurring reminders yet. Pause, skip, or cancel anytime.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {(data.scheduledOrders || []).map((s) => (
                      <div
                        key={s.id}
                        className="rounded-2xl border border-[#DCE3DD] bg-[#F8F7F2] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-bold text-sm">{s.product_name} ({s.weight_grams}g · {s.cut_style})</p>
                          <p className="text-xs text-[#102B2E]/70">
                            {s.frequency.replace("_", " ")} on {s.preferred_day} · {s.fulfillment_type} · Status: <strong>{s.status}</strong>
                            {s.skip_next ? " (Next run skipped)" : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void callAction(
                                {
                                  action: "update_scheduled_order",
                                  id: s.id,
                                  op: s.status === "paused" ? "resume" : "pause",
                                },
                                s.status === "paused" ? "Resumed." : "Paused."
                              )
                            }
                            className="min-h-[38px] rounded-xl border border-[#DCE3DD] bg-white px-3 text-xs font-bold cursor-pointer"
                          >
                            {s.status === "paused" ? "Resume" : "Pause"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void callAction(
                                { action: "update_scheduled_order", id: s.id, op: "skip_next" },
                                "Next occurrence skipped."
                              )
                            }
                            className="min-h-[38px] rounded-xl border border-[#DCE3DD] bg-white px-3 text-xs font-bold cursor-pointer"
                          >
                            Skip next
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void callAction(
                                { action: "update_scheduled_order", id: s.id, op: "cancel" },
                                "Cancelled."
                              )
                            }
                            className="min-h-[38px] rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-800 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: Notification Preferences & Voluntary Birthday */}
            {tab === "alerts" && data.notificationPrefs && (
              <div className="grid gap-5 md:grid-cols-2">
                <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 space-y-3">
                  <h2 className="font-serif text-lg font-medium">Notification preferences</h2>
                  <p className="text-xs text-[#102B2E]/65">
                    Opt in or out anytime. We respect your weekly frequency limit.
                  </p>
                  {(
                    [
                      ["inAppEnabled", "In-app alerts"],
                      ["emailEnabled", "Email updates"],
                      ["smsEnabled", "SMS alerts"],
                      ["whatsappEnabled", "WhatsApp updates"],
                      ["rewardAlerts", "Reward credits & expiry"],
                      ["restockAlerts", "Favourite item restocks"],
                      ["priceDropAlerts", "Price-drop alerts"],
                      ["offerAlerts", "Promotional offers"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center justify-between text-sm cursor-pointer">
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={data.notificationPrefs![key]}
                        onChange={(e) => {
                          const next = { ...data.notificationPrefs!, [key]: e.target.checked };
                          setData({ ...data, notificationPrefs: next });
                          void callAction(
                            { action: "save_notification_prefs", ...next },
                            "Preference saved."
                          );
                        }}
                        className="h-5 w-5 accent-[#205651]"
                      />
                    </label>
                  ))}
                </div>

                <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 space-y-3">
                  <h2 className="font-serif text-lg font-medium">Voluntary birthday reward</h2>
                  <p className="text-xs text-[#102B2E]/70">
                    Optional: share only Month &amp; Day (MM-DD) if you&apos;d like to receive a birthday offer (
                    {rules?.birthdayBonusPoints || 50} bonus pts campaign when enabled).
                  </p>
                  <div className="flex gap-2">
                    <input
                      value={birthdayInput}
                      onChange={(e) => setBirthdayInput(e.target.value)}
                      placeholder="MM-DD (e.g. 05-14)"
                      className="flex-1 min-h-[44px] rounded-xl border border-[#DCE3DD] bg-[#F8F7F2] px-3.5 font-mono text-sm"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void callAction(
                          { action: "save_birthday", birthdayMmdd: birthdayInput },
                          "Birthday preference updated."
                        )
                      }
                      className="min-h-[44px] rounded-xl bg-[#205651] px-4 text-xs font-bold text-[#F8F7F2] cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
