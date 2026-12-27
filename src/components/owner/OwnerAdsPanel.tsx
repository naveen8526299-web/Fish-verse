"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, ExternalLink, Megaphone, Plus, Share2 } from "lucide-react";
import { ALL_ITEM_CATEGORIES, ITEM_CATEGORY_META, LIVE_SITE_URL, type MarketplaceShop } from "@/lib/marketplace-types";
import { UpiQrCodeImage } from "@/components/marketplace/UpiQrCodeImage";
import type { ShopAdRow } from "@/lib/categories-db";

export function OwnerAdsPanel({ shop }: { shop: MarketplaceShop }) {
  const [ads, setAds] = useState<ShopAdRow[]>([]);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [placement, setPlacement] = useState<ShopAdRow["placement"]>("featured_shop");
  const [targetCategory, setTargetCategory] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [durationDays, setDurationDays] = useState(7);
  const [submitting, setSubmitting] = useState(false);

  const shopUrl = `${LIVE_SITE_URL}/shop/${encodeURIComponent(shop.slug)}`;

  const loadAds = useCallback(async () => {
    try {
      const res = await fetch("/api/ads?scope=owner", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setAds(d.ads || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadAds();
  }, [loadAds]);

  const submitAd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: shop.id,
          title,
          subtitle,
          placement,
          targetCategory: targetCategory || undefined,
          couponCode: couponCode || undefined,
          durationDays,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "Could not submit promotion request.");
        return;
      }
      toast.success("Sponsored ad request sent to Admin for review & pricing!");
      setTitle("");
      setSubtitle("");
      setCouponCode("");
      void loadAds();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Storefront QR & WhatsApp Sharing */}
      <div className="rounded-3xl bg-[#031628] p-5 text-white flex flex-col sm:flex-row items-center gap-5">
        <div className="rounded-2xl bg-white p-2.5 shrink-0">
          <UpiQrCodeImage value={shopUrl} size={120} alt={`${shop.name} Storefront QR`} />
        </div>
        <div className="space-y-2 text-center sm:text-left min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
            Your Own Branded Shop Website
          </p>
          <p className="font-mono text-sm font-bold break-all">{shopUrl}</p>
          <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(shopUrl);
                toast.success("Shop website link copied!");
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-sky-400 px-3.5 text-xs font-extrabold text-[#031628] cursor-pointer"
            >
              <Copy className="h-4 w-4" /> Copy Link
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Order fresh from ${shop.name} online: ${shopUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 text-xs font-extrabold text-white"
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
        </div>
      </div>

      {/* Request Sponsored Placement */}
      <form onSubmit={submitAd} className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-4">
        <div className="space-y-1">
          <h3 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-[#FC8019]" />
            Promote Your Shop (Sponsored Ads)
          </h3>
          <p className="text-xs text-slate-600">
            All sponsored banners and featured listings are reviewed by Admin and clearly labeled as &quot;Sponsored&quot; to customers.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Promotion Headline (e.g. Sunday Fresh Mutton 10% OFF)"
            className="min-h-[48px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
          <input
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Short details (optional)"
            className="min-h-[48px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
          <select
            value={placement}
            onChange={(e) => setPlacement(e.target.value as ShopAdRow["placement"])}
            className="min-h-[48px] rounded-xl bg-slate-50 px-3 text-sm font-bold text-[#0F2942] ring-1 ring-slate-300"
          >
            <option value="featured_shop">Featured Shop Listing</option>
            <option value="homepage_banner">Homepage Promotional Banner</option>
            <option value="category_banner">Category Banner</option>
            <option value="sponsored_product">Sponsored Product Card</option>
          </select>
          <select
            value={targetCategory}
            onChange={(e) => setTargetCategory(e.target.value)}
            className="min-h-[48px] rounded-xl bg-slate-50 px-3 text-sm font-bold text-[#0F2942] ring-1 ring-slate-300"
          >
            <option value="">All Categories</option>
            {ALL_ITEM_CATEGORIES.map((c) => (
              <option key={c} value={ITEM_CATEGORY_META[c].slug}>
                {ITEM_CATEGORY_META[c].emoji} {ITEM_CATEGORY_META[c].labelEn}
              </option>
            ))}
          </select>
          <input
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="Coupon Code (optional)"
            className="min-h-[48px] rounded-xl bg-slate-50 px-3.5 font-mono text-sm font-bold text-[#0F2942] ring-1 ring-slate-300"
          />
          <select
            value={durationDays}
            onChange={(e) => setDurationDays(Number(e.target.value))}
            className="min-h-[48px] rounded-xl bg-slate-50 px-3 text-sm font-bold text-[#0F2942] ring-1 ring-slate-300"
          >
            <option value={7}>7 Days</option>
            <option value={14}>14 Days</option>
            <option value={30}>30 Days</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl bg-[#FC8019] px-5 text-sm font-extrabold text-white cursor-pointer disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {submitting ? "Submitting..." : "Request Ad Placement"}
        </button>
      </form>

      {/* My Ads List */}
      <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-3">
        <h4 className="font-display text-base font-extrabold text-[#0F2942]">
          Your Promotion Requests ({ads.length})
        </h4>
        {ads.length === 0 ? (
          <p className="text-sm text-slate-600">No ad requests submitted yet.</p>
        ) : (
          <div className="space-y-2">
            {ads.map((ad) => (
              <div
                key={ad.id}
                className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-extrabold text-[#0F2942]">{ad.title}</p>
                  <p className="text-slate-600">
                    {ad.placement.replace(/_/g, " ")} • Ends {new Date(ad.ends_at).toLocaleDateString()}
                    {ad.price_inr > 0 ? ` • ₹${ad.price_inr}` : ""}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 font-extrabold uppercase text-[10px] ${
                    ad.status === "active"
                      ? "bg-emerald-100 text-emerald-900"
                      : ad.status === "pending"
                      ? "bg-amber-100 text-amber-950"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {ad.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
