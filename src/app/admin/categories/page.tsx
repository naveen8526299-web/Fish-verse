"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { CheckCircle2, Plus, RefreshCw, ShieldAlert, Trash2 } from "lucide-react";
import { isApiMediaUrl } from "@/lib/marketplace-types";
import type { MarketplaceCategoryRow, ShopCategoryApprovalRow } from "@/lib/categories-db";
import { AdminSubcategoryManager } from "@/components/admin/AdminSubcategoryManager";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<MarketplaceCategoryRow[]>([]);
  const [approvals, setApprovals] = useState<ShopCategoryApprovalRow[]>([]);
  const [cityDrafts, setCityDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newCat, setNewCat] = useState({
    slug: "",
    name_en: "",
    name_ta: "",
    emoji: "🍽️",
    tagline_en: "",
    accent_color: "#205651",
    image_url: "/images/counter-display.webp",
    subcategories: "",
    default_cuts: "",
    prep_options: "",
    sort_order: 20,
    enabled_global: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/categories?all=1", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        const cats = (d.categories || []) as MarketplaceCategoryRow[];
        setCategories(cats);
        setApprovals((d.approvals || []) as ShopCategoryApprovalRow[]);
        const nextDrafts: Record<string, string> = {};
        for (const c of cats) nextDrafts[c.slug] = c.allowed_cities.join(", ");
        setCityDrafts(nextDrafts);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleCat = async (slug: string, enabled: boolean) => {
    const res = await fetch("/api/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_category", slug, enabled }),
    });
    if (!res.ok) {
      toast.error("Could not update category.");
      return;
    }
    toast.success(`${slug} ${enabled ? "enabled" : "disabled"} globally!`);
    void load();
  };

  const saveCities = async (slug: string) => {
    const cities = (cityDrafts[slug] || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const res = await fetch("/api/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_cities", slug, allowedCities: cities }),
    });
    if (!res.ok) {
      toast.error("Could not update allowed cities.");
      return;
    }
    toast.success(`Cities updated for ${slug}!`);
    void load();
  };

  const reviewApproval = async (approvalId: string, status: "approved" | "rejected") => {
    const res = await fetch("/api/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "review_approval", approvalId, status }),
    });
    if (!res.ok) {
      toast.error("Could not update compliance review.");
      return;
    }
    toast.success(`Compliance request marked ${status}.`);
    void load();
  };

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCat.name_en.trim() || !newCat.slug.trim()) {
      toast.error("Slug and English name are required.");
      return;
    }
    setCreating(true);
    try {
      const splitCsv = (s: string) =>
        s
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newCat,
          subcategories: splitCsv(newCat.subcategories),
          default_cuts: splitCsv(newCat.default_cuts),
          prep_options: splitCsv(newCat.prep_options),
          sort_order: Number(newCat.sort_order || 20),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not create category.");
        return;
      }
      toast.success(`Created "${newCat.name_en}" (/category/${data.category?.slug || newCat.slug})`);
      setShowCreate(false);
      setNewCat({
        slug: "",
        name_en: "",
        name_ta: "",
        emoji: "🍽️",
        tagline_en: "",
        accent_color: "#205651",
        image_url: "/images/counter-display.webp",
        subcategories: "",
        default_cuts: "",
        prep_options: "",
        sort_order: 20,
        enabled_global: true,
      });
      void load();
    } finally {
      setCreating(false);
    }
  };

  const deleteCustomCategory = async (slug: string, name: string) => {
    if (!window.confirm(`Soft-delete custom category "${name}"? Existing products remain intact.`)) {
      return;
    }
    const res = await fetch(`/api/categories?slug=${encodeURIComponent(slug)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      toast.error(d.error || "Could not delete category.");
      return;
    }
    toast.success(`Deleted custom category "${name}".`);
    void load();
  };

  return (
    <AdminShell
      resource="settings"
      title="Categories & Compliance"
      subtitle="Manage built-in and unlimited custom fresh-food categories per city, plus restricted approvals (e.g. Pigeon)"
    >
      {() => (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-[#061526] hover:bg-emerald-400 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {showCreate ? "Close Form" : "Add Custom Category"}
            </button>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          {showCreate && (
            <form
              onSubmit={createCategory}
              className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-emerald-500/30 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs"
            >
              <div className="sm:col-span-2 lg:col-span-3">
                <h2 className="text-sm font-extrabold text-white">Create New Food Category</h2>
                <p className="text-slate-400">
                  Immediately generates a live SEO route at <code className="text-cyan-300">/category/[slug]</code> and adds it to sitemap.xml when enabled.
                </p>
              </div>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">URL Slug *</span>
                <input
                  required
                  placeholder="dry-fish"
                  value={newCat.slug}
                  onChange={(e) => setNewCat((p) => ({ ...p, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") }))}
                  className="w-full min-h-[40px] rounded-lg bg-[#061526] px-3 font-mono text-white ring-1 ring-white/15"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">English Name *</span>
                <input
                  required
                  placeholder="Dry Fish"
                  value={newCat.name_en}
                  onChange={(e) => setNewCat((p) => ({ ...p, name_en: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg bg-[#061526] px-3 text-white ring-1 ring-white/15"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">Tamil Name</span>
                <input
                  placeholder="கருவாடு"
                  value={newCat.name_ta}
                  onChange={(e) => setNewCat((p) => ({ ...p, name_ta: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg bg-[#061526] px-3 text-white ring-1 ring-white/15"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">Emoji</span>
                <input
                  value={newCat.emoji}
                  onChange={(e) => setNewCat((p) => ({ ...p, emoji: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg bg-[#061526] px-3 text-white ring-1 ring-white/15"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">Accent Color (Hex)</span>
                <input
                  value={newCat.accent_color}
                  onChange={(e) => setNewCat((p) => ({ ...p, accent_color: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg bg-[#061526] px-3 font-mono text-white ring-1 ring-white/15"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">Display Order</span>
                <input
                  type="number"
                  value={newCat.sort_order}
                  onChange={(e) => setNewCat((p) => ({ ...p, sort_order: Number(e.target.value) }))}
                  className="w-full min-h-[40px] rounded-lg bg-[#061526] px-3 font-mono text-white ring-1 ring-white/15"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-bold text-slate-300">Image URL (/images/... or https://...)</span>
                <input
                  value={newCat.image_url}
                  onChange={(e) => setNewCat((p) => ({ ...p, image_url: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg bg-[#061526] px-3 font-mono text-white ring-1 ring-white/15"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">Tagline</span>
                <input
                  placeholder="Sun-dried coastal fish & local picks"
                  value={newCat.tagline_en}
                  onChange={(e) => setNewCat((p) => ({ ...p, tagline_en: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg bg-[#061526] px-3 text-white ring-1 ring-white/15"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">Subcategories (comma-separated)</span>
                <input
                  placeholder="Nethili, Vanjaram Dry, Sura"
                  value={newCat.subcategories}
                  onChange={(e) => setNewCat((p) => ({ ...p, subcategories: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg bg-[#061526] px-3 text-white ring-1 ring-white/15"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">Default Cuts / Packs</span>
                <input
                  placeholder="100g Pack, 250g Pack, 500g Pack"
                  value={newCat.default_cuts}
                  onChange={(e) => setNewCat((p) => ({ ...p, default_cuts: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg bg-[#061526] px-3 text-white ring-1 ring-white/15"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">Prep Preferences</span>
                <input
                  placeholder="Cleaned, Vacuum Packed"
                  value={newCat.prep_options}
                  onChange={(e) => setNewCat((p) => ({ ...p, prep_options: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg bg-[#061526] px-3 text-white ring-1 ring-white/15"
                />
              </label>
              <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-slate-200 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newCat.enabled_global}
                    onChange={(e) => setNewCat((p) => ({ ...p, enabled_global: e.target.checked }))}
                  />
                  Enable globally in Coimbatore immediately
                </label>
                <button
                  type="submit"
                  disabled={creating}
                  className="min-h-[44px] rounded-xl bg-emerald-500 px-5 font-extrabold text-[#061526] disabled:opacity-60 cursor-pointer"
                >
                  {creating ? "Creating..." : "Create Category"}
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {loading ? (
              <p className="text-sm text-slate-400">Loading categories...</p>
            ) : (
              categories.map((cat) => (
                <div
                  key={cat.slug}
                  className="rounded-2xl bg-[#0A1929] ring-1 ring-white/10 overflow-hidden flex flex-col"
                >
                  <div className="relative h-32 w-full bg-slate-900">
                    <Image
                      src={cat.image_url}
                      alt={cat.name_en}
                      fill
                      sizes="360px"
                      unoptimized={isApiMediaUrl(cat.image_url)}
                      className="object-cover"
                    />
                    <span
                      className="absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: cat.accent_color }}
                    >
                      {cat.emoji} {cat.slug}
                    </span>
                    <button
                      type="button"
                      onClick={() => void toggleCat(cat.slug, !cat.enabled_global)}
                      className={`absolute top-2.5 right-2.5 rounded-full px-3 py-1 text-[10px] font-extrabold uppercase cursor-pointer ${
                        cat.enabled_global
                          ? "bg-emerald-500 text-[#061526]"
                          : "bg-rose-500 text-white"
                      }`}
                    >
                      {cat.enabled_global ? "Enabled" : "Disabled"}
                    </button>
                  </div>
                  <div className="p-4 space-y-2.5 flex-1 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-extrabold text-white">
                          {cat.name_en}
                        </h3>
                        <p className="text-cyan-200 font-semibold">{cat.name_ta}</p>
                      </div>
                      {cat.is_custom && (
                        <button
                          type="button"
                          onClick={() => void deleteCustomCategory(cat.slug, cat.name_en)}
                          aria-label={`Delete custom category ${cat.name_en}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/35 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    {cat.requires_compliance_approval && (
                      <div className="rounded-xl bg-amber-500/15 p-2.5 text-amber-200 ring-1 ring-amber-400/35 flex items-start gap-2">
                        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{cat.compliance_note || "Requires legal verification before activation."}</span>
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-400">
                        Display Order &amp; Allowed Cities
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          aria-label={`Order for ${cat.name_en}`}
                          defaultValue={cat.sort_order}
                          onBlur={(e) => {
                            const nextOrder = Number(e.target.value);
                            if (Number.isFinite(nextOrder) && nextOrder !== cat.sort_order) {
                              void fetch("/api/categories", {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ slug: cat.slug, sort_order: nextOrder }),
                              }).then((res) => {
                                if (res.ok) {
                                  toast.success(`Updated order for ${cat.name_en}.`);
                                  void load();
                                }
                              });
                            }
                          }}
                          className="w-16 min-h-[38px] rounded-lg bg-[#061526] px-2 text-center font-mono text-xs text-white ring-1 ring-white/15"
                        />
                        <input
                          value={cityDrafts[cat.slug] ?? ""}
                          onChange={(e) =>
                            setCityDrafts((prev) => ({ ...prev, [cat.slug]: e.target.value }))
                          }
                          className="flex-1 min-h-[38px] rounded-lg bg-[#061526] px-2.5 font-mono text-xs text-white ring-1 ring-white/15"
                        />
                        <button
                          type="button"
                          onClick={() => void saveCities(cat.slug)}
                          className="rounded-lg bg-cyan-500 px-3 text-xs font-extrabold text-[#061526] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Unlimited Relational Subcategories Manager */}
          {categories.length > 0 && <AdminSubcategoryManager categories={categories} />}

          {/* Pending Regulated Category Approvals */}
          <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Restricted Category Shop Approvals ({approvals.length})
            </h2>
            {approvals.length === 0 ? (
              <p className="text-xs text-slate-400">No regulated category requests pending review.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {approvals.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl bg-[#061526] p-3 ring-1 ring-white/10 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-white">
                        Shop: <span className="font-mono text-cyan-200">{a.shop_id}</span> • Category:{" "}
                        <span className="uppercase">{a.item_category}</span>
                      </p>
                      <p className="text-slate-400">{a.compliance_note || "Awaiting legal/FSSAI verification."}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-200">
                        {a.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => void reviewApproval(a.id, "approved")}
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-extrabold text-[#061526] cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void reviewApproval(a.id, "rejected")}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-extrabold text-white cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
