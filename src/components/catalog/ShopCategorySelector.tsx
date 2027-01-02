"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Save, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import type { MarketplaceCategoryRow } from "@/lib/categories-db";

interface ApprovalStatus {
  item_category: string;
  status: string;
  compliance_note?: string | null;
}

export function ShopCategorySelector({
  shopId,
  onSaved,
}: {
  shopId: string;
  onSaved?: (enabledSlugs: string[]) => void;
}) {
  const [categories, setCategories] = useState<MarketplaceCategoryRow[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [approvals, setApprovals] = useState<ApprovalStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/partner/categories?shopId=${encodeURIComponent(shopId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const d = (await res.json()) as {
        categories?: MarketplaceCategoryRow[];
        enabledSlugs?: string[];
        approvals?: ApprovalStatus[];
      };
      setCategories(d.categories || []);
      setSelected(d.enabledSlugs || []);
      setApprovals(d.approvals || []);
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    void load();
  }, [load]);

  const approvedSet = new Set(
    approvals.filter((a) => a.status === "approved").map((a) => a.item_category)
  );

  const toggle = (cat: MarketplaceCategoryRow) => {
    if (cat.requires_compliance_approval && !approvedSet.has(String(cat.item_category))) {
      toast.info(`${cat.name_en} requires Admin compliance approval before you can enable it.`);
      return;
    }
    setSelected((prev) =>
      prev.includes(cat.slug) ? prev.filter((s) => s !== cat.slug) : [...prev, cat.slug]
    );
  };

  const save = async () => {
    if (selected.length === 0) {
      toast.error("Keep at least one active category selected.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/partner/categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopId, categorySlugs: selected }),
      });
      const d = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        enabledSlugs?: string[];
        blockedCompliance?: string[];
        error?: string;
      };
      if (!res.ok) {
        toast.error(d.error || "Could not save categories.");
        return;
      }
      if (d.blockedCompliance && d.blockedCompliance.length > 0) {
        toast.warning(`Skipped unapproved categories: ${d.blockedCompliance.join(", ")}`);
      } else {
        toast.success("Shop categories saved & synced!");
      }
      onSaved?.(d.enabledSlugs || selected);
      void load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-extrabold text-[#031628]">
            Categories Sold by Your Shop
          </h3>
          <p className="text-xs text-slate-600">
            Select only the food categories you stock. Customers see your shop inside those pages.
          </p>
        </div>
        <button
          type="button"
          disabled={saving || loading}
          onClick={() => void save()}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#205651] px-4 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Categories"}
        </button>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">Loading available categories...</p>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const active = selected.includes(cat.slug);
            const blocked =
              cat.requires_compliance_approval && !approvedSet.has(String(cat.item_category));
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => toggle(cat)}
                className={`min-h-[54px] rounded-2xl p-3 text-left ring-1 transition flex items-center justify-between gap-2 cursor-pointer ${
                  blocked
                    ? "bg-amber-50/70 ring-amber-300 text-amber-950"
                    : active
                    ? "bg-[#E7EFE9] ring-[#205651] text-[#102B2E]"
                    : "bg-slate-50 ring-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate">
                    {cat.emoji} {cat.name_en}
                  </p>
                  <p className="text-[11px] opacity-80 truncate">{cat.name_ta}</p>
                </div>
                {blocked ? (
                  <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0" />
                ) : active ? (
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#205651] text-white shrink-0">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
