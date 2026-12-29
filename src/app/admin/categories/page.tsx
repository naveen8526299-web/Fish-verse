"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { CheckCircle2, RefreshCw, ShieldAlert } from "lucide-react";
import { isApiMediaUrl } from "@/lib/marketplace-types";
import type { MarketplaceCategoryRow, ShopCategoryApprovalRow } from "@/lib/categories-db";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<MarketplaceCategoryRow[]>([]);
  const [approvals, setApprovals] = useState<ShopCategoryApprovalRow[]>([]);
  const [cityDrafts, setCityDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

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

  return (
    <AdminShell
      resource="settings"
      title="Categories & Compliance"
      subtitle="Enable/disable the 9 shopping categories per city and review restricted categories (e.g. Pigeon)"
    >
      {() => (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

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
                    <div>
                      <h3 className="font-display text-base font-extrabold text-white">
                        {cat.name_en}
                      </h3>
                      <p className="text-cyan-200 font-semibold">{cat.name_ta}</p>
                    </div>
                    {cat.requires_compliance_approval && (
                      <div className="rounded-xl bg-amber-500/15 p-2.5 text-amber-200 ring-1 ring-amber-400/35 flex items-start gap-2">
                        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{cat.compliance_note || "Requires legal verification before activation."}</span>
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-400">
                        Allowed Cities (comma-separated)
                      </label>
                      <div className="flex gap-2">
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
