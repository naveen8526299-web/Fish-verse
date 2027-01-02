"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import {
  BarChart3,
  Copy,
  ExternalLink,
  Megaphone,
  Monitor,
  Pause,
  Play,
  Plus,
  Share2,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  ALL_ITEM_CATEGORIES,
  isApiMediaUrl,
  ITEM_CATEGORY_META,
  LIVE_SITE_URL,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import { UpiQrCodeImage } from "@/components/marketplace/UpiQrCodeImage";
import type { ShopAdWithMetricsRow } from "@/lib/categories-db";
import {
  AD_TEMPLATES,
  CAMPAIGN_TYPE_LABELS,
  FUNDING_SOURCE_META,
  type CampaignType,
} from "@/lib/ads-templates";

interface OwnerAnalyticsResponse {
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
  campaigns: ShopAdWithMetricsRow[];
}

export function OwnerAdsPanel({
  shop,
  products = [],
}: {
  shop: MarketplaceShop;
  products?: MarketplaceProduct[];
}) {
  const [ads, setAds] = useState<ShopAdWithMetricsRow[]>([]);
  const [analytics, setAnalytics] = useState<OwnerAnalyticsResponse | null>(null);
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [templateFilter, setTemplateFilter] = useState<string>("all");

  // Form state
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [placement, setPlacement] = useState<ShopAdWithMetricsRow["placement"]>("featured_shop");
  const [targetCategory, setTargetCategory] = useState("");
  const [targetProductId, setTargetProductId] = useState("");
  const [targetArea, setTargetArea] = useState(shop.area || "");
  const [bannerImage, setBannerImage] = useState(shop.coverImage || "/images/hero-seer-editorial.webp");
  const [ctaLabel, setCtaLabel] = useState("Shop Now");
  const [couponCode, setCouponCode] = useState("");
  const [discountText, setDiscountText] = useState("");
  const [campaignType, setCampaignType] = useState<CampaignType>("todays_deals");
  const [templateKey, setTemplateKey] = useState("");
  const [startsAt, setStartsAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [endsAt, setEndsAt] = useState(
    () => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)
  );
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const shopUrl = `${LIVE_SITE_URL}/shop/${encodeURIComponent(shop.slug)}`;
  const ownProducts = useMemo(
    () => products.filter((p) => p.shopId === shop.id),
    [products, shop.id]
  );

  const loadData = useCallback(async () => {
    try {
      const [adsRes, analyticsRes] = await Promise.all([
        fetch("/api/ads?scope=owner", { cache: "no-store" }),
        fetch(`/api/ads/analytics?scope=owner&days=${days}`, { cache: "no-store" }),
      ]);
      if (adsRes.ok) {
        const d = await adsRes.json();
        setAds(d.ads || []);
      }
      if (analyticsRes.ok) {
        const a = (await analyticsRes.json()) as OwnerAnalyticsResponse;
        setAnalytics(a);
      }
    } catch {
      // ignore transient errors
    }
  }, [days]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const applyTemplate = (key: string) => {
    const tpl = AD_TEMPLATES.find((t) => t.key === key);
    if (!tpl) return;
    setTemplateKey(tpl.key);
    setTitle(tpl.headline);
    setSubtitle(tpl.description);
    setCtaLabel(tpl.ctaLabel);
    setPlacement(tpl.defaultPlacement);
    setCampaignType(tpl.campaignType);
    setTargetCategory(tpl.categorySlug === "all" ? "" : tpl.categorySlug);
    setBannerImage(tpl.defaultImage);
    toast.success(`Template applied: ${tpl.label}`);
  };

  const handleUploadBanner = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "shop-assets");
      fd.append("shopId", shop.id);
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast.error(data.error || "Banner upload failed.");
        return;
      }
      setBannerImage(data.url);
      toast.success("Banner photo uploaded!");
    } finally {
      setUploading(false);
    }
  };

  const submitAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      toast.error("Campaign end date must be after start date.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: shop.id,
          title,
          subtitle,
          bannerImage,
          placement,
          targetCategory: targetCategory || undefined,
          targetProductId: targetProductId || undefined,
          targetArea: targetArea || undefined,
          ctaLabel: ctaLabel || "Shop Now",
          couponCode: couponCode || undefined,
          discountText: discountText || undefined,
          templateKey: templateKey || undefined,
          campaignType,
          startsAt: new Date(`${startsAt}T00:00:00+05:30`).toISOString(),
          endsAt: new Date(`${endsAt}T23:59:59+05:30`).toISOString(),
          fundingSource: "partner_funded",
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(d.error || "Could not submit campaign.");
        return;
      }
      toast.success("Campaign submitted for Admin review! Once approved it will go live.");
      setTitle("");
      setSubtitle("");
      setCouponCode("");
      setDiscountText("");
      setTargetProductId("");
      setTemplateKey("");
      void loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (ad: ShopAdWithMetricsRow) => {
    const next = ad.is_active === false;
    const res = await fetch("/api/ads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ad.id, isActive: next }),
    });
    if (!res.ok) {
      toast.error("Could not update campaign status.");
      return;
    }
    toast.success(next ? "Campaign resumed!" : "Campaign paused.");
    void loadData();
  };

  const deleteAd = async (id: string) => {
    const res = await fetch(`/api/ads?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Approved live ads must be paused first or removed by Admin.");
      return;
    }
    toast.success("Campaign deleted.");
    void loadData();
  };

  const visibleTemplates =
    templateFilter === "all"
      ? AD_TEMPLATES
      : AD_TEMPLATES.filter((t) => t.categorySlug === templateFilter || t.categorySlug === "all");

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-3xl bg-[#102B2E] p-5 text-white flex flex-col sm:flex-row items-center gap-5">
        <div className="rounded-2xl bg-white p-2.5 shrink-0">
          <UpiQrCodeImage value={shopUrl} size={112} alt={`${shop.name} Storefront QR`} />
        </div>
        <div className="space-y-2 text-center sm:text-left min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            Marketing &amp; Promotions • Own Storefront Sharing
          </p>
          <p className="font-mono text-sm font-bold break-all">{shopUrl}</p>
          <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(shopUrl);
                toast.success("Shop website link copied!");
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 text-xs font-extrabold text-[#06201D] cursor-pointer"
            >
              <Copy className="h-4 w-4" /> Copy Link
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Order fresh from ${shop.name} online: ${shopUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-extrabold text-white"
            >
              <Share2 className="h-4 w-4" /> Share on WhatsApp
            </a>
            <a
              href={shopUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white"
            >
              Open <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          <details className="pt-2 text-left text-xs text-white/85">
            <summary className="cursor-pointer font-bold text-emerald-300 hover:underline">
              How to add this link to your Google Business Profile
            </summary>
            <ol className="mt-2 list-decimal list-inside space-y-1 text-[11px] leading-relaxed text-white/80">
              <li>Open Google Business Profile and sign in with your shop Google account.</li>
              <li>Select your existing verified business listing (do not create duplicate listings).</li>
              <li>Click <strong>Edit profile</strong> → locate the <strong>Website</strong> field.</li>
              <li>Paste your FissoFish shop link above and save changes.</li>
              <li>Confirm the link opens your live shop storefront cleanly on your phone.</li>
              <li>Print your Shop QR Code above and place it on your counter, flyers &amp; packing bags.</li>
            </ol>
            <p className="mt-1.5 text-[10px] text-white/60">
              Note: FissoFish does not manage or verify Google Business Profiles automatically; you control your listing directly.
            </p>
          </details>
        </div>
      </div>

      {/* Measured Campaign Performance Strip */}
      <div className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-extrabold text-[#102B2E] flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#205651]" />
              Campaign Performance (Measured)
            </h3>
            <p className="text-[11px] text-slate-600">
              Real deduplicated impressions, clicks &amp; attributed orders for {shop.name} only.
            </p>
          </div>
          <div className="flex gap-1.5">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                  days === d ? "bg-[#205651] text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-center">
          {[
            { label: "Impressions", val: analytics?.totals.impressions ?? 0 },
            { label: "Clicks", val: analytics?.totals.clicks ?? 0 },
            { label: "CTR", val: `${analytics?.totals.ctrPct ?? 0}%` },
            { label: "Product Visits", val: analytics?.totals.productViews ?? 0 },
            { label: "Cart Adds", val: analytics?.totals.cartAdds ?? 0 },
            { label: "Orders", val: analytics?.totals.ordersAttributed ?? 0 },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl bg-[#F8F7F2] p-3 ring-1 ring-[#DCE3DD]">
              <p className="text-[10px] font-bold uppercase text-slate-500">{k.label}</p>
              <p className="mt-0.5 font-mono text-lg font-extrabold text-[#102B2E]">{k.val}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Creator + Live Desktop/Mobile Preview */}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <form onSubmit={submitAd} className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#102B2E] flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-[#205651]" />
                Create Shop Promotion / Ad
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Promote strictly your own shop &amp; items. Admin approves before going live.
              </p>
            </div>
            <span className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${FUNDING_SOURCE_META.partner_funded.badgeClass}`}>
              {FUNDING_SOURCE_META.partner_funded.shortLabel}
            </span>
          </div>

          <p className="rounded-2xl bg-amber-50 px-3.5 py-2 text-[11px] font-semibold text-amber-950 ring-1 ring-amber-200">
            {FUNDING_SOURCE_META.partner_funded.payerNote}
          </p>

          {/* Templates */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#102B2E] flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-[#205651]" /> Ready-Made Templates
              </p>
              <div className="flex flex-wrap gap-1">
                {["all", "fish", "chicken", "mutton", "eggs"].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTemplateFilter(cat)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase cursor-pointer ${
                      templateFilter === cat ? "bg-[#102B2E] text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {visibleTemplates.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => applyTemplate(tpl.key)}
                  className={`shrink-0 rounded-xl px-3 py-2 text-left text-xs font-bold ring-1 cursor-pointer transition ${
                    templateKey === tpl.key
                      ? "bg-[#E7EFE9] text-[#102B2E] ring-[#205651]"
                      : "bg-slate-50 text-slate-700 ring-slate-200 hover:bg-[#F8F7F2]"
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[11px] font-bold text-slate-600">Headline *</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Fresh Catch. Fresh Taste. Order Today."
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#102B2E] ring-1 ring-slate-300"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[11px] font-bold text-slate-600">Description</span>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Short honest description (no fake % claims)"
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#102B2E] ring-1 ring-slate-300"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Placement</span>
              <select
                value={placement}
                onChange={(e) => setPlacement(e.target.value as ShopAdWithMetricsRow["placement"])}
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3 text-sm font-bold text-[#102B2E] ring-1 ring-slate-300"
              >
                <option value="featured_shop">Featured Shop Listing</option>
                <option value="homepage_banner">Homepage Hero Carousel</option>
                <option value="category_banner">Category Banner</option>
                <option value="shop_banner">My Shop Storefront Banner</option>
                <option value="offer_strip">Homepage Offer Strip</option>
                <option value="sponsored_product">Sponsored Product Card</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Campaign Type</span>
              <select
                value={campaignType}
                onChange={(e) => setCampaignType(e.target.value as CampaignType)}
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3 text-sm font-bold text-[#102B2E] ring-1 ring-slate-300"
              >
                {Object.entries(CAMPAIGN_TYPE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Category</span>
              <select
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value)}
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3 text-sm font-bold text-[#102B2E] ring-1 ring-slate-300"
              >
                <option value="">All My Categories</option>
                {ALL_ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={ITEM_CATEGORY_META[c].slug}>
                    {ITEM_CATEGORY_META[c].emoji} {ITEM_CATEGORY_META[c].labelEn}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Target Product (Your Shop Only)</span>
              <select
                value={targetProductId}
                onChange={(e) => setTargetProductId(e.target.value)}
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3 text-sm font-bold text-[#102B2E] ring-1 ring-slate-300"
              >
                <option value="">Link to Category / Store</option>
                {ownProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Start Date</span>
              <input
                type="date"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3 text-sm font-semibold text-[#102B2E] ring-1 ring-slate-300"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-600">End Date</span>
              <input
                type="date"
                required
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3 text-sm font-semibold text-[#102B2E] ring-1 ring-slate-300"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-600">CTA Button Text</span>
              <input
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Shop Now"
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#102B2E] ring-1 ring-slate-300"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Target Area (optional)</span>
              <input
                value={targetArea}
                onChange={(e) => setTargetArea(e.target.value)}
                placeholder="e.g. Podanur, Peelamedu"
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#102B2E] ring-1 ring-slate-300"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Valid Offer Coupon (optional)</span>
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="e.g. SUNDAY50"
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3.5 font-mono text-sm font-bold text-[#102B2E] ring-1 ring-slate-300"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-600">Badge Note (optional real offer)</span>
              <input
                value={discountText}
                onChange={(e) => setDiscountText(e.target.value)}
                placeholder="e.g. Family Pack Available"
                className="w-full min-h-[46px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#102B2E] ring-1 ring-slate-300"
              />
            </label>
            <div className="space-y-1 sm:col-span-2">
              <span className="text-[11px] font-bold text-slate-600">Promotional Banner Image</span>
              <div className="flex flex-wrap gap-2">
                <input
                  value={bannerImage}
                  onChange={(e) => setBannerImage(e.target.value)}
                  placeholder="https://... or /images/..."
                  className="flex-1 min-w-[200px] min-h-[46px] rounded-xl bg-slate-50 px-3.5 text-xs font-mono text-[#102B2E] ring-1 ring-slate-300"
                />
                <label className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#E7EFE9] px-4 text-xs font-extrabold text-[#102B2E] cursor-pointer hover:bg-[#d8e6dc]">
                  <Upload className="h-4 w-4" />
                  {uploading ? "Uploading..." : "Upload Photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => void handleUploadBanner(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl bg-[#205651] px-5 text-sm font-extrabold text-white cursor-pointer disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {submitting ? "Submitting..." : "Submit Campaign for Approval"}
          </button>
        </form>

        {/* Live Desktop / Mobile Preview */}
        <div className="rounded-3xl bg-[#F8F7F2] p-5 ring-1 ring-[#DCE3DD] space-y-3 h-fit">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#102B2E]">
              Live Preview
            </p>
            <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-[#DCE3DD]">
              <button
                type="button"
                onClick={() => setPreviewMode("desktop")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  previewMode === "desktop" ? "bg-[#102B2E] text-white" : "text-slate-600"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("mobile")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  previewMode === "mobile" ? "bg-[#102B2E] text-white" : "text-slate-600"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" /> Mobile
              </button>
            </div>
          </div>

          <div
            className={`mx-auto transition-all overflow-hidden rounded-3xl bg-white ring-1 ring-amber-300 shadow-sm ${
              previewMode === "mobile" ? "max-w-[300px]" : "w-full"
            }`}
          >
            <div className="relative h-36 w-full bg-[#102B2E]">
              {bannerImage && (
                <Image
                  src={bannerImage}
                  alt="Ad preview"
                  fill
                  sizes="400px"
                  unoptimized={isApiMediaUrl(bannerImage)}
                  className="object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
              <span className="absolute top-3 left-3 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-950 uppercase">
                Sponsored • {shop.name}
              </span>
              {discountText && (
                <span className="absolute bottom-2.5 left-3 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-[#102B2E]">
                  {discountText}
                </span>
              )}
            </div>
            <div className="p-4 space-y-2">
              <p className="font-display text-base font-extrabold text-[#102B2E] leading-snug">
                {title || "Your Campaign Headline Appears Here"}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {subtitle || "Add a clear, honest description of your fresh catch or offer."}
              </p>
              {couponCode && (
                <p className="font-mono text-[11px] font-bold text-[#205651]">
                  Code: {couponCode}
                </p>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-[11px] text-slate-500">
                  {startsAt} → {endsAt}
                </span>
                <span className="rounded-full bg-[#205651] px-3 py-1 text-xs font-extrabold text-white">
                  {ctaLabel || "Shop Now"} →
                </span>
              </div>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 text-center">
            Only approved, active, non-expired campaigns appear to customers.
          </p>
        </div>
      </div>

      {/* My Campaigns Table */}
      <div className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] space-y-3">
        <h4 className="font-display text-base font-extrabold text-[#102B2E]">
          Your Campaigns ({ads.length})
        </h4>
        {ads.length === 0 ? (
          <p className="text-sm text-slate-600">No campaigns submitted yet. Use a template above to launch one!</p>
        ) : (
          <div className="space-y-2.5">
            {ads.map((ad) => (
              <div
                key={ad.id}
                className="rounded-2xl bg-[#F8F7F2] p-4 ring-1 ring-[#DCE3DD] flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-extrabold text-[#102B2E] text-sm">{ad.title}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                      ad.status === "active"
                        ? "bg-emerald-100 text-emerald-900"
                        : ad.status === "pending"
                        ? "bg-amber-100 text-amber-950"
                        : "bg-slate-200 text-slate-700"
                    }`}>
                      {ad.status}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900 ring-1 ring-amber-200">
                      Partner Funded
                    </span>
                    {ad.is_active === false && (
                      <span className="rounded-full bg-slate-300 px-2 py-0.5 text-[10px] font-bold text-slate-800">
                        Deactivated
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600">
                    {ad.placement.replace(/_/g, " ")} • {new Date(ad.starts_at).toLocaleDateString("en-IN")} – {new Date(ad.ends_at).toLocaleDateString("en-IN")}
                    {ad.metrics ? ` • ${ad.metrics.impressions} views • ${ad.metrics.clicks} clicks (${ad.metrics.ctr_pct}% CTR) • ${ad.metrics.orders_attributed} orders` : ""}
                  </p>
                  {ad.admin_note && (
                    <p className="text-rose-700 font-semibold">Admin note: {ad.admin_note}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleActive(ad)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-white px-3 font-bold text-[#102B2E] ring-1 ring-slate-300 cursor-pointer"
                  >
                    {ad.is_active === false ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    {ad.is_active === false ? "Activate" : "Pause"}
                  </button>
                  {(ad.status === "pending" || ad.status === "paused" || ad.status === "rejected") && (
                    <button
                      type="button"
                      onClick={() => void deleteAd(ad.id)}
                      aria-label={`Delete ${ad.title}`}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-rose-50 px-3 font-bold text-rose-700 ring-1 ring-rose-200 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
