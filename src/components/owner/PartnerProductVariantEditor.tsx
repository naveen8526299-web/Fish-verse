"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { MarketplaceProduct } from "@/lib/marketplace-types";

interface VariantDraft {
  label: string;
  weightGrams: number;
  priceInr: number;
  unitMode: "weight" | "piece" | "pack";
  inStock: boolean;
}

interface OptionDraft {
  groupName: string;
  optionLabel: string;
  extraChargeInr: number;
  inStock: boolean;
}

interface MediaDraft {
  imageUrl: string;
  altText: string;
}

export function PartnerProductVariantEditor({
  products,
}: {
  products: MarketplaceProduct[];
}) {
  const [productId, setProductId] = useState<string>(products[0]?.id || "");
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [options, setOptions] = useState<OptionDraft[]>([]);
  const [media, setMedia] = useState<MediaDraft[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (pid: string) => {
    if (!pid) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/partner/variants?productId=${encodeURIComponent(pid)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const d = (await res.json()) as {
        variants?: Array<{
          label: string;
          weight_grams?: number;
          price_inr: number;
          unit_mode?: string;
          in_stock?: boolean;
        }>;
        customisationOptions?: Array<{
          group_name: string;
          option_label: string;
          extra_charge_inr: number;
          in_stock?: boolean;
        }>;
        media?: Array<{ image_url: string; alt_text?: string }>;
      };
      setVariants(
        (d.variants || []).map((v) => ({
          label: v.label,
          weightGrams: Number(v.weight_grams || 500),
          priceInr: Number(v.price_inr || 0),
          unitMode: v.unit_mode === "piece" || v.unit_mode === "pack" ? v.unit_mode : "weight",
          inStock: v.in_stock !== false,
        }))
      );
      setOptions(
        (d.customisationOptions || []).map((o) => ({
          groupName: o.group_name,
          optionLabel: o.option_label,
          extraChargeInr: Number(o.extra_charge_inr || 0),
          inStock: o.in_stock !== false,
        }))
      );
      setMedia(
        (d.media || []).map((m) => ({
          imageUrl: m.image_url,
          altText: m.alt_text || "",
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (productId) void load(productId);
  }, [productId, load]);

  const saveAll = async () => {
    if (!productId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/partner/variants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          variants,
          customisationOptions: options,
          media,
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(d.error || "Could not save product configuration.");
        return;
      }
      toast.success("Variants, extra charges & gallery images saved!");
    } finally {
      setSaving(false);
    }
  };

  if (products.length === 0) return null;

  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-extrabold text-[#031628]">
            Advanced Variants, Customisation Charges &amp; Gallery
          </h3>
          <p className="text-xs text-slate-600">
            Configure custom pack sizes (250g/500g/1kg or Egg trays), optional paid prep charges, and extra photos per product.
          </p>
        </div>
        <button
          type="button"
          disabled={saving || loading}
          onClick={() => void saveAll()}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#205651] px-4 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Configuration"}
        </button>
      </div>

      <select
        aria-label="Choose product to configure"
        value={productId}
        onChange={(e) => setProductId(e.target.value)}
        className="w-full min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold text-[#0F2942] ring-1 ring-slate-300"
      >
        {products.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} — ₹{p.pricePerKg}/kg
          </option>
        ))}
      </select>

      {/* Variants */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase text-slate-600">Pack / Weight Variants</span>
          <button
            type="button"
            onClick={() =>
              setVariants((v) => [...v, { label: "500g Pack", weightGrams: 500, priceInr: 0, unitMode: "weight", inStock: true }])
            }
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-100 px-3 text-xs font-bold text-[#0F2942] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Variant
          </button>
        </div>
        {variants.map((v, idx) => (
          <div key={idx} className="grid gap-2 sm:grid-cols-[1.2fr_0.8fr_0.8fr_0.7fr_auto] items-center text-xs">
            <input
              placeholder="Label (e.g. 500g / 12 Eggs)"
              value={v.label}
              onChange={(e) =>
                setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
              }
              className="min-h-[40px] rounded-lg bg-slate-50 px-2.5 ring-1 ring-slate-200"
            />
            <input
              type="number"
              placeholder="Grams"
              value={v.weightGrams}
              onChange={(e) =>
                setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, weightGrams: Number(e.target.value) } : x)))
              }
              className="min-h-[40px] rounded-lg bg-slate-50 px-2.5 ring-1 ring-slate-200"
            />
            <input
              type="number"
              placeholder="Price ₹"
              value={v.priceInr}
              onChange={(e) =>
                setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, priceInr: Number(e.target.value) } : x)))
              }
              className="min-h-[40px] rounded-lg bg-slate-50 px-2.5 ring-1 ring-slate-200"
            />
            <button
              type="button"
              onClick={() =>
                setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, inStock: !x.inStock } : x)))
              }
              className={`min-h-[40px] rounded-lg font-bold cursor-pointer ${
                v.inStock ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900"
              }`}
            >
              {v.inStock ? "In Stock" : "Sold Out"}
            </button>
            <button
              type="button"
              aria-label="Remove variant"
              onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Customisation Options */}
      <div className="space-y-2 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase text-slate-600">
            Customisation Options &amp; Extra Charge (₹)
          </span>
          <button
            type="button"
            onClick={() =>
              setOptions((o) => [...o, { groupName: "Preparation", optionLabel: "", extraChargeInr: 0, inStock: true }])
            }
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-100 px-3 text-xs font-bold text-[#0F2942] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Option
          </button>
        </div>
        {options.map((o, idx) => (
          <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1.2fr_0.7fr_auto] items-center text-xs">
            <input
              placeholder="Group (e.g. Head Preference)"
              value={o.groupName}
              onChange={(e) =>
                setOptions((prev) => prev.map((x, i) => (i === idx ? { ...x, groupName: e.target.value } : x)))
              }
              className="min-h-[40px] rounded-lg bg-slate-50 px-2.5 ring-1 ring-slate-200"
            />
            <input
              placeholder="Option (e.g. Filleting)"
              value={o.optionLabel}
              onChange={(e) =>
                setOptions((prev) => prev.map((x, i) => (i === idx ? { ...x, optionLabel: e.target.value } : x)))
              }
              className="min-h-[40px] rounded-lg bg-slate-50 px-2.5 ring-1 ring-slate-200"
            />
            <input
              type="number"
              placeholder="+₹ Extra"
              value={o.extraChargeInr}
              onChange={(e) =>
                setOptions((prev) => prev.map((x, i) => (i === idx ? { ...x, extraChargeInr: Number(e.target.value) } : x)))
              }
              className="min-h-[40px] rounded-lg bg-slate-50 px-2.5 ring-1 ring-slate-200"
            />
            <button
              type="button"
              aria-label="Remove option"
              onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Gallery Images */}
      <div className="space-y-2 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase text-slate-600">
            Additional Product Gallery URLs
          </span>
          <button
            type="button"
            onClick={() => setMedia((m) => [...m, { imageUrl: "", altText: "" }])}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-100 px-3 text-xs font-bold text-[#0F2942] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Photo
          </button>
        </div>
        {media.map((m, idx) => (
          <div key={idx} className="grid gap-2 sm:grid-cols-[1.5fr_1fr_auto] items-center text-xs">
            <input
              placeholder="https://... or /images/..."
              value={m.imageUrl}
              onChange={(e) =>
                setMedia((prev) => prev.map((x, i) => (i === idx ? { ...x, imageUrl: e.target.value } : x)))
              }
              className="min-h-[40px] rounded-lg bg-slate-50 px-2.5 font-mono ring-1 ring-slate-200"
            />
            <input
              placeholder="Alt text"
              value={m.altText}
              onChange={(e) =>
                setMedia((prev) => prev.map((x, i) => (i === idx ? { ...x, altText: e.target.value } : x)))
              }
              className="min-h-[40px] rounded-lg bg-slate-50 px-2.5 ring-1 ring-slate-200"
            />
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() => setMedia((prev) => prev.filter((_, i) => i !== idx))}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
