"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Copy,
  Download,
  Monitor,
  Palette,
  RotateCcw,
  Save,
  Share2,
  Smartphone,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  LIVE_SITE_URL,
  type MarketplaceProduct,
  type MarketplaceShop,
} from "@/lib/marketplace-types";
import {
  STORE_THEME_LIST,
  STORE_THEME_PRESETS,
  type StoreThemeSlug,
} from "@/lib/storefront-themes";

interface ThemeDraft {
  themeSlug: StoreThemeSlug;
  logoUrl: string;
  heroImageUrl: string;
  heroHeadline: string;
  heroSubtitle: string;
  announcementText: string;
  featuredProductIds: string[];
}

export function PartnerStoreDesignPanel({
  shop,
  products,
}: {
  shop: MarketplaceShop;
  products: MarketplaceProduct[];
}) {
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [draft, setDraft] = useState<ThemeDraft>({
    themeSlug: "multi_category",
    logoUrl: shop.coverImage || "",
    heroImageUrl: shop.coverImage || "",
    heroHeadline: "",
    heroSubtitle: shop.tagline || "",
    announcementText: "",
    featuredProductIds: [],
  });
  const [isPublished, setIsPublished] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [saving, setSaving] = useState(false);
  const [qrUrl, setQrUrl] = useState("");

  const shopUrl = `${LIVE_SITE_URL}/shop/${encodeURIComponent(shop.slug)}`;

  const loadTheme = useCallback(async () => {
    const res = await fetch(`/api/partner/storefront-theme?shopId=${encodeURIComponent(shop.id)}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const d = (await res.json()) as {
      theme?: {
        theme_slug?: string;
        logo_url?: string;
        hero_image_url?: string;
        hero_headline?: string;
        hero_subtitle?: string;
        announcement_text?: string;
        featured_product_ids?: string[];
        is_published?: boolean;
        draft_config?: Partial<ThemeDraft> | null;
      } | null;
    };
    const t = d.theme;
    if (!t) return;
    setIsPublished(Boolean(t.is_published));
    if (t.draft_config) {
      setHasDraft(true);
      const dc = t.draft_config;
      setDraft({
        themeSlug: (dc.themeSlug && dc.themeSlug in STORE_THEME_PRESETS
          ? dc.themeSlug
          : "multi_category") as StoreThemeSlug,
        logoUrl: String(dc.logoUrl || ""),
        heroImageUrl: String(dc.heroImageUrl || ""),
        heroHeadline: String(dc.heroHeadline || ""),
        heroSubtitle: String(dc.heroSubtitle || ""),
        announcementText: String(dc.announcementText || ""),
        featuredProductIds: Array.isArray(dc.featuredProductIds) ? dc.featuredProductIds : [],
      });
    } else {
      setHasDraft(false);
      setDraft({
        themeSlug: (t.theme_slug && t.theme_slug in STORE_THEME_PRESETS
          ? t.theme_slug
          : "multi_category") as StoreThemeSlug,
        logoUrl: t.logo_url || "",
        heroImageUrl: t.hero_image_url || shop.coverImage || "",
        heroHeadline: t.hero_headline || "",
        heroSubtitle: t.hero_subtitle || shop.tagline || "",
        announcementText: t.announcement_text || "",
        featuredProductIds: t.featured_product_ids || [],
      });
    }
  }, [shop.id, shop.coverImage, shop.tagline]);

  useEffect(() => {
    void loadTheme();
    QRCode.toDataURL(shopUrl, { width: 260, margin: 2 })
      .then(setQrUrl)
      .catch(() => {});
  }, [loadTheme, shopUrl]);

  const submitAction = async (action: "save_draft" | "publish" | "discard") => {
    setSaving(true);
    try {
      const res = await fetch("/api/partner/storefront-theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopId: shop.id, action, config: draft }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(d.error || "Action failed.");
        return;
      }
      if (action === "save_draft") toast.success("Draft saved! Preview updated — publish when ready.");
      if (action === "publish") toast.success("Storefront published live!");
      if (action === "discard") toast.success("Draft discarded.");
      void loadTheme();
    } finally {
      setSaving(false);
    }
  };

  const preset = STORE_THEME_PRESETS[draft.themeSlug];
  const toggleFeatured = (pid: string) => {
    setDraft((prev) => ({
      ...prev,
      featuredProductIds: prev.featuredProductIds.includes(pid)
        ? prev.featuredProductIds.filter((x) => x !== pid)
        : prev.featuredProductIds.length >= 8
        ? prev.featuredProductIds
        : [...prev.featuredProductIds, pid],
    }));
  };

  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-extrabold text-[#031628] flex items-center gap-2">
            <Palette className="h-4 w-4 text-[#205651]" /> Store Design, Live Preview &amp; QR Code
          </h3>
          <p className="text-xs text-slate-600">
            Status:{" "}
            <strong className={isPublished ? "text-emerald-700" : "text-amber-700"}>
              {isPublished ? "Published Live" : "Default Theme"}
            </strong>
            {hasDraft ? " • Unsaved draft changes waiting to publish" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void submitAction("discard")}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Discard
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void submitAction("save_draft")}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#0F2942] px-3.5 text-xs font-extrabold text-white cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" /> Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void submitAction("publish")}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#205651] px-4 text-xs font-extrabold text-white cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" /> Publish Live
          </button>
        </div>
      </div>

      {/* 5 Controlled Design Presets */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        {STORE_THEME_LIST.map((p) => {
          const active = draft.themeSlug === p.slug;
          return (
            <button
              key={p.slug}
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, themeSlug: p.slug }))}
              className={`rounded-2xl p-3 text-left ring-2 transition cursor-pointer ${
                active ? "ring-[#205651] bg-[#E7EFE9]/50" : "ring-slate-200 bg-slate-50"
              }`}
            >
              <div className="h-8 w-full rounded-xl mb-2" style={{ background: p.heroGradient }} />
              <p className="text-xs font-extrabold text-[#031628] leading-snug">{p.label}</p>
            </button>
          );
        })}
      </div>

      {/* Controlled Branding Form */}
      <div className="grid gap-3 sm:grid-cols-2 text-xs">
        <label className="space-y-1">
          <span className="font-bold text-slate-700">Hero Headline</span>
          <input
            value={draft.heroHeadline}
            placeholder={preset.defaultHeadline}
            onChange={(e) => setDraft((p) => ({ ...p, heroHeadline: e.target.value }))}
            className="w-full min-h-[42px] rounded-xl bg-slate-50 px-3 ring-1 ring-slate-200"
          />
        </label>
        <label className="space-y-1">
          <span className="font-bold text-slate-700">Announcement Strip</span>
          <input
            value={draft.announcementText}
            placeholder="e.g. Weekend Fresh Catch Booking Open!"
            onChange={(e) => setDraft((p) => ({ ...p, announcementText: e.target.value }))}
            className="w-full min-h-[42px] rounded-xl bg-slate-50 px-3 ring-1 ring-slate-200"
          />
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span className="font-bold text-slate-700">Hero Subtitle</span>
          <input
            value={draft.heroSubtitle}
            placeholder={preset.defaultSubtitle}
            onChange={(e) => setDraft((p) => ({ ...p, heroSubtitle: e.target.value }))}
            className="w-full min-h-[42px] rounded-xl bg-slate-50 px-3 ring-1 ring-slate-200"
          />
        </label>
        <label className="space-y-1">
          <span className="font-bold text-slate-700">Logo URL (https:// or /images/...)</span>
          <input
            value={draft.logoUrl}
            onChange={(e) => setDraft((p) => ({ ...p, logoUrl: e.target.value }))}
            className="w-full min-h-[42px] rounded-xl bg-slate-50 px-3 font-mono ring-1 ring-slate-200"
          />
        </label>
        <label className="space-y-1">
          <span className="font-bold text-slate-700">Hero Banner URL</span>
          <input
            value={draft.heroImageUrl}
            onChange={(e) => setDraft((p) => ({ ...p, heroImageUrl: e.target.value }))}
            className="w-full min-h-[42px] rounded-xl bg-slate-50 px-3 font-mono ring-1 ring-slate-200"
          />
        </label>
      </div>

      {/* Featured Products Picker */}
      {products.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700">
            Featured Products on Your Storefront (up to 8)
          </p>
          <div className="flex flex-wrap gap-2">
            {products.map((prod) => {
              const sel = draft.featuredProductIds.includes(prod.id);
              return (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => toggleFeatured(prod.id)}
                  className={`min-h-[36px] rounded-full px-3 text-xs font-bold ring-1 cursor-pointer ${
                    sel
                      ? "bg-[#205651] text-white ring-[#205651]"
                      : "bg-slate-50 text-slate-700 ring-slate-200"
                  }`}
                >
                  {sel ? "✓ " : ""}
                  {prod.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Desktop / Mobile Preview */}
      <div className="space-y-2.5 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase text-slate-600">Live Preview</span>
          <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
            <button
              type="button"
              onClick={() => setPreviewMode("desktop")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                previewMode === "desktop" ? "bg-white text-[#0F2942] shadow-xs" : "text-slate-600"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" /> Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("mobile")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                previewMode === "mobile" ? "bg-white text-[#0F2942] shadow-xs" : "text-slate-600"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> Mobile
            </button>
          </div>
        </div>
        <div className="flex justify-center rounded-2xl bg-slate-100 p-4">
          <div
            className={`overflow-hidden rounded-2xl text-white shadow-lg transition-all ${
              previewMode === "mobile" ? "w-[320px]" : "w-full"
            }`}
            style={{ background: preset.heroGradient }}
          >
            {draft.announcementText && (
              <div
                className="text-center text-[10px] font-extrabold px-2 py-1"
                style={{ backgroundColor: preset.accentColor }}
              >
                {draft.announcementText}
              </div>
            )}
            <div className="p-5 space-y-2">
              <p className="text-[11px] font-bold opacity-80">{shop.name}</p>
              <p className="font-display text-lg font-extrabold leading-snug">
                {draft.heroHeadline || preset.defaultHeadline}
              </p>
              <p className="text-xs opacity-85">
                {draft.heroSubtitle || preset.defaultSubtitle}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Shareable Shop URL & QR Code Studio */}
      <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 flex flex-wrap items-center gap-4">
        {qrUrl && (
          <img
            src={qrUrl}
            alt={`Shop QR code for ${shop.name}`}
            className="h-24 w-24 rounded-xl bg-white p-1 ring-1 ring-slate-200"
          />
        )}
        <div className="flex-1 min-w-[200px] space-y-2">
          <p className="text-xs font-extrabold text-[#031628]">Your Unique Shop URL &amp; QR Code</p>
          <p className="font-mono text-[11px] text-slate-600 break-all">{shopUrl}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(shopUrl);
                toast.success("Shop URL copied!");
              }}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-white px-3 text-xs font-bold text-[#0F2942] ring-1 ring-slate-300 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" /> Copy URL
            </button>
            {qrUrl && (
              <a
                href={qrUrl}
                download={`${shop.slug}-qr.png`}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#205651] px-3 text-xs font-bold text-white"
              >
                <Download className="h-3.5 w-3.5" /> Download QR
              </a>
            )}
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Visit ${shop.name} on FissoFish: ${shopUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white"
            >
              <Share2 className="h-3.5 w-3.5" /> Share WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
