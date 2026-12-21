"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Languages,
  Printer,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getDefaultLegalDocument,
  LEGAL_COMPLIANCE_DEFAULTS,
  type LegalComplianceSettings,
  type LegalDocKey,
  type LegalLang,
} from "@/lib/legal-data";
import { getOrCreateDeviceId, logSingleConsent } from "@/lib/legal-consent";

export function PolicyReaderModal({
  open,
  docKey,
  mode = "customer",
  version = "1.0.0",
  initialLang = "en",
  shopId,
  onClose,
  onAccepted,
}: {
  open: boolean;
  docKey: LegalDocKey;
  mode?: "customer" | "partner";
  version?: string;
  initialLang?: LegalLang;
  shopId?: string;
  onClose: () => void;
  onAccepted: (receipt: {
    version: string;
    language: LegalLang;
    age18Confirmed: boolean;
    marketingOptIn: boolean;
  }) => void;
}) {
  const [lang, setLang] = useState<LegalLang>(initialLang);
  const [settings, setSettings] = useState<LegalComplianceSettings>(LEGAL_COMPLIANCE_DEFAULTS);
  const [scrollPct, setScrollPct] = useState(0);
  const [scrollCompleted, setScrollCompleted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [agreeChecked, setAgreeChecked] = useState(false);
  const [age18Checked, setAge18Checked] = useState(false);
  const [fssaiChecked, setFssaiChecked] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [publishedDocsMap, setPublishedDocsMap] = useState<
    Record<string, { title?: string; plainSummary?: string[]; contentMd?: string; effectiveDate?: string }>
  >({});

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const startMsRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!open) return;
    startMsRef.current = Date.now();
    setScrollPct(0);
    setScrollCompleted(false);
    setElapsedSeconds(0);
    setAgreeChecked(false);
    setAge18Checked(false);
    setFssaiChecked(false);
    setMarketingOptIn(false);

    fetch("/api/legal/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) setSettings(d.settings);
        if (d?.documents) setPublishedDocsMap(d.documents);
      })
      .catch(() => {});

    const timer = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startMsRef.current) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [open, docKey]);

  const fallbackDoc = getDefaultLegalDocument(docKey, lang, settings);
  const publishedDoc = publishedDocsMap[`${docKey}:${lang}`];
  const doc =
    publishedDoc && publishedDoc.contentMd && publishedDoc.contentMd.trim().length > 0
      ? {
          title: publishedDoc.title || fallbackDoc.title,
          effectiveDate: publishedDoc.effectiveDate || fallbackDoc.effectiveDate,
          plainSummary:
            publishedDoc.plainSummary && publishedDoc.plainSummary.length > 0
              ? publishedDoc.plainSummary
              : fallbackDoc.plainSummary,
          sections: [
            {
              id: "published-content",
              heading: publishedDoc.title || fallbackDoc.title,
              body: publishedDoc.contentMd
                .split(/\n{2,}/)
                .map((p) => p.trim())
                .filter(Boolean),
            },
          ],
        }
      : fallbackDoc;

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    if (max <= 10) {
      setScrollPct(100);
      setScrollCompleted(true);
      return;
    }
    const pct = Math.min(100, Math.round((el.scrollTop / max) * 100));
    setScrollPct((prev) => Math.max(prev, pct));
    if (pct >= 95) setScrollCompleted(true);
  };

  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => checkScroll(), 200);
    return () => clearTimeout(id);
  }, [open, lang]);

  if (!open) return null;

  const canConfirm =
    scrollCompleted &&
    agreeChecked &&
    (mode === "partner" ? fssaiChecked : true);

  const handleJumpToEnd = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setScrollPct(100);
    setScrollCompleted(true);
  };

  const handleSubmit = async () => {
    if (!canConfirm) {
      toast.error(
        lang === "ta"
          ? "தயவுசெய்து இறுதிவரை படித்து உறுதிப்படுத்தல் பெட்டியை டிக் செய்யவும்."
          : "Please scroll to the end and tick the required confirmation checkbox."
      );
      return;
    }
    setSubmitting(true);
    try {
      const guestSessionId = getOrCreateDeviceId();
      const duration = Math.max(1, Math.floor((Date.now() - startMsRef.current) / 1000));
      const res = await fetch("/api/legal/acceptance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docKey,
          version,
          language: lang,
          readScrollCompleted: true,
          readDurationSeconds: duration,
          checkboxConfirmed: true,
          age18Confirmed: mode === "customer" ? age18Checked : true,
          guestSessionId,
          shopId,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || "Could not record policy acceptance.");
        return;
      }

      if (mode === "customer" && marketingOptIn) {
        await logSingleConsent({
          consentType: "marketing_whatsapp",
          granted: true,
          language: lang,
          source: "checkout",
          policyVersion: version,
        });
      }

      onAccepted({
        version,
        language: lang,
        age18Confirmed: mode === "customer" ? age18Checked : true,
        marketingOptIn,
      });
      toast.success(
        lang === "ta" ? "விதிமுறை ஏற்பு பதிவு செய்யப்பட்டது." : "Policy acceptance recorded securely."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#031628]/80 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-3xl rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#031628] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-extrabold truncate flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#10B981] shrink-0" />
              {doc.title} (v{version})
            </h2>
            <p className="text-[11px] text-slate-300">
              {settings.legalEntityName} · Reading progress: {scrollPct}% ({elapsedSeconds}s)
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "ta" : "en")}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
            >
              <Languages className="h-3.5 w-3.5" />
              {lang === "en" ? "தமிழ்" : "EN"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print or Save PDF"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/${docKey === "partner_terms" ? "partner-terms" : docKey}`;
                navigator.clipboard?.writeText(url);
                toast.success("Policy link copied!");
              }}
              aria-label="Copy policy link"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <Copy className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close policy reader"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full bg-slate-200">
          <div
            className={`h-full transition-all duration-200 ${scrollCompleted ? "bg-[#10B981]" : "bg-[#FC8019]"}`}
            style={{ width: `${scrollPct}%` }}
          />
        </div>

        {/* Scrollable Content */}
        <div
          ref={scrollRef}
          onScroll={checkScroll}
          className="flex-1 overflow-y-auto p-5 space-y-5 text-sm leading-relaxed text-slate-700"
        >
          {/* Plain-Language Summary */}
          <div className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
                {lang === "ta" ? "முக்கிய 5 குறிப்புகள் (சுருக்கம்)" : "5 Plain-Language Key Points"}
              </p>
              <button
                type="button"
                onClick={handleJumpToEnd}
                className="text-[11px] font-bold text-[#031628] underline cursor-pointer"
              >
                {lang === "ta" ? "இறுதிக்குச் செல் ↓" : "Jump to End ↓"}
              </button>
            </div>
            <ul className="space-y-1.5 text-xs font-semibold text-emerald-950 list-disc pl-4">
              {doc.plainSummary.map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
          </div>

          {/* Table of Contents */}
          <div className="flex flex-wrap gap-1.5">
            {doc.sections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  scrollRef.current?.querySelector(`#sec-${sec.id}`)?.scrollIntoView({ behavior: "smooth" });
                }}
                className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-[#031628] hover:bg-slate-200 cursor-pointer"
              >
                {sec.heading}
              </button>
            ))}
          </div>

          {/* Sections */}
          {doc.sections.map((sec) => (
            <section key={sec.id} id={`sec-${sec.id}`} className="space-y-2 scroll-mt-4">
              <h3 className="font-display text-base font-extrabold text-[#031628]">
                {sec.heading}
              </h3>
              {sec.body.map((p, idx) => (
                <p key={idx} className="text-xs sm:text-sm text-slate-700">
                  {p}
                </p>
              ))}
            </section>
          ))}

          <div className="rounded-2xl bg-slate-50 p-3 text-[11px] text-slate-500 border border-slate-200">
            {lang === "ta"
              ? "நீங்கள் ஆவணத்தின் இறுதியை அடைந்துவிட்டீர்கள். இப்போது கீழே உள்ள பெட்டிகளைத் தேர்வு செய்யலாம்."
              : "You have reached the end of this policy document. You may now confirm your choices below."}
          </div>
        </div>

        {/* Unchecked Affirmative Consent Footer */}
        <div className="border-t border-slate-200 bg-slate-50 p-4 space-y-2.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {!scrollCompleted && (
            <p className="text-[11px] font-bold text-amber-800">
              {lang === "ta"
                ? `உறுதிப்படுத்த கீழே இறுதிவரை ஸ்க்ரோல் செய்யவும் (${scrollPct}% / 100%).`
                : `Scroll to the end of the policy to unlock the checkbox (${scrollPct}% / 100%).`}
            </p>
          )}

          <label
            className={`flex items-start gap-2.5 text-xs font-bold ${
              scrollCompleted ? "text-[#031628] cursor-pointer" : "text-slate-600 cursor-not-allowed"
            }`}
          >
            <input
              type="checkbox"
              disabled={!scrollCompleted}
              checked={agreeChecked}
              onChange={(e) => setAgreeChecked(e.target.checked)}
              className="mt-0.5 h-5 w-5 accent-[#10B981] shrink-0"
            />
            <span>
              {mode === "partner"
                ? lang === "ta"
                  ? `நான் FissoFish Partner ஒப்பந்தம் (v${version}), சுகாதார & FSSAI உத்தரவாதம் மற்றும் தனியுரிமைக் கொள்கையைப் படித்து ஏற்றுக்கொள்கிறேன்.`
                  : `I have read and agree to the FissoFish Partner Agreement (v${version}), Seller Hygiene & FSSAI Warranty, and Privacy Policy.`
                : lang === "ta"
                ? `நான் FissoFish விதிமுறைகள் (v${version}) மற்றும் தனியுரிமைக் கொள்கையைப் படித்து ஏற்றுக்கொள்கிறேன்.`
                : `I have read and agree to the FissoFish Terms & Conditions (v${version}) and acknowledge the Privacy Policy (v${version}).`}
            </span>
          </label>

          {mode === "partner" ? (
            <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={fssaiChecked}
                onChange={(e) => setFssaiChecked(e.target.checked)}
                className="mt-0.5 h-5 w-5 accent-[#10B981] shrink-0"
              />
              <span>
                {lang === "ta"
                  ? "எனது கடை உண்மையான செயல்படும் மீன் கடை மற்றும் சரியான உணவு பாதுகாப்பு அனுமதிகளைக் கொண்டுள்ளது என்பதை உறுதிப்படுத்துகிறேன்."
                  : "I confirm my shop holds valid food-safety permissions / accurate shop details and is a real operating fish shop."}
              </span>
            </label>
          ) : (
            <>
              <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={age18Checked}
                  onChange={(e) => setAge18Checked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#031628] shrink-0"
                />
                <span>
                  {lang === "ta"
                    ? "எனக்கு 18 வயது அல்லது அதற்கு மேல் உள்ளது (விருப்பம்). 18 வயதிற்குட்பட்டவர்களுக்கு பெற்றோர் அனுமதி தேவை."
                    : "I confirm I am 18 years or older (optional). If under 18, a parent/lawful guardian must place the order."}
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#FC8019] shrink-0"
                />
                <span>
                  {lang === "ta"
                    ? "(விருப்பம்) காலை மீன் சலுகைகள் மற்றும் தள்ளுபடிகளை WhatsApp/SMS மூலம் அனுப்பவும்."
                    : "(Optional) Send me morning catch offers & discounts on WhatsApp/SMS."}
                </span>
              </label>
            </>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-2xl bg-slate-200 px-4 text-xs sm:text-sm font-bold text-[#031628] cursor-pointer"
            >
              {lang === "ta" ? "ரத்து" : "Cancel"}
            </button>
            <button
              type="button"
              disabled={!canConfirm || submitting}
              onClick={() => void handleSubmit()}
              className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#047857] px-4 text-xs sm:text-sm font-extrabold text-white shadow hover:bg-emerald-800 disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? "Recording..."
                : lang === "ta"
                ? "படித்துவிட்டேன் — உறுதிப்படுத்தவும்"
                : "Confirm & Continue"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
