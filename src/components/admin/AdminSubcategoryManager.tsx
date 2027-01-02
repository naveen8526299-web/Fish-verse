"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { MarketplaceCategoryRow, MarketplaceSubcategoryRow } from "@/lib/categories-db";

export function AdminSubcategoryManager({
  categories,
}: {
  categories: MarketplaceCategoryRow[];
}) {
  const [selectedCat, setSelectedCat] = useState<string>("fish");
  const [subcats, setSubcats] = useState<MarketplaceSubcategoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState({
    slug: "",
    name_en: "",
    name_ta: "",
    sort_order: 20,
    description: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/subcategories?all=1&category=${encodeURIComponent(selectedCat)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const d = (await res.json()) as { subcategories?: MarketplaceSubcategoryRow[] };
        setSubcats(d.subcategories || []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedCat]);

  useEffect(() => {
    if (selectedCat) void load();
  }, [selectedCat, load]);

  const addSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name_en.trim() || !draft.slug.trim()) {
      toast.error("Subcategory slug and English name are required.");
      return;
    }
    const res = await fetch("/api/subcategories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category_slug: selectedCat,
        slug: draft.slug,
        name_en: draft.name_en,
        name_ta: draft.name_ta || draft.name_en,
        description: draft.description,
        sort_order: Number(draft.sort_order || 20),
        enabled: true,
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(d.error || "Could not create subcategory.");
      return;
    }
    toast.success(`Added subcategory "${draft.name_en}" under ${selectedCat}.`);
    setDraft({ slug: "", name_en: "", name_ta: "", sort_order: 20, description: "" });
    void load();
  };

  const toggleSub = async (id: string, enabled: boolean) => {
    const res = await fetch("/api/subcategories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, enabled }),
    });
    if (res.ok) {
      toast.success(enabled ? "Subcategory enabled." : "Subcategory disabled.");
      void load();
    }
  };

  const reorderSub = async (id: string, sort_order: number) => {
    const res = await fetch("/api/subcategories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, sort_order }),
    });
    if (res.ok) {
      toast.success("Display order updated.");
      void load();
    }
  };

  const removeSub = async (id: string, name: string) => {
    if (!window.confirm(`Delete subcategory "${name}"?`)) return;
    const res = await fetch(`/api/subcategories?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast.success(`Deleted "${name}".`);
      void load();
    }
  };

  return (
    <section className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-white">
            Subcategory Manager (Unlimited per Category)
          </h2>
          <p className="text-xs text-slate-400">
            Add, disable, reorder, or delete relational subcategories without code changes.
          </p>
        </div>
        <select
          aria-label="Choose category for subcategories"
          value={selectedCat}
          onChange={(e) => setSelectedCat(e.target.value)}
          className="min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
        >
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.emoji} {c.name_en} ({c.slug})
            </option>
          ))}
        </select>
      </div>

      <form onSubmit={addSub} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5 text-xs">
        <input
          placeholder="slug (e.g. sea-fish)"
          value={draft.slug}
          onChange={(e) =>
            setDraft((p) => ({
              ...p,
              slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
            }))
          }
          className="min-h-[40px] rounded-lg bg-[#061526] px-3 font-mono text-white ring-1 ring-white/15"
        />
        <input
          placeholder="English Name *"
          value={draft.name_en}
          onChange={(e) => setDraft((p) => ({ ...p, name_en: e.target.value }))}
          className="min-h-[40px] rounded-lg bg-[#061526] px-3 text-white ring-1 ring-white/15"
        />
        <input
          placeholder="Tamil Name"
          value={draft.name_ta}
          onChange={(e) => setDraft((p) => ({ ...p, name_ta: e.target.value }))}
          className="min-h-[40px] rounded-lg bg-[#061526] px-3 text-white ring-1 ring-white/15"
        />
        <input
          type="number"
          placeholder="Order"
          value={draft.sort_order}
          onChange={(e) => setDraft((p) => ({ ...p, sort_order: Number(e.target.value) }))}
          className="min-h-[40px] rounded-lg bg-[#061526] px-3 font-mono text-white ring-1 ring-white/15"
        />
        <button
          type="submit"
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 font-extrabold text-[#061526] cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Subcategory
        </button>
      </form>

      {loading ? (
        <p className="text-xs text-slate-400">Loading subcategories...</p>
      ) : subcats.length === 0 ? (
        <p className="text-xs text-slate-400">No subcategories yet for {selectedCat}.</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {subcats.map((s) => (
            <div
              key={s.id}
              className="rounded-xl bg-[#061526] p-3 ring-1 ring-white/10 flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <p className="font-bold text-white truncate">
                  {s.name_en} <span className="text-slate-400 font-mono">({s.slug})</span>
                </p>
                <p className="text-cyan-200 truncate">{s.name_ta}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  type="number"
                  aria-label={`Sort order for ${s.name_en}`}
                  defaultValue={s.sort_order}
                  onBlur={(e) => {
                    const nextVal = Number(e.target.value);
                    if (Number.isFinite(nextVal) && nextVal !== s.sort_order) {
                      void reorderSub(s.id, nextVal);
                    }
                  }}
                  className="w-14 min-h-[34px] rounded-md bg-white/10 px-1.5 text-center font-mono text-white"
                />
                <button
                  type="button"
                  onClick={() => void toggleSub(s.id, !s.enabled)}
                  className={`rounded-md px-2.5 py-1.5 font-extrabold cursor-pointer ${
                    s.enabled ? "bg-emerald-500 text-[#061526]" : "bg-slate-600 text-white"
                  }`}
                >
                  {s.enabled ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${s.name_en}`}
                  onClick={() => void removeSub(s.id, s.name_en)}
                  className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md bg-rose-500/20 text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
