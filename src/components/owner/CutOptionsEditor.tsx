"use client";

import { useState } from "react";
import { Plus, Scissors, Sparkles, Trash2, X } from "lucide-react";
import {
  getRecommendedCutsForItem,
  ITEM_CATEGORY_META,
  type ItemCategory,
} from "@/lib/marketplace-types";
import type { AppLang } from "@/lib/i18n";

export function CutOptionsEditor({
  category,
  itemName,
  cuts,
  requireCutSelection,
  lang,
  onChangeCuts,
  onChangeRequireCut,
}: {
  category: ItemCategory;
  itemName?: string;
  cuts: string[];
  requireCutSelection: boolean;
  lang: AppLang;
  onChangeCuts: (next: string[]) => void;
  onChangeRequireCut: (next: boolean) => void;
}) {
  const [customInput, setCustomInput] = useState("");
  const recommended = getRecommendedCutsForItem(category, itemName);
  const existingKeys = new Set(cuts.map((c) => c.trim().toLowerCase()));
  const unaddedRecommendations = recommended.filter(
    (rec) => !existingKeys.has(rec.trim().toLowerCase())
  );

  const addCut = (value: string) => {
    const clean = value.trim().slice(0, 60);
    if (!clean) return;
    if (cuts.length >= 20) return;
    if (existingKeys.has(clean.toLowerCase())) return;
    onChangeCuts([...cuts, clean]);
  };

  const removeCut = (cutToRemove: string) => {
    onChangeCuts(cuts.filter((c) => c !== cutToRemove));
  };

  const addAllRecommended = () => {
    const next = [...cuts];
    const seen = new Set(next.map((c) => c.toLowerCase()));
    for (const rec of recommended) {
      if (next.length >= 20) break;
      if (!seen.has(rec.toLowerCase())) {
        seen.add(rec.toLowerCase());
        next.push(rec);
      }
    }
    onChangeCuts(next);
  };

  const catLabel =
    lang === "ta"
      ? ITEM_CATEGORY_META[category].labelTa
      : ITEM_CATEGORY_META[category].labelEn;

  return (
    <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-300 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scissors className="h-5 w-5 text-[#0F2942]" />
          <p className="text-base font-extrabold text-[#0F2942]">
            {lang === "ta" ? "வெட்டும் வகைகள் (How to Cut)" : "Cut Options (How to Cut)"}
          </p>
        </div>
        {cuts.length > 0 && (
          <button
            type="button"
            onClick={() => onChangeCuts([])}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-white px-3 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {lang === "ta" ? "அனைத்தையும் நீக்கு" : "Clear All"}
          </button>
        )}
      </div>

      {/* Currently saved cuts */}
      {cuts.length === 0 ? (
        <p className="rounded-xl bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-600 ring-1 ring-dashed ring-slate-300">
          {lang === "ta"
            ? "வெட்டும் வகை எதுவும் இல்லை. வாடிக்கையாளருக்கு விருப்பம் காலியாக (null) இருக்கும்."
            : "No cut options added. Customers will see no cut selector (optional / null)."}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {cuts.map((cut) => (
            <span
              key={cut}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] pl-3 pr-1.5 py-1 text-sm font-bold text-white"
            >
              <span>{cut}</span>
              <button
                type="button"
                aria-label={`Remove ${cut}`}
                onClick={() => removeCut(cut)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 hover:bg-rose-500 text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Custom cut input */}
      <div className="flex gap-2">
        <input
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCut(customInput);
              setCustomInput("");
            }
          }}
          placeholder={
            lang === "ta"
              ? "புதிய வெட்டும் வகை சேர்க்கவும்..."
              : "Add custom cut (e.g. Thin Fry Slice)..."
          }
          className="flex-1 min-w-0 min-h-[48px] rounded-xl bg-white px-3.5 py-2 text-base text-[#0F2942] ring-1 ring-slate-300"
        />
        <button
          type="button"
          onClick={() => {
            addCut(customInput);
            setCustomInput("");
          }}
          disabled={!customInput.trim()}
          className="inline-flex min-h-[48px] shrink-0 items-center gap-1 rounded-xl bg-[#15803D] px-4 text-sm font-extrabold text-white hover:bg-[#166534] disabled:opacity-40 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {lang === "ta" ? "சேர்" : "Add"}
        </button>
      </div>

      {/* Smart recommended cuts */}
      {unaddedRecommendations.length > 0 && (
        <div className="space-y-2 pt-1 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
              <Sparkles className="h-3.5 w-3.5" />
              {lang === "ta"
                ? `${catLabel} பரிந்துரைகள் (தொட்டு சேர்க்கவும்)`
                : `Recommended for ${catLabel} (tap to add)`}
            </p>
            <button
              type="button"
              onClick={addAllRecommended}
              className="min-h-[36px] rounded-lg bg-emerald-50 px-2.5 text-xs font-extrabold text-[#15803D] ring-1 ring-emerald-200 hover:bg-emerald-100 cursor-pointer"
            >
              {lang === "ta" ? "+ அனைத்தும் சேர்" : "+ Add All"}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {unaddedRecommendations.map((rec) => (
              <button
                key={rec}
                type="button"
                onClick={() => addCut(rec)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#0F2942] ring-1 ring-slate-300 hover:bg-emerald-50 hover:ring-[#15803D] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#15803D]" />
                {rec}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Optional vs Required toggle */}
      <label className="flex items-start gap-2.5 rounded-xl bg-white p-3 ring-1 ring-slate-200 cursor-pointer">
        <input
          type="checkbox"
          checked={requireCutSelection}
          onChange={(e) => onChangeRequireCut(e.target.checked)}
          className="mt-1 h-5 w-5 rounded accent-[#0F2942]"
        />
        <span className="text-sm text-[#0F2942]">
          <strong className="block font-extrabold">
            {lang === "ta"
              ? "வாடிக்கையாளர் வெட்டும் வகையை கட்டாயம் தேர்வு செய்ய வேண்டும்"
              : "Require customer to select a cut before adding"}
          </strong>
          <span className="text-xs text-slate-600">
            {lang === "ta"
              ? "ஆஃப் வைத்தால், வெட்டும் வகை விருப்பமாக (null / காலியாக) இருக்கும்."
              : "Leave OFF so 'How to cut' starts empty/optional (null) unless customer chooses."}
          </span>
        </span>
      </label>
    </div>
  );
}
