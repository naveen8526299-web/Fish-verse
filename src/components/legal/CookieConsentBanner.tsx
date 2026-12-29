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
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 inset-x-0 md:left-auto md:right-4 z-50 px-2.5 sm:px-4 md:px-0 md:w-[400px] md:max-w-[calc(100vw-2rem)] pointer-events-none"
    >
      <div className="mx-auto md:mx-0 max-w-lg pointer-events-auto rounded-2xl bg-white text-[#0F2942] shadow-2xl ring-1 ring-[#031628]/20 p-3 sm:p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <span className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#031628] text-white">
              <Cookie className="h-4 w-4 text-[#FC8019]" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-xs sm:text-sm font-extrabold text-[#031628]">
                {lang === "ta"
                  ? "குக்கீ & தனியுரிமை தேர்வுகள்"
                  : "Privacy & Cookie Choices"}
              </h2>
              <p className="text-xs text-[#1D3B3E] mt-0.5 leading-snug">
                {manageOpen
                  ? lang === "ta"
                    ? "கீழே உள்ள விருப்பக் குக்கீகளைத் தேர்வு செய்யவும்."
                    : "Choose which optional cookies you allow below."
                  : lang === "ta"
                  ? "அத்தியாவசிய குக்கீகள் மட்டுமே ON. மற்றவை உங்கள் விருப்பப்படி."
                  : "Only necessary cookies are ON. Others stay OFF until you choose."}{" "}
                <Link href="/cookies" className="font-bold text-[#031628] underline">
                  {lang === "ta" ? "கொள்கை" : "Policy"}
                </Link>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "ta" : "en")}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-slate-100 px-3 text-xs font-bold text-[#031628] hover:bg-slate-200 cursor-pointer"
              aria-label={
                lang === "en"
                  ? "தமிழ் — Switch Cookie Banner Language to Tamil"
                  : "EN — Switch Cookie Banner Language to English"
              }
            >
              <Languages className="h-3.5 w-3.5" />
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
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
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
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                  {lang === "ta" ? "மிக அத்தியாவசியமானவை" : "Strictly Necessary"}
                </p>
                <p className="text-xs text-[#1D3B3E] mt-0.5">
                  {lang === "ta"
                    ? "உள்நுழைவு, கூடை, இருப்பிடம் & பாதுகாப்பு."
                    : "Auth session, basket state, location pin & security."}
                </p>
              </div>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-extrabold text-emerald-900 shrink-0">
                {lang === "ta" ? "கட்டாயம்" : "LOCKED ON"}
              </span>
            </div>

            {/* Functional */}
            <label className="rounded-2xl bg-white p-3 ring-1 ring-slate-200 flex items-start justify-between gap-2 cursor-pointer">
              <div>
                <p className="text-xs font-extrabold text-[#031628]">
                  {lang === "ta" ? "செயல்பாட்டு விருப்பங்கள்" : "Functional Preferences"}
                </p>
                <p className="text-xs text-[#1D3B3E] mt-0.5">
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
                <p className="text-xs text-[#1D3B3E] mt-0.5">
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
                <p className="text-xs text-[#1D3B3E] mt-0.5">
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

        {/* Equal-prominence buttons — compact 3-column row even on mobile */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void commit(
                { functional: false, analytics: false, marketing: false },
                manageOpen ? "cookie_settings" : "cookie_banner"
              )
            }
            className="min-h-[44px] rounded-xl sm:rounded-2xl bg-[#031628] px-2 sm:px-4 py-1.5 text-xs font-extrabold text-white ring-1 ring-[#031628] hover:bg-slate-800 cursor-pointer disabled:opacity-60"
          >
            {lang === "ta" ? "நிராகரி" : "Reject"}
          </button>

          {manageOpen ? (
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void commit({ functional, analytics, marketing }, "cookie_settings")
              }
              className="min-h-[44px] rounded-xl sm:rounded-2xl bg-white px-2 sm:px-4 py-1.5 text-xs font-extrabold text-[#031628] ring-2 ring-[#031628] hover:bg-slate-50 cursor-pointer disabled:opacity-60"
            >
              {lang === "ta" ? "சேமி" : "Save"}
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => setManageOpen(true)}
              className="min-h-[44px] rounded-xl sm:rounded-2xl bg-white px-2 sm:px-4 py-1.5 text-xs font-extrabold text-[#031628] ring-2 ring-[#031628] hover:bg-slate-50 cursor-pointer disabled:opacity-60"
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
            className="min-h-[44px] rounded-xl sm:rounded-2xl bg-[#031628] px-2 sm:px-4 py-1.5 text-xs font-extrabold text-white ring-1 ring-[#031628] hover:bg-slate-800 cursor-pointer disabled:opacity-60"
          >
            {lang === "ta" ? "ஏற்றுக்கொள்" : "Accept All"}
          </button>
        </div>
      </div>
    </div>
  );
}
