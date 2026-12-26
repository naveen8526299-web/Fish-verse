"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Sparkles,
  AlertTriangle,
  BarChart3,
} from "lucide-react";
import { LIVE_SITE_URL, type MarketplaceProduct, type MarketplaceShop } from "@/lib/marketplace-types";
import { computeShopSeoAudit } from "@/lib/seo-config";
import type { AppLang } from "@/lib/i18n";

export function OwnerSeoPanel({
  shop,
  products,
  lang,
  onShopUpdated,
}: {
  shop: MarketplaceShop;
  products: MarketplaceProduct[];
  lang: AppLang;
  onShopUpdated: (nextShops: MarketplaceShop[]) => void;
}) {
  const audit = computeShopSeoAudit(shop, products);
  const publicUrl = `${LIVE_SITE_URL}/shop/${encodeURIComponent(shop.slug)}`;

  const [seoTitle, setSeoTitle] = useState(shop.seoTitle || "");
  const [seoDesc, setSeoDesc] = useState(shop.seoDescription || "");
  const [gbpUrl, setGbpUrl] = useState(shop.googleBusinessProfileUrl || "");
  const [aiDraft, setAiDraft] = useState<{
    seoTitle: string;
    metaDescription: string;
    descriptionEn: string;
    descriptionTa: string;
    imageAlt: string;
    keywords: string[];
  } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<Record<string, number> | null>(null);

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/analytics/track?scope=shop&shopId=${encodeURIComponent(shop.id)}&days=30`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const d = await res.json();
        setStats(d.counts || null);
      }
    } catch {
      // non-blocking
    }
  }, [shop.id]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const generateDraft = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/seo/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "shop", shopId: shop.id }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "Could not generate SEO draft.");
        return;
      }
      setAiDraft(d.draft);
      toast.success("SEO draft ready! Review carefully before saving.");
    } finally {
      setGenerating(false);
    }
  };

  const saveSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gbpUrl.trim() && !gbpUrl.trim().startsWith("https://")) {
      toast.error("Google Business Profile link must start with https://");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_shop",
          shopId: shop.id,
          seoTitle: seoTitle.trim(),
          seoDescription: seoDesc.trim(),
          googleBusinessProfileUrl: gbpUrl.trim(),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "Could not save SEO settings.");
        return;
      }
      if (Array.isArray(d.shops)) onShopUpdated(d.shops);
      toast.success("Shop SEO & Google link saved live!");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* SEO Score & Public URL Card */}
      <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#0F2942] flex items-center gap-2">
              <Globe className="h-5 w-5 text-[#0F766E]" />
              {lang === "ta" ? "Google SEO & உங்கள் கடை இணையதளம்" : "Your Google SEO & Public Storefront"}
            </h2>
            <p className="text-sm text-slate-600">
              {audit.isIndexable
                ? "Your approved shop page is eligible for Google discovery."
                : "Your shop page stays hidden from Google until Admin approves it."}
            </p>
          </div>
          <span
            className={`rounded-2xl px-4 py-2 font-mono text-xl font-extrabold ${
              audit.scorePct >= 80
                ? "bg-emerald-100 text-emerald-900"
                : "bg-amber-100 text-amber-950"
            }`}
          >
            {audit.scorePct}% SEO
          </span>
        </div>

        {/* Public Storefront Link */}
        <div className="rounded-2xl bg-[#031628] p-4 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase text-cyan-300">
              Public Storefront Link (Add to Google Business Profile)
            </p>
            <p className="font-mono text-sm font-bold break-all">{publicUrl}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(publicUrl);
                toast.success("Storefront URL copied!");
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 text-xs font-extrabold text-[#031628] cursor-pointer"
            >
              <Copy className="h-4 w-4" /> Copy URL
            </button>
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white"
            >
              Preview <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {audit.missingFields.length > 0 ? (
          <div className="rounded-2xl bg-amber-50 p-3.5 ring-1 ring-amber-200 text-xs font-bold text-amber-950 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
            <span>Complete these to boost Google clarity: {audit.missingFields.join(" • ")}</span>
          </div>
        ) : (
          <p className="text-sm font-bold text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> All core shop SEO details are complete!
          </p>
        )}
      </div>

      {/* Storefront Conversion Stats (Last 30 Days) */}
      {stats && (
        <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-3">
          <h3 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[#FC8019]" />
            Storefront Activity (Last 30 Days)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
            {[
              { label: "Visits", val: stats.storefront_visit ?? 0 },
              { label: "Item Clicks", val: stats.product_click ?? 0 },
              { label: "WhatsApp", val: stats.whatsapp_click ?? 0 },
              { label: "Phone Calls", val: stats.phone_click ?? 0 },
              { label: "Maps Taps", val: stats.maps_click ?? 0 },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
                <p className="font-mono text-xl font-extrabold text-[#0F2942]">{item.val}</p>
                <p className="text-xs font-bold text-slate-600">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI-Assisted SEO Drafts + Editable Form */}
      <form onSubmit={saveSeo} className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-extrabold text-[#0F2942]">
            SEO Title, Description &amp; Google Business Profile
          </h3>
          <button
            type="button"
            disabled={generating}
            onClick={() => void generateDraft()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-cyan-200 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {generating ? "Generating..." : "AI Suggest Honest SEO Text"}
          </button>
        </div>

        {aiDraft && (
          <div className="rounded-2xl bg-cyan-50 p-4 ring-1 ring-cyan-200 space-y-2 text-xs text-[#0F2942]">
            <p className="font-extrabold">Review Before Using (Fact-Grounded Draft):</p>
            <p><strong>Title:</strong> {aiDraft.seoTitle}</p>
            <p><strong>Meta Description:</strong> {aiDraft.metaDescription}</p>
            <p><strong>Tamil Summary:</strong> {aiDraft.descriptionTa}</p>
            <p><strong>Keywords:</strong> {aiDraft.keywords.join(", ")}</p>
            <button
              type="button"
              onClick={() => {
                setSeoTitle(aiDraft.seoTitle);
                setSeoDesc(aiDraft.metaDescription);
                toast.info("Copied into fields — review & tap Save SEO Settings.");
              }}
              className="min-h-[38px] rounded-xl bg-[#0F2942] px-3.5 text-xs font-extrabold text-white cursor-pointer"
            >
              Use Draft (Still Editable)
            </button>
          </div>
        )}

        <label className="block space-y-1">
          <span className="text-sm font-extrabold text-[#0F2942]">Custom Google Title (max 65 chars)</span>
          <input
            value={seoTitle}
            maxLength={80}
            onChange={(e) => setSeoTitle(e.target.value)}
            placeholder={`${shop.name} — Fresh Fish & Meat in ${shop.area || "Coimbatore"}`}
            className="w-full min-h-[48px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-extrabold text-[#0F2942]">Custom Meta Description (max 158 chars)</span>
          <textarea
            rows={2}
            maxLength={180}
            value={seoDesc}
            onChange={(e) => setSeoDesc(e.target.value)}
            placeholder="Describe what your shop sells, your cuts, locality, and delivery/pickup options."
            className="w-full rounded-xl bg-slate-50 p-3 text-sm font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-extrabold text-[#0F2942]">Google Business Profile Link (Optional, https://)</span>
          <input
            value={gbpUrl}
            onChange={(e) => setGbpUrl(e.target.value)}
            placeholder="https://maps.google.com/..."
            className="w-full min-h-[48px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
        </label>

        <div className="rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-700 space-y-1">
          <p className="font-extrabold text-[#0F2942]">How to link your Google Business Profile:</p>
          <ol className="list-decimal list-inside space-y-0.5">
            <li>Open your verified Google Business Profile (business.google.com).</li>
            <li>Click <strong>Edit profile → Contact → Website</strong>.</li>
            <li>Paste <code>{publicUrl}</code> and save.</li>
          </ol>
          <p className="text-[11px] text-slate-500 pt-1">
            Tip: Never create duplicate listings for the same physical shop.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[52px] rounded-2xl bg-[#16A34A] px-6 text-base font-extrabold text-white cursor-pointer disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save SEO Settings"}
        </button>
      </form>
    </div>
  );
}
