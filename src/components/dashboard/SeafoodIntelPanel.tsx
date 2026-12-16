"use client";

import { useState } from "react";
import { SEAFOOD_INTEL_SPECIES } from "@/data/fishverse";
import { DoubleBezelCard, DemoBadge } from "@/components/MotionPrimitives";
import { ThreeSpecimen } from "@/components/ThreeSpecimen";
import { Info, AlertCircle } from "lucide-react";

export function SeafoodIntelPanel() {
  const [selectedId, setSelectedId] = useState(SEAFOOD_INTEL_SPECIES[0].id);
  const [grams, setGrams] = useState(150);
  const [mode, setMode] = useState<"raw" | "cooked">("raw");

  const sp = SEAFOOD_INTEL_SPECIES.find((s) => s.id === selectedId) ?? SEAFOOD_INTEL_SPECIES[0];
  const factor = (grams / 100) * (mode === "cooked" ? sp.cookedAdjustmentFactor : 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {SEAFOOD_INTEL_SPECIES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${
                item.id === sp.id
                  ? "bg-[#29D9F2] text-[#061526]"
                  : "bg-white/8 text-[#AAB8C5] hover:text-white"
              }`}
            >
              {item.nameTa}
            </button>
          ))}
        </div>
        <DemoBadge label="Verified Nutrition Reference" />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <DoubleBezelCard tone="dark" className="lg:col-span-6" innerClassName="p-6 space-y-5">
          <ThreeSpecimen speciesLabel={sp.scientificName} />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#29D9F2]">
              {sp.nameTa}
            </p>
            <h2 className="font-display text-2xl font-bold text-white">{sp.nameEn}</h2>
            <p className="text-xs italic text-[#AAB8C5]">{sp.scientificName}</p>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-[#AAB8C5]">
            <p>
              <strong className="text-white">Habitat:</strong> {sp.habitat}
            </p>
            <p>
              <strong className="text-white">Biology:</strong> {sp.biology}
            </p>
            <p>
              <strong className="text-white">Tamil Culinary Method:</strong> {sp.tamilRecipe}
            </p>
            <p>
              <strong className="text-white">Storage & Handling:</strong> {sp.storageGuidance}
            </p>
          </div>
        </DoubleBezelCard>

        <DoubleBezelCard tone="dark" className="lg:col-span-6" innerClassName="p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                Nutrition Calculator
              </h3>
              <p className="text-xs text-[#AAB8C5]">{sp.ediblePortionNote}</p>
            </div>
            <div className="flex rounded-full bg-[#061526] p-1 ring-1 ring-white/10">
              {(["raw", "cooked"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize cursor-pointer ${
                    mode === m ? "bg-[#29D9F2] text-[#061526]" : "text-[#AAB8C5]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs text-white mb-2">
              <span>Edible Portion Serving</span>
              <span className="font-mono font-bold text-[#29D9F2]">{grams} g</span>
            </div>
            <input
              type="range"
              min={50}
              max={400}
              step={25}
              value={grams}
              onChange={(e) => setGrams(Number(e.target.value))}
              aria-label="Edible serving in grams"
              className="w-full accent-[#00C9B7] cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              {
                label: "Calories",
                val: `${Math.round(sp.nutritionPer100gRaw.calories * factor)} kcal`,
                per100: `${sp.nutritionPer100gRaw.calories} / 100g raw`,
              },
              {
                label: "Protein",
                val: `${(sp.nutritionPer100gRaw.proteinG * factor).toFixed(1)} g`,
                per100: `${sp.nutritionPer100gRaw.proteinG}g / 100g raw`,
              },
              {
                label: "Total Fat",
                val: `${(sp.nutritionPer100gRaw.fatG * factor).toFixed(1)} g`,
                per100: `${sp.nutritionPer100gRaw.fatG}g / 100g raw`,
              },
              {
                label: "Omega-3",
                val: `${Math.round(sp.nutritionPer100gRaw.omega3Mg * factor)} mg`,
                per100: `${sp.nutritionPer100gRaw.omega3Mg}mg / 100g raw`,
              },
              {
                label: "Vitamin D",
                val: `${Math.round(sp.nutritionPer100gRaw.vitaminD_IU * factor)} IU`,
                per100: `${sp.nutritionPer100gRaw.vitaminD_IU} IU / 100g`,
              },
              {
                label: "Selenium",
                val: `${(sp.nutritionPer100gRaw.seleniumMcg * factor).toFixed(1)} mcg`,
                per100: `${sp.nutritionPer100gRaw.seleniumMcg}mcg / 100g`,
              },
            ].map((m) => (
              <div key={m.label} className="rounded-xl bg-[#061526] p-3.5 ring-1 ring-white/10">
                <p className="text-[10px] uppercase tracking-wider text-[#AAB8C5]">{m.label}</p>
                <p className="mt-1 font-mono text-lg font-bold text-white">{m.val}</p>
                <p className="text-[10px] text-[#29D9F2]">{m.per100}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-amber-400/10 p-3.5 text-xs text-amber-200 ring-1 ring-amber-400/25 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{sp.allergenNotice}</span>
          </div>

          <div className="rounded-xl bg-[#061526] p-3.5 text-[11px] text-[#AAB8C5] flex items-start gap-2">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#00C9B7]" />
            <span>
              {sp.sourceCitation}. Values are educational nutritional estimates; seafood never replaces medicine, treats disease, or eliminates medical care.
            </span>
          </div>
        </DoubleBezelCard>
      </div>
    </div>
  );
}
