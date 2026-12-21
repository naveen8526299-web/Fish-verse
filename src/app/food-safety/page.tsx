"use client";

import { useEffect, useState } from "react";
import { LegalDocumentView } from "@/components/legal/LegalDocumentView";
import { RANKING_PARAMETERS } from "@/lib/legal-data";
import type { MarketplaceShop } from "@/lib/marketplace-types";
import { MapPin, Phone, ShieldCheck, Star } from "lucide-react";
import { buildTelHref, formatIndianPhone } from "@/lib/phone";

export default function FoodSafetyPage() {
  const [shops, setShops] = useState<MarketplaceShop[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/marketplace?catalog=1&limit=50", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.shops)) {
          setShops(
            (d.shops as MarketplaceShop[]).filter(
              (s) => (s.status ?? "active") === "active" && !s.isDemo
            )
          );
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <LegalDocumentView
      docKey="food_safety"
      extraContent={({ lang }) => (
        <div className="space-y-6 pt-4 border-t border-slate-200">
          {/* Active Non-Demo Seller Directory */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-extrabold text-[#031628]">
              {lang === "ta"
                ? "செயல்படும் மீன் கடைகளின் வெளிப்படை விவரங்கள்"
                : "Active Partner Shop Disclosures"}
            </h2>
            {loading ? (
              <p className="text-xs text-slate-500">Loading active partner shops...</p>
            ) : shops.length === 0 ? (
              <p className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-600 ring-1 ring-slate-200">
                No active partner shops listed yet.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {shops.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-sm font-extrabold text-[#031628]">
                        {s.name}
                      </h3>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 shrink-0">
                        <Star className="h-3 w-3 fill-emerald-700" /> {s.rating}
                      </span>
                    </div>
                    <p className="flex items-start gap-1.5 text-slate-700">
                      <MapPin className="h-3.5 w-3.5 text-[#FC8019] shrink-0 mt-0.5" />
                      <span>{s.address}</span>
                    </p>
                    <p className="flex items-center gap-1.5 text-slate-700">
                      <Phone className="h-3.5 w-3.5 text-[#031628] shrink-0" />
                      <a
                        href={buildTelHref(s.customerCarePhone || s.phone)}
                        className="font-bold text-[#031628] underline"
                      >
                        {formatIndianPhone(s.customerCarePhone || s.phone)}
                      </a>
                      {s.customerCareHours && (
                        <span className="text-[10px] text-slate-500">({s.customerCareHours})</span>
                      )}
                    </p>
                    <p className="flex items-center gap-1.5 font-semibold text-slate-700">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      {s.fssaiNumber
                        ? `FSSAI: ${s.fssaiNumber}`
                        : lang === "ta"
                        ? "FSSAI: கடை சரிபார்ப்பு நடைபெறுகிறது"
                        : "FSSAI: Pending / Provided directly by shop"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Origin: {s.specialistType === "dam" ? "Freshwater / Dam Catch" : s.specialistType === "sea" ? "Coastal Sea Catch" : "Dam & Sea Catch"} · Best consumed chilled same day.
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Ranking Transparency */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-extrabold text-[#031628]">
              {lang === "ta"
                ? "தரவரிசை அளவுகோல்கள் (முக்கியத்துவ வரிசையில்)"
                : "Shop & Listing Ranking Parameters (Descending Significance)"}
            </h2>
            <div className="space-y-2">
              {RANKING_PARAMETERS.map((p) => (
                <div
                  key={p.rank}
                  className="flex items-start gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-slate-200"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#031628] text-xs font-extrabold text-white">
                    {p.rank}
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-[#031628]">
                      {lang === "ta" ? p.titleTa : p.titleEn}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {lang === "ta" ? p.descTa : p.descEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-600 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200 font-semibold">
              {lang === "ta"
                ? "எதிர்காலத்தில் எந்தவொரு கடையும் கட்டண விளம்பரத்தில் இடம்பெற்றால் அது 'Sponsored' என்று தெளிவாகக் குறிக்கப்படும்."
                : "Sponsored Disclosure: Any future paid or promoted shop listing on FissoFish will always carry a prominent 'Sponsored' badge."}
            </p>
          </div>
        </div>
      )}
    />
  );
}
