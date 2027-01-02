"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  BarChart3,
  Megaphone,
  Monitor,
  Plus,
  RefreshCw,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { ShopAdWithMetricsRow } from "@/lib/categories-db";
import {
  AD_TEMPLATES,
  CAMPAIGN_TYPE_LABELS,
  FUNDING_SOURCE_META,
  type AdFundingSource,
  type CampaignType,
} from "@/lib/ads-templates";
import { isApiMediaUrl } from "@/lib/marketplace-types";

interface AdminAnalyticsResponse {
  measurementType: "measured";
  days: number;
  totals: {
    campaignsCount: number;
    activeCount: number;
    pendingCount: number;
    impressions: number;
    clicks: number;
    ctrPct: number;
    productViews: number;
    cartAdds: number;
    ordersAttributed: number;
    revenueAttributedInr: number;
  };
  byFunding: {
    partner_funded: { count: number; impressions: number; clicks: number; orders: number; revenueInr: number; budgetInr: number };
    platform_funded: { count: number; impressions: number; clicks: number; orders: number; revenueInr: number; budgetInr: number };
  };
  byCategory: Array<{ category: string; impressions: number; clicks: number; orders: number; revenueInr: number; ctrPct: number }>;
  byShop: Array<{ shopId: string; shopName: string; impressions: number; clicks: number; orders: number; revenueInr: number; ctrPct: number }>;
  campaigns: ShopAdWithMetricsRow[];
}

