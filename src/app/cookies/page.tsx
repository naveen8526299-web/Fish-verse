"use client";

import { useEffect, useState } from "react";
import { LegalDocumentView } from "@/components/legal/LegalDocumentView";
import { COOKIE_INVENTORY } from "@/lib/legal-data";
import {
  CONSENT_CHANGED_EVENT,
  getSavedCookiePrefs,
  saveCookiePreferences,
} from "@/lib/legal-consent";
import { toast } from "sonner";

export default function CookiesPage() {
  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const sync = () => {
      const p = getSavedCookiePrefs();
      if (p) {
        setFunctional(p.categories.functional);
        setAnalytics(p.categories.analytics);
        setMarketing(p.categories.marketing);
      }
    };
    sync();
    window.addEventListener(CONSENT_CHANGED_EVENT, sync);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, sync);
  }, []);

  return (
    <LegalDocumentView
      docKey="cookies"
      extraContent={({ lang }) => {
        const save = async (next: { functional: boolean; analytics: boolean; marketing: boolean }) => {
          setSaving(true);
          try {
            await saveCookiePreferences({
              ...next,
              language: lang,
              source: "cookie_settings",
            });
            setFunctional(next.functional);
            setAnalytics(next.analytics);
            setMarketing(next.marketing);
            toast.success(lang === "ta" ? "குக்கீ தேர்வுகள் சேமிக்கப்பட்டன." : "Cookie preferences updated!");
          } finally {
            setSaving(false);
          }
        };

        return (
          <div className="space-y-6 pt-4 border-t border-slate-200">
            <div className="space-y-3">
              <h2 className="font-display text-lg font-extrabold text-[#031628]">
                {lang === "ta" ? "நேரடி குக்கீ அமைப்புகள்" : "Manage Live Cookie Categories"}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 flex justify-between gap-3">
                  <div>
                    <p className="text-sm font-extrabold text-[#031628]">
                      {lang === "ta" ? "அத்தியாவசியமானவை" : "Strictly Necessary"}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Auth session, basket state, location pin &amp; security.
                    </p>
                  </div>
                  <span className="h-fit rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800">
                    LOCKED ON
                  </span>
                </div>

                {[
                  {
                    key: "functional",
                    label: lang === "ta" ? "செயல்பாட்டு விருப்பங்கள்" : "Functional Preferences",
                    desc: lang === "ta" ? "மொழி தேர்வு மற்றும் சமீபத்திய தேடல்கள்." : "Saved language (EN/TA) and recent searches.",
                    val: functional,
                    set: setFunctional,
                  },
                  {
                    key: "analytics",
                    label: lang === "ta" ? "பகுப்பாய்வு & செயல்திறன்" : "Analytics & Performance",
                    desc: lang === "ta" ? "அநாமதேய பிழை/வேக அறிக்கை." : "Anonymous traffic & error telemetry (OFF by default).",
                    val: analytics,
                    set: setAnalytics,
                  },
                  {
                    key: "marketing",
                    label: lang === "ta" ? "சந்தைப்படுத்தல்" : "Marketing & Promotions",
                    desc: lang === "ta" ? "விளம்பர ஆதாரக் கண்காணிப்பு." : "Campaign attribution (OFF by default).",
                    val: marketing,
                    set: setMarketing,
                  },
                ].map((c) => (
                  <label
                    key={c.key}
                    className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 flex justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-extrabold text-[#031628]">{c.label}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{c.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={c.val}
                      onChange={(e) => c.set(e.target.checked)}
                      className="h-5 w-5 accent-[#031628] mt-1 shrink-0"
                    />
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void save({ functional: false, analytics: false, marketing: false })}
                  className="min-h-[44px] rounded-2xl bg-[#031628] text-white text-xs sm:text-sm font-extrabold cursor-pointer hover:bg-slate-800"
                >
                  {lang === "ta" ? "தேவையற்றதை நிராகரி" : "Reject Non-Essential"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void save({ functional, analytics, marketing })}
                  className="min-h-[44px] rounded-2xl bg-white text-[#031628] ring-2 ring-[#031628] text-xs sm:text-sm font-extrabold cursor-pointer hover:bg-slate-50"
                >
                  {lang === "ta" ? "தேர்வுகளைச் சேமி" : "Save Preferences"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void save({ functional: true, analytics: true, marketing: true })}
                  className="min-h-[44px] rounded-2xl bg-[#031628] text-white text-xs sm:text-sm font-extrabold cursor-pointer hover:bg-slate-800"
                >
                  {lang === "ta" ? "அனைத்தையும் ஏற்றுக்கொள்" : "Accept All"}
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-lg font-extrabold text-[#031628]">
                {lang === "ta" ? "குக்கீ மற்றும் localStorage பட்டியல்" : "Live Cookie & localStorage Inventory"}
              </h2>
              <div className="overflow-x-auto rounded-2xl ring-1 ring-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[#031628] font-extrabold border-b border-slate-200">
                    <tr>
                      <th className="p-3">Key / Cookie</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Provider</th>
                      <th className="p-3">Purpose</th>
                      <th className="p-3">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {COOKIE_INVENTORY.map((item) => (
                      <tr key={item.name}>
                        <td className="p-3 font-mono font-bold text-[#031628] whitespace-nowrap">{item.name}</td>
                        <td className="p-3 capitalize font-bold text-slate-600">{item.category}</td>
                        <td className="p-3 text-slate-600">{item.provider}</td>
                        <td className="p-3 text-slate-700">{lang === "ta" ? item.purposeTa : item.purposeEn}</td>
                        <td className="p-3 text-slate-600 whitespace-nowrap">{item.duration}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      }}
    />
  );
}
