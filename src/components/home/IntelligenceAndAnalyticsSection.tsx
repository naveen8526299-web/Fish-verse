"use client";

import { useState } from "react";
import Link from "next/link";
import { Reveal, Eyebrow } from "@/components/MotionPrimitives";
import { SEAFOOD_INTEL_SPECIES, REVENUE_SERIES_DEMO } from "@/data/fishverse";
import { ThreeSpecimen } from "@/components/ThreeSpecimen";
import { ArrowRight, Eye, ShoppingBag } from "lucide-react";

export function IntelligenceAndAnalyticsSection() {
  const [selectedId, setSelectedId] = useState(SEAFOOD_INTEL_SPECIES[0].id);
  const [servingGrams, setServingGrams] = useState(150);

  const species =
    SEAFOOD_INTEL_SPECIES.find((s) => s.id === selectedId) ?? SEAFOOD_INTEL_SPECIES[0];
  const factor = servingGrams / 100;
  const estCalories = Math.round(species.nutritionPer100gRaw.calories * factor);
  const estProtein = (species.nutritionPer100gRaw.proteinG * factor).toFixed(1);
  const estOmega3 = Math.round(species.nutritionPer100gRaw.omega3Mg * factor);
  const maxSales = Math.max(...REVENUE_SERIES_DEMO.map((d) => d.salesINR));

  return (
    <>
      {/* SECTION 9: Seafood Intelligence (Deep Ocean) */}
      <section id="intelligence" className="bg-[#061526] py-24 lg:py-32 border-t border-white/10">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <Reveal className="lg:col-span-6 space-y-6">
              <Eyebrow>Seafood Intelligence</Eyebrow>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl leading-[1.1]">
                Knowledge that helps customers choose.
              </h2>
              <p className="text-base leading-relaxed text-[#AAB8C5]">
                Explore species in Tamil, English, and scientific taxonomy, along with habitat notes, culinary methods, allergen guidance, and transparent nutrition per 100 g raw edible portion. Seafood is food, not medicine.
              </p>

              <div className="flex flex-wrap gap-2">
                {SEAFOOD_INTEL_SPECIES.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSelectedId(sp.id)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      sp.id === species.id
                        ? "bg-[#29D9F2] text-[#061526]"
                        : "bg-white/8 text-[#AAB8C5] hover:text-white"
                    }`}
                  >
                    {sp.nameTa}
                  </button>
                ))}
              </div>

              <div className="rounded-3xl bg-[#0A2238] p-6 ring-1 ring-white/10 space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#AAB8C5]">Serving weight (raw edible portion)</span>
                  <span className="font-mono font-bold text-[#29D9F2]">{servingGrams} g</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={400}
                  step={25}
                  value={servingGrams}
                  onChange={(e) => setServingGrams(Number(e.target.value))}
                  aria-label="Serving weight in grams"
                  className="w-full accent-[#00C9B7] cursor-pointer"
                />
                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div>
                    <p className="text-[11px] text-[#AAB8C5]">Calories</p>
                    <p className="font-mono text-xl font-bold text-white">{estCalories} kcal</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#AAB8C5]">Protein</p>
                    <p className="font-mono text-xl font-bold text-[#00C9B7]">{estProtein} g</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#AAB8C5]">Omega-3</p>
                    <p className="font-mono text-xl font-bold text-[#29D9F2]">{estOmega3} mg</p>
                  </div>
                </div>
              </div>

              <Link
                href="/seafood-intelligence"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-7 text-sm font-semibold text-[#061526] transition-transform hover:scale-[1.02]"
              >
                Explore seafood intelligence
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>

            <Reveal delay={0.08} className="lg:col-span-6">
              <div className="rounded-3xl bg-[#0A2238] p-6 ring-1 ring-white/12 space-y-4">
                <ThreeSpecimen speciesLabel={species.scientificName} />
                <div>
                  <p className="text-xs font-medium text-[#29D9F2]">{species.nameTa}</p>
                  <h3 className="font-display text-xl font-bold text-white">{species.nameEn}</h3>
                  <p className="text-xs italic text-[#AAB8C5]">{species.scientificName}</p>
                </div>
                <p className="text-xs leading-relaxed text-[#AAB8C5]">{species.tamilRecipe}</p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* SECTION 10: Business Analytics (Crisp White) */}
      <section className="bg-white text-[#061526] py-24 lg:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <Reveal className="lg:col-span-5 space-y-6">
              <Eyebrow tone="light">Business Analytics</Eyebrow>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#061526] sm:text-5xl leading-[1.1]">
                Know what was viewed, and what was actually sold.
              </h2>
              <p className="text-base leading-relaxed text-[#0A2238]/75">
                Product views and customer enquiries are never counted as completed sales. FISHVERSE separates storefront browsing from verified counter and online receipts.
              </p>
              <div className="space-y-3 text-sm font-medium text-[#061526]">
                <div className="flex items-center gap-3">
                  <Eye className="h-4 w-4 text-[#008E82]" />
                  <span>QR scans, species views, and customer enquiries</span>
                </div>
                <div className="flex items-center gap-3">
                  <ShoppingBag className="h-4 w-4 text-[#061526]" />
                  <span>Completed revenue, repeat buyers, and stock movement</span>
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.08} className="lg:col-span-7">
              <div className="rounded-3xl bg-[#F4F8FB] p-6 sm:p-8 ring-1 ring-[#061526]/10">
                <div className="flex items-center justify-between pb-4 border-b border-[#061526]/10">
                  <h3 className="font-display text-base font-bold text-[#061526]">
                    Weekly Sales vs Enquiries
                  </h3>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0A2238]/60">
                    Illustrative sample
                  </span>
                </div>
                <div className="mt-6 grid grid-cols-7 gap-3 items-end h-48">
                  {REVENUE_SERIES_DEMO.map((point) => {
                    const heightPct = Math.round((point.salesINR / maxSales) * 100);
                    return (
                      <div key={point.day} className="flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="font-mono text-[10px] text-[#0A2238]/70">
                          ₹{(point.salesINR / 1000).toFixed(0)}k
                        </span>
                        <div className="w-full max-w-[36px] h-28 rounded-t-xl bg-[#061526]/8 p-0.5 flex items-end">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className="w-full rounded-t-lg bg-gradient-to-t from-[#00C9B7] to-[#29D9F2]"
                          />
                        </div>
                        <span className="text-xs font-semibold text-[#061526]">{point.day}</span>
                        <span className="text-[10px] text-[#008E82]">{point.enquiries} views</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
