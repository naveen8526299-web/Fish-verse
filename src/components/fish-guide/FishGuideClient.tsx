"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Volume2 } from "lucide-react";
import type { FishInfoItem } from "@/lib/shopping-assistant";

export function FishGuideClient({ items }: { items: FishInfoItem[] }) {
  const [query, setQuery] = useState("");
  const [bone, setBone] = useState<"all" | "Low" | "Medium" | "High">("all");
  const [cat, setCat] = useState("all");
  const [lang, setLang] = useState<"en" | "ta">("en");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (bone !== "all" && it.bone_level !== bone) return false;
      if (cat !== "all" && it.category !== cat) return false;
      if (!q) return true;
      const hay = [it.name_en, it.name_ta, ...it.aliases, ...it.best_for_dishes].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [items, query, bone, cat]);

  const speak = (item: FishInfoItem) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const text =
      lang === "ta"
        ? `${item.name_ta}. ${item.nutrition_summary_ta} முள் அளவு: ${item.bone_level === "Low" ? "குறைவு" : item.bone_level === "Medium" ? "நடுத்தரம்" : "அதிகம்"}. சுத்தம் செய்த பிறகு கிடைக்கும் எடை ${item.typical_cleaned_yield_pct} சதவீதம்.`
        : `${item.name_en}. ${item.nutrition_summary_en} Bone level: ${item.bone_level}. Best for ${item.best_for_dishes.join(", ")}. Typical cleaned yield is around ${item.typical_cleaned_yield_pct} percent.`;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "ta" ? "ta-IN" : "en-IN";
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white p-4 sm:p-5 ring-1 ring-[#DCE3DD] space-y-3">
        <div className="flex flex-wrap gap-2 items-center justify-between">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#205651]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === "ta" ? "மீன் பெயர் தேடுக (வஞ்சரம், இறால், நண்டு...)" : "Search Vanjaram, Prawns, Crab, Rohu, Tamil name..."}
              className="w-full min-h-[44px] rounded-2xl bg-[#F8F7F2] pl-10 pr-4 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]"
            />
          </div>
          <div role="group" aria-label="Language" className="inline-flex rounded-full bg-[#F8F7F2] p-0.5 ring-1 ring-[#DCE3DD]">
            {(["en", "ta"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`min-h-[38px] rounded-full px-3.5 text-xs font-extrabold cursor-pointer ${
                  lang === l ? "bg-[#102B2E] text-white" : "text-[#102B2E]"
                }`}
              >
                {l === "en" ? "English" : "தமிழ்"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {(["all", "Low", "Medium", "High"] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBone(b)}
              className={`min-h-[36px] rounded-full px-3 font-extrabold cursor-pointer ${
                bone === b ? "bg-[#205651] text-white" : "bg-[#F8F7F2] text-[#102B2E] ring-1 ring-[#DCE3DD]"
              }`}
            >
              {b === "all" ? (lang === "ta" ? "எல்லா முள் அளவும்" : "All Bone Levels") : `${b} Bone`}
            </button>
          ))}
          {[
            { k: "all", lbl: lang === "ta" ? "அனைத்தும்" : "All Types" },
            { k: "sea_fish", lbl: lang === "ta" ? "கடல் மீன்" : "Sea Fish" },
            { k: "dam_fish", lbl: lang === "ta" ? "ஆற்று/அணை மீன்" : "Dam Fish" },
            { k: "prawns", lbl: lang === "ta" ? "இறால்" : "Prawns" },
            { k: "crab", lbl: lang === "ta" ? "நண்டு" : "Crab" },
            { k: "squid", lbl: lang === "ta" ? "கணவாய்" : "Squid" },
          ].map((c) => (
            <button
              key={c.k}
              type="button"
              onClick={() => setCat(c.k)}
              className={`min-h-[36px] rounded-full px-3 font-bold cursor-pointer ${
                cat === c.k ? "bg-[#102B2E] text-white" : "bg-white text-[#102B2E] ring-1 ring-[#DCE3DD]"
              }`}
            >
              {c.lbl}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <article key={item.id} className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD] flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#102B2E]">
                    {lang === "ta" ? item.name_ta : item.name_en}
                  </h2>
                  <p className="text-xs font-bold text-[#205651]">
                    {lang === "ta" ? item.name_en : item.name_ta}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => speak(item)}
                  aria-label={`Listen to ${item.name_en} details`}
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full bg-[#E7EFE9] text-[#205651] hover:bg-[#d7e5dc] cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs text-[#2E4649] leading-relaxed">
                {lang === "ta" ? item.nutrition_summary_ta : item.nutrition_summary_en}
              </p>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                <span className="rounded-full bg-[#F2EAE0] px-2.5 py-0.5 text-[#4E3D28]">
                  {lang === "ta" ? "முள்:" : "Bone:"} {item.bone_level}
                </span>
                <span className="rounded-full bg-[#E7EFE9] px-2.5 py-0.5 text-[#102B2E]">
                  ~{item.typical_cleaned_yield_pct}% {lang === "ta" ? "சுத்த எடை" : "cleaned yield"}
                </span>
              </div>

              <div className="text-[11px] text-[#2E4649] space-y-1 pt-1 border-t border-[#E7EFE9]">
                <p><strong>{lang === "ta" ? "சிறந்த சமையல்:" : "Best for:"}</strong> {item.best_for_dishes.join(", ")}</p>
                <p><strong>{lang === "ta" ? "பரிந்துரை வெட்டு:" : "Recommended cuts:"}</strong> {item.recommended_cuts.join(", ")}</p>
                <p><strong>{lang === "ta" ? "சுத்தம் செய்தல்:" : "Cleaning:"}</strong> {lang === "ta" ? item.cleaning_info_ta : item.cleaning_info_en}</p>
              </div>
            </div>

            <Link
              href={`/search?q=${encodeURIComponent(item.name_en.split("(")[0].trim())}`}
              className="inline-flex min-h-[42px] items-center justify-center rounded-2xl bg-[#205651] px-4 text-xs font-extrabold text-white hover:bg-[#102B2E]"
            >
              {lang === "ta" ? "நேரடி விலை & ஆர்டர் →" : "Check Live Price & Order →"}
            </Link>
          </article>
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-[#2E4649] ring-1 ring-[#DCE3DD]">
          {lang === "ta" ? "பொருந்தும் மீன் வகை கிடைக்கவில்லை." : "No matching species found. Try clearing your filters."}
        </p>
      )}
    </div>
  );
}
