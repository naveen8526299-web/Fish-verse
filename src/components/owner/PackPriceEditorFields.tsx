"use client";

import { Plus, Trash2 } from "lucide-react";
import type { CustomPackPrice } from "@/lib/marketplace-types";
import type { AppLang } from "@/lib/i18n";

export interface PackPriceDraft {
  pricingMode: "per_kg" | "custom_packs";
  allow250g: boolean;
  allow500g: boolean;
  allow1kg: boolean;
  price250g: string;
  price500g: string;
  price1kg: string;
  displayUnit: "250g" | "500g" | "1kg";
  customPacks: CustomPackPrice[];
}

export function buildInitialPackDraft(product?: {
  pricePerKg?: number;
  pricingMode?: "per_kg" | "custom_packs";
  allow250g?: boolean;
  allow500g?: boolean;
  allow1kg?: boolean;
  price250g?: number | null;
  price500g?: number | null;
  price1kg?: number | null;
  displayUnit?: "250g" | "500g" | "1kg";
  customPacks?: CustomPackPrice[];
}): PackPriceDraft {
  const p1 = Math.max(50, Math.round(Number(product?.price1kg ?? product?.pricePerKg ?? 480)));
  const p500 = product?.price500g && product.price500g > 0 ? Math.round(product.price500g) : Math.round(p1 / 2);
  const p250 = product?.price250g && product.price250g > 0 ? Math.round(product.price250g) : Math.round(p1 / 4);
  return {
    pricingMode: product?.pricingMode || "per_kg",
    allow250g: product?.allow250g !== false,
    allow500g: product?.allow500g !== false,
    allow1kg: product?.allow1kg !== false,
    price1kg: String(p1),
    price500g: String(p500),
    price250g: String(p250),
    displayUnit: product?.displayUnit || "1kg",
    customPacks: Array.isArray(product?.customPacks) ? product.customPacks : [],
  };
}