export default function AdminAdsPage() {
  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null);
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [filterTab, setFilterTab] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [priorityDrafts, setPriorityDrafts] = useState<Record<string, string>>({});

  // Create Platform/Partner campaign form
  const [showCreate, setShowCreate] = useState(false);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [fundingSource, setFundingSource] = useState<AdFundingSource>("platform_funded");
  const [shopId, setShopId] = useState("platform");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [placement, setPlacement] = useState<ShopAdWithMetricsRow["placement"]>("homepage_banner");
  const [targetCategory, setTargetCategory] = useState("fish");
  const [targetArea, setTargetArea] = useState("");
  const [campaignType, setCampaignType] = useState<CampaignType>("todays_deals");
  const [ctaLabel, setCtaLabel] = useState("Shop Now");
  const [couponCode, setCouponCode] = useState("");
  const [discountText, setDiscountText] = useState("");
  const [bannerImage, setBannerImage] = useState("/images/hero-seer-editorial.webp");
  const [priority, setPriority] = useState(50);
  const [budgetInr, setBudgetInr] = useState(0);
  const [startsAt, setStartsAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [endsAt, setEndsAt] = useState(() => new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10));
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/ads/analytics?scope=admin&days=${days}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as AdminAnalyticsResponse;
        setAnalytics(data);
        const pMap: Record<string, string> = {};
        const prMap: Record<string, string> = {};
        for (const a of data.campaigns || []) {
          pMap[a.id] = String(a.price_inr || 0);
          prMap[a.id] = String(a.priority ?? 10);
        }
        setPriceDrafts(pMap);
        setPriorityDrafts(prMap);
      }
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load();
  }, [load]);

  const ads = analytics?.campaigns || [];
  const filteredAds = useMemo(() => {
    return ads.filter((a) => {
      if (filterTab === "pending") return a.status === "pending";
      if (filterTab === "active") return a.status === "active" && a.is_active !== false;
      if (filterTab === "platform_funded") return a.funding_source === "platform_funded";
      if (filterTab === "partner_funded") return a.funding_source !== "platform_funded";
      if (filterTab === "paused") return a.status === "paused" || a.is_active === false;
      if (filterTab === "rejected") return a.status === "rejected";
      return true;
    });
  }, [ads, filterTab]);

  const applyTemplate = (key: string) => {
    const t = AD_TEMPLATES.find((x) => x.key === key);
    if (!t) return;
    setTitle(t.headline);
    setSubtitle(t.description);
    setCtaLabel(t.ctaLabel);
    setPlacement(t.defaultPlacement);
    setCampaignType(t.campaignType);
    setTargetCategory(t.categorySlug);
    setBannerImage(t.defaultImage);
  };

  const handleUploadBanner = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "shop-assets");
      fd.append("shopId", "public");
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast.error(data.error || "Upload failed.");
        return;
      }
      setBannerImage(data.url);
      toast.success("Banner uploaded!");
    } finally {
      setUploading(false);
    }
  };

  const createCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fundingSource,
          shopId: fundingSource === "platform_funded" ? "platform" : shopId,
          title,
          subtitle,
          placement,
          targetCategory: targetCategory === "all" ? undefined : targetCategory,
          targetArea: targetArea || undefined,
          campaignType,
          ctaLabel: ctaLabel || "Shop Now",
          couponCode: couponCode || undefined,
          discountText: discountText || undefined,
          bannerImage,
          priority,
          budgetInr,
          startsAt: new Date(`${startsAt}T00:00:00+05:30`).toISOString(),
          endsAt: new Date(`${endsAt}T23:59:59+05:30`).toISOString(),
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(d.error || "Could not create campaign.");
        return;
      }
      toast.success(`Published ${fundingSource === "platform_funded" ? "Platform-Funded" : "Partner-Funded"} campaign!`);
      setTitle("");
      setSubtitle("");
      setCouponCode("");
      setDiscountText("");
      setShowCreate(false);
      void load();
    } finally {
      setCreating(false);
    }
  };

  const updateAd = async (id: string, status: "active" | "paused" | "rejected") => {
    const priceInr = Number(priceDrafts[id] || 0);
    const pr = Number(priorityDrafts[id] || 10);
    const res = await fetch("/api/ads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, priceInr, priority: pr, isActive: status === "active" }),
    });
    if (!res.ok) {
      toast.error("Could not update campaign.");
      return;
    }
    toast.success(`Campaign marked ${status}!`);
    void load();
  };

  const deleteAd = async (id: string) => {
    const res = await fetch(`/api/ads?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Could not delete campaign.");
      return;
    }
    toast.success("Campaign removed.");
    void load();
  };

  return (
    <AdminShell
      resource="offers"
      title="Central Campaign & Ads Manager"
      subtitle="Platform-funded vs Partner-funded campaigns, approval queue, priority scheduling & measured analytics"
    >
      {() => (
        <div className="space-y-5">
          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {([7, 30, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`min-h-[38px] rounded-xl px-3 text-xs font-extrabold cursor-pointer ${
                    days === d ? "bg-cyan-500 text-[#061526]" : "bg-white/10 text-slate-200"
                  }`}
                >
                  Last {d}d
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowCreate((s) => !s)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-[#061526] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {showCreate ? "Close Builder" : "New Campaign"}
              </button>
              <button
                type="button"
                onClick={() => void load()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>
          </div>

          {/* Measured Platform KPIs + Funding Split */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Impressions", val: analytics?.totals.impressions ?? 0 },
              { label: "Clicks & CTR", val: `${analytics?.totals.clicks ?? 0} (${analytics?.totals.ctrPct ?? 0}%)` },
              { label: "Product Views / Cart", val: `${analytics?.totals.productViews ?? 0} / ${analytics?.totals.cartAdds ?? 0}` },
              { label: "Attributed Orders & Rev", val: `${analytics?.totals.ordersAttributed ?? 0} (₹${analytics?.totals.revenueAttributedInr ?? 0})` },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
                <p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <BarChart3 className="h-3.5 w-3.5 text-cyan-300" /> {k.label}
                </p>
                <p className="mt-1 font-mono text-xl font-extrabold text-white">{k.val}</p>
              </div>
            ))}
          </div>

          {analytics && (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-emerald-500/30 space-y-1 text-xs">
                <p className="font-extrabold text-emerald-300 uppercase flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" /> Platform Funded (FissoFish Pays)
                </p>
                <p className="text-slate-300">
                  {analytics.byFunding.platform_funded.count} campaigns • Budget ₹{analytics.byFunding.platform_funded.budgetInr} • {analytics.byFunding.platform_funded.impressions} views • {analytics.byFunding.platform_funded.clicks} clicks • {analytics.byFunding.platform_funded.orders} orders (₹{analytics.byFunding.platform_funded.revenueInr})
                </p>
              </div>
              <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-amber-500/30 space-y-1 text-xs">
                <p className="font-extrabold text-amber-300 uppercase flex items-center gap-1.5">
                  <Megaphone className="h-3.5 w-3.5" /> Partner Funded (Shop Owner Pays)
                </p>
                <p className="text-slate-300">
                  {analytics.byFunding.partner_funded.count} campaigns • Budget ₹{analytics.byFunding.partner_funded.budgetInr} • {analytics.byFunding.partner_funded.impressions} views • {analytics.byFunding.partner_funded.clicks} clicks • {analytics.byFunding.partner_funded.orders} orders (₹{analytics.byFunding.partner_funded.revenueInr})
                </p>
              </div>
            </div>
          )}

          {/* Central Campaign Builder + Live Preview */}
          {showCreate && (
            <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr] rounded-2xl bg-[#0A1929] p-5 ring-1 ring-cyan-500/30">
              <form onSubmit={createCampaign} className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {AD_TEMPLATES.slice(0, 6).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => applyTemplate(t.key)}
                      className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-white/20 cursor-pointer"
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="text-slate-400 font-bold">Funding Source (Cost Owner)</span>
                    <select
                      value={fundingSource}
                      onChange={(e) => setFundingSource(e.target.value as AdFundingSource)}
                      className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-white font-bold ring-1 ring-white/15"
                    >
                      <option value="platform_funded">Platform Funded — FissoFish Pays</option>
                      <option value="partner_funded">Partner Funded — Shop Pays</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 font-bold">Target Shop ID (or platform)</span>
                    <input
                      value={fundingSource === "platform_funded" ? "platform" : shopId}
                      disabled={fundingSource === "platform_funded"}
                      onChange={(e) => setShopId(e.target.value)}
                      placeholder="shop id"
                      className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-white font-mono ring-1 ring-white/15 disabled:opacity-60"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-slate-400 font-bold">Headline *</span>
                    <input
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-white font-semibold ring-1 ring-white/15"
                      placeholder="Fresh Seafood, Straight to Your Kitchen."
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-slate-400 font-bold">Description</span>
                    <input
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-white ring-1 ring-white/15"
                      placeholder="Clear description (no fake discounts)"
                    />
                  </label>
                  <select
                    aria-label="Placement"
                    value={placement}
                    onChange={(e) => setPlacement(e.target.value as ShopAdWithMetricsRow["placement"])}
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-white font-bold ring-1 ring-white/15"
                  >
                    <option value="homepage_banner">Homepage Hero Carousel</option>
                    <option value="offer_strip">Homepage Offer Strip</option>
                    <option value="category_banner">Category Banner</option>
                    <option value="featured_shop">Featured Shop</option>
                    <option value="shop_banner">Shop Storefront Banner</option>
                    <option value="sponsored_product">Sponsored Product</option>
                  </select>
                  <select
                    aria-label="Campaign Type"
                    value={campaignType}
                    onChange={(e) => setCampaignType(e.target.value as CampaignType)}
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-white font-bold ring-1 ring-white/15"
                  >
                    {Object.entries(CAMPAIGN_TYPE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>{lbl}</option>
                    ))}
                  </select>
                  <input
                    value={targetCategory}
                    onChange={(e) => setTargetCategory(e.target.value)}
                    placeholder="Category slug (fish, chicken, mutton, eggs, all)"
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-white ring-1 ring-white/15"
                  />
                  <input
                    value={targetArea}
                    onChange={(e) => setTargetArea(e.target.value)}
                    placeholder="Target areas (optional, comma-separated)"
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-white ring-1 ring-white/15"
                  />
                  <input
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    placeholder="CTA Label"
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-white ring-1 ring-white/15"
                  />
                  <input
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Coupon Code (optional)"
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-white ring-1 ring-white/15"
                  />
                  <input
                    value={discountText}
                    onChange={(e) => setDiscountText(e.target.value)}
                    placeholder="Badge label (optional)"
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-white ring-1 ring-white/15"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={priority}
                      onChange={(e) => setPriority(Number(e.target.value))}
                      placeholder="Priority"
                      aria-label="Priority"
                      className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-white ring-1 ring-white/15"
                    />
                    <input
                      type="number"
                      min={0}
                      value={budgetInr}
                      onChange={(e) => setBudgetInr(Number(e.target.value))}
                      placeholder="₹ Budget"
                      aria-label="Budget INR"
                      className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-white ring-1 ring-white/15"
                    />
                  </div>
                  <input
                    type="date"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-white ring-1 ring-white/15"
                  />
                  <input
                    type="date"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-white ring-1 ring-white/15"
                  />
                  <div className="sm:col-span-2 flex flex-wrap gap-2">
                    <input
                      value={bannerImage}
                      onChange={(e) => setBannerImage(e.target.value)}
                      className="flex-1 min-w-[200px] min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-white ring-1 ring-white/15"
                    />
                    <label className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 font-bold text-white cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? "Uploading..." : "Upload"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => void handleUploadBanner(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-500 px-5 text-xs font-extrabold text-[#061526] cursor-pointer"
                >
                  {creating ? "Publishing..." : "Publish Campaign"}
                </button>
              </form>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="font-bold uppercase">Preview Before Publish</span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setPreviewMode("desktop")} className={`p-1.5 rounded ${previewMode === "desktop" ? "bg-cyan-500 text-[#061526]" : "bg-white/10"}`} aria-label="Desktop preview">
                      <Monitor className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => setPreviewMode("mobile")} className={`p-1.5 rounded ${previewMode === "mobile" ? "bg-cyan-500 text-[#061526]" : "bg-white/10"}`} aria-label="Mobile preview">
                      <Smartphone className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className={`mx-auto rounded-2xl overflow-hidden bg-white text-[#102B2E] ${previewMode === "mobile" ? "max-w-[280px]" : "w-full"}`}>
                  <div className="relative h-36 bg-[#102B2E]">
                    {bannerImage && (
                      <Image src={bannerImage} alt="Preview" fill sizes="400px" unoptimized={isApiMediaUrl(bannerImage)} className="object-cover" />
                    )}
                    <span className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${FUNDING_SOURCE_META[fundingSource].badgeClass}`}>
                      {fundingSource === "platform_funded" ? "Platform Offer" : "Sponsored"}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1">
                    <p className="font-display font-extrabold text-sm">{title || "Campaign Headline"}</p>
                    <p className="text-[11px] text-slate-600">{subtitle || "Campaign description preview"}</p>
                    <div className="pt-2 flex justify-between items-center text-[11px]">
                      <span className="font-mono font-bold text-[#205651]">{couponCode || discountText || "—"}</span>
                      <span className="rounded-full bg-[#102B2E] text-white px-3 py-1 font-bold">{ctaLabel || "Shop Now"}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Filter Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { k: "all", lbl: `All (${ads.length})` },
              { k: "pending", lbl: `Pending (${ads.filter((a) => a.status === "pending").length})` },
              { k: "active", lbl: "Active" },
              { k: "platform_funded", lbl: "Platform Funded" },
              { k: "partner_funded", lbl: "Partner Funded" },
              { k: "paused", lbl: "Paused" },
              { k: "rejected", lbl: "Rejected" },
            ].map((t) => (
              <button
                key={t.k}
                type="button"
                onClick={() => setFilterTab(t.k)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  filterTab === t.k ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-300"
                }`}
              >
                {t.lbl}
              </button>
            ))}
          </div>

          {/* Campaign List */}
          <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
            {loading ? (
              <p className="text-xs text-slate-400">Loading campaigns...</p>
            ) : filteredAds.length === 0 ? (
              <p className="text-xs text-slate-400">No campaigns match this filter.</p>
            ) : (
              <div className="space-y-3">
                {filteredAds.map((ad) => (
                  <div
                    key={ad.id}
                    className="rounded-xl bg-[#061526] p-4 ring-1 ring-white/10 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-extrabold text-white text-sm">{ad.title}</p>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-200">
                          {ad.status}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            ad.funding_source === "platform_funded"
                              ? "bg-emerald-500/20 text-emerald-200"
                              : "bg-amber-500/20 text-amber-200"
                          }`}
                        >
                          {ad.funding_source === "platform_funded" ? "Platform Funded" : "Partner Funded"}
                        </span>
                      </div>
                      <p className="text-slate-300">
                        {ad.shop_name} • <span className="font-mono">{ad.placement}</span>
                        {ad.target_category ? ` • ${ad.target_category}` : ""}
                        {ad.target_area ? ` • Area: ${ad.target_area}` : ""}
                      </p>
                      <p className="text-slate-400">
                        {new Date(ad.starts_at).toLocaleDateString("en-IN")} – {new Date(ad.ends_at).toLocaleDateString("en-IN")} •{" "}
                        {ad.metrics.impressions} views • {ad.metrics.clicks} clicks ({ad.metrics.ctr_pct}% CTR) • {ad.metrics.orders_attributed} orders (₹{ad.metrics.revenue_attributed_inr})
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        aria-label="Campaign priority"
                        value={priorityDrafts[ad.id] ?? "10"}
                        onChange={(e) => setPriorityDrafts((p) => ({ ...p, [ad.id]: e.target.value }))}
                        className="w-16 min-h-[36px] rounded-lg bg-[#0A1929] px-2 font-mono text-xs text-white ring-1 ring-white/15"
                        title="Priority (1–100)"
                      />
                      <input
                        type="number"
                        min={0}
                        aria-label="Ad fee INR"
                        value={priceDrafts[ad.id] ?? "0"}
                        onChange={(e) => setPriceDrafts((p) => ({ ...p, [ad.id]: e.target.value }))}
                        className="w-20 min-h-[36px] rounded-lg bg-[#0A1929] px-2 font-mono text-xs text-white ring-1 ring-white/15"
                        title="₹ Ad fee"
                      />
                      <button type="button" onClick={() => void updateAd(ad.id, "active")} className="rounded-lg bg-emerald-500 px-3 py-1.5 font-extrabold text-[#061526] cursor-pointer">
                        Approve
                      </button>
                      <button type="button" onClick={() => void updateAd(ad.id, "paused")} className="rounded-lg bg-amber-500 px-3 py-1.5 font-extrabold text-[#061526] cursor-pointer">
                        Pause
                      </button>
                      <button type="button" onClick={() => void updateAd(ad.id, "rejected")} className="rounded-lg bg-rose-600 px-3 py-1.5 font-extrabold text-white cursor-pointer">
                        Reject
                      </button>
                      <button type="button" onClick={() => void deleteAd(ad.id)} aria-label={`Delete ${ad.title}`} className="rounded-lg bg-white/10 p-2 text-rose-300 cursor-pointer">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Category & Shop Breakdowns */}
          {analytics && (analytics.byCategory.length > 0 || analytics.byShop.length > 0) && (
            <div className="grid gap-4 md:grid-cols-2 text-xs">
              <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2">
                <p className="font-extrabold text-white uppercase">Category Performance ({days}d Measured)</p>
                {analytics.byCategory.map((c) => (
                  <div key={c.category} className="flex justify-between border-b border-white/5 py-1.5 text-slate-300">
                    <span className="font-bold capitalize text-white">{c.category}</span>
                    <span className="font-mono">{c.impressions} imp • {c.clicks} clk ({c.ctrPct}%) • {c.orders} ord</span>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2">
                <p className="font-extrabold text-white uppercase">Shop Performance ({days}d Measured)</p>
                {analytics.byShop.map((s) => (
                  <div key={s.shopId} className="flex justify-between border-b border-white/5 py-1.5 text-slate-300">
                    <span className="font-bold text-white truncate pr-2">{s.shopName}</span>
                    <span className="font-mono shrink-0">{s.impressions} imp • {s.clicks} clk ({s.ctrPct}%) • {s.orders} ord</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
