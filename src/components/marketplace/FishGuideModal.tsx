"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, Search, X, ChefHat, Info } from "lucide-react";
import type { AppLang } from "@/lib/i18n";

export interface FishInfoItem {
  id: string;
  name_en: string;
  name_ta: string;
  aliases: string[];
  category: string;
  nutrition_summary_en: string;
  nutrition_summary_ta: string;
  best_for_dishes: string[];
  bone_level: "Low" | "Medium" | "High";
  recommended_cuts: string[];
  typical_cleaned_yield_pct: number;
  cleaning_info_en: string;
  cleaning_info_ta: string;
}

export function FishGuideModal({
  open,
  lang,
  initialQuery = "",
  onClose,
}: {
  open: boolean;
  lang: AppLang;
  initialQuery?: string;
  onClose: () => void;
}) {
  const [items, setItems] = useState<FishInfoItem[]>([]);
  const [query, setQuery] = useState(initialQuery);
  const [dish, setDish] = useState("all");
  const [bone, setBone] = useState("all");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ q: query, dish, bone, category });
      const res = await fetch(`/api/fish-info?${qs}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [query, dish, bone, category]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(t);
  }, [open, load]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fish Guide"
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-[#031628]/70 p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-3xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#031628] text-cyan-300">
              <BookOpen className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#031628]">
                {lang === "ta" ? "மீன் விவரம் & சமையல் வழிகாட்டி" : "Fish Guide / மீன் விவரம்"}
              </h2>
              <p className="text-xs text-slate-600">
                {lang === "ta"
                  ? "தமிழ், ஆங்கிலம் அல்லது Tanglish பெயரில் தேடுங்கள் (எ.கா: vanjaram, nandu, விரால்)."
                  : "Search Tamil, English or Tanglish names (e.g. vanjaram, nandu, surmai)."}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close fish guide"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-slate-100 text-[#0F2942] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === "ta" ? "மீன் பெயர் தேடு..." : "Search Vanjaram, Rohu, Prawns, Crab..."}
            className="w-full min-h-[48px] rounded-2xl bg-slate-50 pl-11 pr-4 text-base font-semibold text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { k: "all", en: "All", ta: "அனைத்தும்" },
              { k: "sea_fish", en: "🐟 Sea Fish", ta: "🐟 கடல் மீன்" },
              { k: "dam_fish", en: "🐟 Dam Fish", ta: "🐟 அணை மீன்" },
              { k: "prawns", en: "Prawns", ta: "இறால்" },
              { k: "crab", en: "Crab", ta: "நண்டு" },
              { k: "chicken", en: "🍗 Chicken", ta: "🍗 சிக்கன்" },
              { k: "mutton", en: "🥩 Mutton", ta: "🥩 மட்டன்" },
              { k: "eggs_marinades", en: "🥚 Eggs & More", ta: "🥚 முட்டை" },
            ] as const
          ).map((c) => (
            <button
              key={c.k}
              type="button"
              onClick={() => setCategory(c.k)}
              className={`min-h-[40px] rounded-full px-3.5 text-xs font-extrabold cursor-pointer ${
                category === c.k ? "bg-[#0F2942] text-white" : "bg-slate-100 text-[#0F2942]"
              }`}
            >
              {lang === "ta" ? c.ta : c.en}
            </button>
          ))}
          {(["Kulambu", "Fry", "Biryani", "Kids Friendly"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDish(dish === d ? "all" : d)}
              className={`min-h-[40px] rounded-full px-3 text-xs font-bold cursor-pointer ${
                dish === d ? "bg-[#C2410C] text-white" : "bg-orange-50 text-[#9A3412] ring-1 ring-orange-200"
              }`}
            >
              <ChefHat className="h-3.5 w-3.5 inline mr-1" />
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setBone(bone === "low" ? "all" : "low")}
            className={`min-h-[40px] rounded-full px-3 text-xs font-bold cursor-pointer ${
              bone === "low" ? "bg-emerald-600 text-white" : "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200"
            }`}
          >
            Low Bone
          </button>
        </div>

        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-32 rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-sm font-semibold text-slate-500">
            No matching fish found. Try &ldquo;seer&rdquo;, &ldquo;rohu&rdquo;, or &ldquo;nandu&rdquo;.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((f) => (
              <div key={f.id} className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-[#031628]">{f.name_en}</h3>
                    <p className="text-sm font-bold text-[#0F766E]">{f.name_ta}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942] ring-1 ring-slate-200">
                    ~{f.typical_cleaned_yield_pct}% net
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {lang === "ta" ? f.nutrition_summary_ta : f.nutrition_summary_en}
                </p>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-900">
                    Bone: {f.bone_level}
                  </span>
                  {f.best_for_dishes.map((d) => (
                    <span key={d} className="rounded-full bg-orange-100 px-2.5 py-0.5 text-orange-900">
                      {d}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-slate-600 flex items-start gap-1.5">
                  <Info className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                  {lang === "ta" ? f.cleaning_info_ta : f.cleaning_info_en}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