export function PackPriceEditorFields({
  value,
  onChange,
  lang = "en",
}: {
  value: PackPriceDraft;
  onChange: (next: PackPriceDraft) => void;
  lang?: AppLang;
}) {
  const update1kg = (raw: string) => {
    const n = Number(raw || 0);
    if (value.pricingMode === "per_kg" && Number.isFinite(n) && n > 0) {
      onChange({
        ...value,
        price1kg: raw,
        price500g: String(Math.round(n / 2)),
        price250g: String(Math.round(n / 4)),
      });
    } else {
      onChange({ ...value, price1kg: raw });
    }
  };

  const addCustomPack = () => {
    if (value.customPacks.length >= 6) return;
    const base = Number(value.price1kg || 480);
    onChange({
      ...value,
      pricingMode: "custom_packs",
      customPacks: [
        ...value.customPacks,
        { grams: 750, label: "750 g", price: Math.round(base * 0.75), enabled: true },
      ],
    });
  };

  const updateCustomPack = (idx: number, patch: Partial<CustomPackPrice>) => {
    const next = value.customPacks.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    onChange({ ...value, customPacks: next });
  };

  const removeCustomPack = (idx: number) => {
    onChange({ ...value, customPacks: value.customPacks.filter((_, i) => i !== idx) });
  };

  const frontPrice =
    value.displayUnit === "250g"
      ? value.price250g
      : value.displayUnit === "500g"
      ? value.price500g
      : value.price1kg;

  const frontUnitLabel =
    value.displayUnit === "250g"
      ? lang === "ta"
        ? "250 கி"
        : "250 g"
      : value.displayUnit === "500g"
      ? lang === "ta"
        ? "500 கி"
        : "500 g"
      : lang === "ta"
      ? "1 கிலோ"
      : "1 kg";

  return (
    <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-2 ring-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base font-extrabold text-[#0F2942]">
          {lang === "ta" ? "விலை அமைப்பு (1kg / 500g / 250g)" : "Pack Prices (1 kg / 500 g / 250 g)"}
        </p>
        <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-slate-300">
          <button
            type="button"
            onClick={() => {
              const n = Number(value.price1kg || 0);
              onChange({
                ...value,
                pricingMode: "per_kg",
                ...(n > 0
                  ? { price500g: String(Math.round(n / 2)), price250g: String(Math.round(n / 4)) }
                  : {}),
              });
            }}
            className={`min-h-[36px] rounded-lg px-3 text-xs font-extrabold cursor-pointer ${
              value.pricingMode === "per_kg" ? "bg-[#0F2942] text-white" : "text-slate-700"
            }`}
          >
            {lang === "ta" ? "தானியங்கி" : "Auto"}
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...value, pricingMode: "custom_packs" })}
            className={`min-h-[36px] rounded-lg px-3 text-xs font-extrabold cursor-pointer ${
              value.pricingMode === "custom_packs" ? "bg-[#C2410C] text-white" : "text-slate-700"
            }`}
          >
            {lang === "ta" ? "தனி விலை" : "Custom"}
          </button>
        </div>
      </div>

      {/* 3 Main Pack Rows: 1 kg, 500 g, 250 g */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* 1 kg */}
        <div className={`rounded-2xl bg-white p-3 ring-1 space-y-1.5 ${value.allow1kg ? "ring-slate-300" : "ring-slate-200 opacity-60"}`}>
          <label className="flex items-center justify-between text-xs font-extrabold text-[#0F2942]">
            <span>{lang === "ta" ? "1 கிலோ (1kg)" : "1 kg"}</span>
            <input
              type="checkbox"
              checked={value.allow1kg}
              onChange={(e) => onChange({ ...value, allow1kg: e.target.checked })}
              className="h-4 w-4 accent-[#15803D]"
            />
          </label>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-base font-extrabold text-slate-500">₹</span>
            <input
              type="number"
              inputMode="numeric"
              min={50}
              disabled={!value.allow1kg}
              value={value.price1kg}
              onChange={(e) => update1kg(e.target.value)}
              className="w-full min-h-[46px] rounded-xl bg-slate-50 pl-7 pr-2 font-mono text-lg font-extrabold text-[#0F2942] ring-1 ring-slate-300"
            />
          </div>
        </div>

        {/* 500 g */}
        <div className={`rounded-2xl bg-white p-3 ring-1 space-y-1.5 ${value.allow500g ? "ring-slate-300" : "ring-slate-200 opacity-60"}`}>
          <label className="flex items-center justify-between text-xs font-extrabold text-[#0F2942]">
            <span>{lang === "ta" ? "500 கி (½kg)" : "500 g"}</span>
            <input
              type="checkbox"
              checked={value.allow500g}
              onChange={(e) => onChange({ ...value, allow500g: e.target.checked })}
              className="h-4 w-4 accent-[#15803D]"
            />
          </label>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-base font-extrabold text-slate-500">₹</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              disabled={!value.allow500g}
              value={value.price500g}
              onChange={(e) =>
                onChange({ ...value, pricingMode: "custom_packs", price500g: e.target.value })
              }
              className="w-full min-h-[46px] rounded-xl bg-slate-50 pl-7 pr-2 font-mono text-lg font-extrabold text-[#0F2942] ring-1 ring-slate-300"
            />
          </div>
        </div>

        {/* 250 g */}
        <div className={`rounded-2xl bg-white p-3 ring-1 space-y-1.5 ${value.allow250g ? "ring-slate-300" : "ring-slate-200 opacity-60"}`}>
          <label className="flex items-center justify-between text-xs font-extrabold text-[#0F2942]">
            <span>{lang === "ta" ? "250 கி (¼kg)" : "250 g"}</span>
            <input
              type="checkbox"
              checked={value.allow250g}
              onChange={(e) => onChange({ ...value, allow250g: e.target.checked })}
              className="h-4 w-4 accent-[#15803D]"
            />
          </label>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-base font-extrabold text-slate-500">₹</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              disabled={!value.allow250g}
              value={value.price250g}
              onChange={(e) =>
                onChange({ ...value, pricingMode: "custom_packs", price250g: e.target.value })
              }
              className="w-full min-h-[46px] rounded-xl bg-slate-50 pl-7 pr-2 font-mono text-lg font-extrabold text-[#0F2942] ring-1 ring-slate-300"
            />
          </div>
        </div>
      </div>

      {/* Extra Custom Pack Weights (e.g., 200g, 750g, 1.5kg, 2kg) */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-slate-700">
            {lang === "ta" ? "கூடுதல் எடை பேக் (விருப்பம்)" : "Extra Custom Weights (Optional)"}
          </span>
          <button
            type="button"
            onClick={addCustomPack}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-white px-3 text-xs font-extrabold text-[#0F2942] ring-1 ring-slate-300 hover:bg-slate-100 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#C2410C]" />
            {lang === "ta" ? "புதிய எடை சேர்" : "Add Custom Weight"}
          </button>
        </div>

        {value.customPacks.map((cp, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-2 items-center rounded-xl bg-white p-2 ring-1 ring-slate-200">
            <input
              type="number"
              inputMode="numeric"
              min={50}
              max={10000}
              aria-label="Weight in grams"
              placeholder="grams"
              value={cp.grams}
              onChange={(e) => {
                const g = Math.max(50, Math.round(Number(e.target.value || 0)));
                updateCustomPack(idx, {
                  grams: g,
                  label: g >= 1000 ? `${g / 1000} kg` : `${g} g`,
                });
              }}
              className="col-span-4 min-h-[42px] rounded-lg bg-slate-50 px-2 font-mono text-sm font-bold text-[#0F2942] ring-1 ring-slate-300"
            />
            <input
              type="text"
              aria-label="Pack label"
              placeholder="Label"
              value={cp.label}
              onChange={(e) => updateCustomPack(idx, { label: e.target.value })}
              className="col-span-3 min-h-[42px] rounded-lg bg-slate-50 px-2 text-xs font-bold text-[#0F2942] ring-1 ring-slate-300"
            />
            <div className="col-span-4 relative">
              <span className="absolute left-2 top-2.5 text-xs font-extrabold text-slate-500">₹</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                aria-label="Pack price"
                value={cp.price}
                onChange={(e) => updateCustomPack(idx, { price: Math.max(1, Number(e.target.value || 0)) })}
                className="w-full min-h-[42px] rounded-lg bg-slate-50 pl-5 pr-2 font-mono text-sm font-extrabold text-[#0F2942] ring-1 ring-slate-300"
              />
            </div>
            <button
              type="button"
              aria-label="Remove custom pack"
              onClick={() => removeCustomPack(idx)}
              className="col-span-1 flex items-center justify-center min-h-[42px] text-rose-600 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Front Display Unit Picker + Live Mini Customer Card Preview */}
      <div className="grid gap-2 sm:grid-cols-2 items-center">
        <label className="text-xs font-extrabold text-[#0F2942] space-y-1">
          <span>{lang === "ta" ? "அட்டையில் முதலில் தெரியும் எடை:" : "Front Card Price Display:"}</span>
          <select
            value={value.displayUnit}
            onChange={(e) =>
              onChange({ ...value, displayUnit: e.target.value as "250g" | "500g" | "1kg" })
            }
            className="w-full min-h-[44px] rounded-xl bg-white px-3 text-sm font-extrabold text-[#0F2942] ring-1 ring-slate-300"
          >
            <option value="1kg">1 kg (1 கிலோ)</option>
            <option value="500g">500 g (500 கி)</option>
            <option value="250g">250 g (250 கி)</option>
          </select>
        </label>

        <div className="rounded-2xl bg-[#031628] p-3 text-white space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
            {lang === "ta" ? "வாடிக்கையாளர் பார்வை" : "Customer Card Preview"}
          </p>
          <p className="font-mono text-lg font-extrabold text-cyan-300">
            ₹{frontPrice} / {frontUnitLabel}
          </p>
          <p className="text-[10px] text-slate-300">
            {[
              value.allow250g ? `250g ₹${value.price250g}` : null,
              value.allow500g ? `500g ₹${value.price500g}` : null,
              value.allow1kg ? `1kg ₹${value.price1kg}` : null,
              ...value.customPacks.map((c) => `${c.label} ₹${c.price}`),
            ]
              .filter(Boolean)
              .join(" • ")}
          </p>
        </div>
      </div>
    </div>
  );
}
