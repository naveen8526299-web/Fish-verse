"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Cookie, Languages, ShieldCheck, X } from "lucide-react";
import {
  getSavedCookiePrefs,
  OPEN_COOKIE_MODAL_EVENT,
  saveCookiePreferences,
} from "@/lib/legal-consent";
import type { LegalLang } from "@/lib/legal-data";
import { toast } from "sonner";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [lang, setLang] = useState<LegalLang>("en");
  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const saved = getSavedCookiePrefs();
    if (!saved || !saved.decided) {
      setVisible(true);
    } else {
      setFunctional(saved.categories.functional);
      setAnalytics(saved.categories.analytics);
      setMarketing(saved.categories.marketing);
      setLang(saved.language);
    }

    const onOpen = () => {
      const cur = getSavedCookiePrefs();
      if (cur) {
        setFunctional(cur.categories.functional);
        setAnalytics(cur.categories.analytics);
        setMarketing(cur.categories.marketing);
        setLang(cur.language);
      }
      setManageOpen(true);
      setVisible(true);
    };

    window.addEventListener(OPEN_COOKIE_MODAL_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_COOKIE_MODAL_EVENT, onOpen);
  }, []);

  const commit = async (
    next: { functional: boolean; analytics: boolean; marketing: boolean },
    source: "cookie_banner" | "cookie_settings"
  ) => {
    setSaving(true);
    try {
      await saveCookiePreferences({
        ...next,
        language: lang,
        source,
      });
      setFunctional(next.functional);
      setAnalytics(next.analytics);
      setMarketing(next.marketing);
      setManageOpen(false);
      setVisible(false);
      toast.success(
        lang === "ta"
          ? "உங்கள் குக்கீ விருப்பத்தேர்வுகள் சேமிக்கப்பட்டன."
          : "Your cookie preferences have been saved."
      );
    } finally {
      setSaving(false);
    }
  };

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label={lang === "ta" ? "குக்கீ ஒப்புதல்" : "Cookie Consent"}
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-3 inset-x-0 md:left-auto md:right-3 z-30 px-2.5 sm:px-3 md:px-0 md:w-[440px] md:max-w-[calc(100vw-1.5rem)] pointer-events-none"
    >
      <div className="mx-auto md:mx-0 max-w-lg pointer-events-auto rounded-2xl bg-[#14283F]/96 text-white shadow-xl ring-1 ring-white/15 px-3 py-2 sm:px-3.5 sm:py-2.5 space-y-2 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Cookie className="h-4 w-4 text-[#F36A21] shrink-0" />
            <p className="text-[11px] sm:text-xs text-slate-100 leading-snug truncate sm:whitespace-normal">
              {manageOpen
                ? lang === "ta"
                  ? "கீழே உள்ள விருப்பக் குக்கீகளைத் தேர்வு செய்யவும்."
                  : "Choose which optional cookies you allow below."
                : lang === "ta"
                ? "அத்தியாவசிய குக்கீகள் மட்டுமே ON."
                : "Essential cookies only until you choose."}{" "}
              <Link href="/cookies" className="font-bold text-[#FDBA74] underline">
                {lang === "ta" ? "கொள்கை" : "Policy"}
              </Link>
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "ta" : "en")}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-white/10 px-2 text-[11px] font-bold text-white hover:bg-white/20 cursor-pointer"
              aria-label="Switch Cookie Banner Language"
            >
              <Languages className="h-3 w-3" />
              {lang === "en" ? "தமிழ்" : "EN"}
            </button>
            {manageOpen && (
              <button
                type="button"
                onClick={() => {
                  setManageOpen(false);
                  if (getSavedCookiePrefs()?.decided) setVisible(false);
                }}
                aria-label="Close preferences"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {manageOpen && (
          <div className="grid gap-2.5 sm:grid-cols-2 pt-2 border-t border-slate-100">
            {/* Strictly Necessary (LOCKED ON) */}
            <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200 flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-[#031628] flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  {lang === "ta" ? "மிக அத்தியாவசியமானவை" : "Strictly Necessary"}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {lang === "ta"
                    ? "உள்நுழைவு, கூடை, இருப்பிடம் & பாதுகாப்பு."
                    : "Auth session, basket state, location pin & security."}
                </p>
              </div>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 shrink-0">
                {lang === "ta" ? "கட்டாயம்" : "LOCKED ON"}
              </span>
            </div>

            {/* Functional */}
            <label className="rounded-2xl bg-white p-3 ring-1 ring-slate-200 flex items-start justify-between gap-2 cursor-pointer">
              <div>
                <p className="text-xs font-extrabold text-[#031628]">
                  {lang === "ta" ? "செயல்பாட்டு விருப்பங்கள்" : "Functional Preferences"}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {lang === "ta"
                    ? "மொழி தேர்வு மற்றும் சமீபத்திய தேடல்கள்."
                    : "Saved language (EN/TA) and recent fish searches."}
                </p>
              </div>
              <input
                type="checkbox"
                checked={functional}
                onChange={(e) => setFunctional(e.target.checked)}
                className="h-5 w-5 accent-[#031628] mt-0.5 shrink-0"
              />
            </label>

            {/* Analytics */}
            <label className="rounded-2xl bg-white p-3 ring-1 ring-slate-200 flex items-start justify-between gap-2 cursor-pointer">
              <div>
                <p className="text-xs font-extrabold text-[#031628]">
                  {lang === "ta" ? "பகுப்பாய்வு & செயல்திறன்" : "Analytics & Performance"}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {lang === "ta"
                    ? "அநாமதேய போக்குவரத்து & பிழை அறிக்கை."
                    : "Anonymous traffic and error telemetry."}
                </p>
              </div>
              <input
                type="checkbox"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
                className="h-5 w-5 accent-[#031628] mt-0.5 shrink-0"
              />
            </label>

            {/* Marketing */}
            <label className="rounded-2xl bg-white p-3 ring-1 ring-slate-200 flex items-start justify-between gap-2 cursor-pointer">
              <div>
                <p className="text-xs font-extrabold text-[#031628]">
                  {lang === "ta" ? "சந்தைப்படுத்தல் & சலுகைகள்" : "Marketing & Promotions"}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {lang === "ta"
                    ? "விளம்பர ஆதாரம் மற்றும் சிறப்பு சலுகைகள்."
                    : "Optional campaign attribution (never sold)."}
                </p>
              </div>
              <input
                type="checkbox"
                checked={marketing}
                onChange={(e) => setMarketing(e.target.checked)}
                className="h-5 w-5 accent-[#031628] mt-0.5 shrink-0"
              />
            </label>
          </div>
        )}

        {/* Compact 3-button row */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void commit(
                { functional: false, analytics: false, marketing: false },
                manageOpen ? "cookie_settings" : "cookie_banner"
              )
            }
            className="min-h-[36px] rounded-xl bg-white/10 px-2 py-1 text-[11px] font-bold text-white ring-1 ring-white/20 hover:bg-white/20 cursor-pointer disabled:opacity-60"
          >
            {lang === "ta" ? "நிராகரி" : "Essential"}
          </button>

          {manageOpen ? (
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void commit({ functional, analytics, marketing }, "cookie_settings")
              }
              className="min-h-[36px] rounded-xl bg-white px-2 py-1 text-[11px] font-extrabold text-[#14283F] hover:bg-slate-100 cursor-pointer disabled:opacity-60"
            >
              {lang === "ta" ? "சேமி" : "Save"}
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => setManageOpen(true)}
              className="min-h-[36px] rounded-xl bg-white/10 px-2 py-1 text-[11px] font-bold text-white ring-1 ring-white/20 hover:bg-white/20 cursor-pointer disabled:opacity-60"
            >
              {lang === "ta" ? "நிர்வகி" : "Manage"}
            </button>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void commit(
                { functional: true, analytics: true, marketing: true },
                manageOpen ? "cookie_settings" : "cookie_banner"
              )
            }
            className="min-h-[36px] rounded-xl bg-[#F36A21] px-2 py-1 text-[11px] font-extrabold text-white hover:bg-[#D95614] cursor-pointer disabled:opacity-60"
          >
            {lang === "ta" ? "ஏற்றுக்கொள்" : "Accept"}
          </button>
        </div>
      </div>
    </div>
  );
}
