"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, Languages, Printer, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  getDefaultLegalDocument,
  LEGAL_COMPLIANCE_DEFAULTS,
  type LegalComplianceSettings,
  type LegalDocKey,
  type LegalLang,
} from "@/lib/legal-data";
import { LegalFooterBar } from "./LegalFooterBar";

export function LegalDocumentView({
  docKey,
  initialSettings,
  initialVersion = "1.0.0",
  extraContent,
}: {
  docKey: LegalDocKey;
  initialSettings?: LegalComplianceSettings;
  initialVersion?: string;
  extraContent?: (ctx: { lang: LegalLang; settings: LegalComplianceSettings }) => React.ReactNode;
}) {
  const [lang, setLang] = useState<LegalLang>("en");
  const [settings, setSettings] = useState<LegalComplianceSettings>(
    initialSettings || LEGAL_COMPLIANCE_DEFAULTS
  );
  const [version, setVersion] = useState(initialVersion);
  const [publishedDoc, setPublishedDoc] = useState<{
    title?: string;
    plainSummary?: string[];
    contentMd?: string;
    effectiveDate?: string;
    version?: string;
  } | null>(null);
  const [publishedDocsMap, setPublishedDocsMap] = useState<
    Record<
      string,
      {
        title?: string;
        plainSummary?: string[];
        contentMd?: string;
        effectiveDate?: string;
        version?: string;
      }
    >
  >({});

  useEffect(() => {
    fetch("/api/legal/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) setSettings(d.settings);
        if (d?.versions?.[docKey]) setVersion(d.versions[docKey]);
        if (d?.documents) setPublishedDocsMap(d.documents);
      })
      .catch(() => {});
  }, [docKey]);

  useEffect(() => {
    setPublishedDoc(publishedDocsMap[`${docKey}:${lang}`] || null);
  }, [publishedDocsMap, docKey, lang]);

  const fallbackDoc = getDefaultLegalDocument(docKey, lang, settings);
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

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2942] px-4 py-8 sm:py-10">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-white px-4 text-sm font-bold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            {lang === "ta" ? "FissoFish முகப்பு" : "Back to FissoFish"}
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "ta" : "en")}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#031628] px-4 text-sm font-extrabold text-white cursor-pointer hover:bg-slate-800"
            >
              <Languages className="h-4 w-4 text-[#FC8019]" />
              {lang === "en" ? "தமிழ்" : "English"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white px-3.5 text-xs font-bold text-[#031628] ring-1 ring-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-4 w-4" /> PDF
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href);
                toast.success("Link copied!");
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white px-3.5 text-xs font-bold text-[#031628] ring-1 ring-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <Copy className="h-4 w-4" /> Copy
            </button>
          </div>
        </div>

        <article className="rounded-3xl bg-white p-6 sm:p-10 ring-1 ring-slate-200 shadow-xs space-y-6 leading-relaxed">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#031628] text-white">
                <ShieldCheck className="h-6 w-6 text-[#10B981]" />
              </span>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#031628]">
                  {doc.title}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Version <strong>{version}</strong> • Effective {doc.effectiveDate} • Operated by{" "}
                  <strong>{settings.legalEntityName}</strong>
                </p>
              </div>
            </div>
            {/* Hide optional licenses unless genuinely populated */}
            <div className="flex flex-wrap gap-1.5">
              {settings.platformFssaiNo && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800 ring-1 ring-emerald-200">
                  FSSAI: {settings.platformFssaiNo}
                </span>
              )}
              {settings.platformGstin && (
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-extrabold text-blue-800 ring-1 ring-blue-200">
                  GSTIN: {settings.platformGstin}
                </span>
              )}
              {settings.platformCin && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-700 ring-1 ring-slate-200">
                  CIN: {settings.platformCin}
                </span>
              )}
            </div>
          </div>

          {/* 5 Plain-Language Key Points */}
          <div className="rounded-2xl bg-emerald-50 p-4 sm:p-5 ring-1 ring-emerald-200 space-y-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
              {lang === "ta" ? "முக்கிய 5 குறிப்புகள்" : "5 Plain-Language Key Takeaways"}
            </h2>
            <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm font-semibold text-emerald-950">
              {doc.plainSummary.map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
          </div>

          {/* Sections */}
          <div className="space-y-5">
            {doc.sections.map((sec) => (
              <section key={sec.id} className="space-y-2">
                <h2 className="font-display text-lg font-extrabold text-[#031628]">
                  {sec.heading}
                </h2>
                {sec.body.map((para, i) => (
                  <p key={i} className="text-sm text-slate-700 leading-relaxed">
                    {para}
                  </p>
                ))}
              </section>
            ))}
          </div>

          {extraContent && extraContent({ lang, settings })}

          {/* Operator & Grievance Officer Footer Box */}
          <div className="rounded-2xl bg-[#031628] text-white p-5 text-xs space-y-1">
            <p className="font-display text-sm font-extrabold text-white">
              {settings.legalEntityName} · {settings.platformName}
            </p>
            <p className="text-slate-300">{settings.registeredOfficeAddress}</p>
            <p className="text-slate-300">
              {settings.grievanceOfficerDesignation}: <strong>{settings.grievanceOfficerName}</strong> ·{" "}
              <a href={`mailto:${settings.grievanceOfficerEmail}`} className="text-cyan-300 underline">
                {settings.grievanceOfficerEmail}
              </a>
              {settings.grievanceOfficerPhone ? ` · ${settings.grievanceOfficerPhone}` : ""}
            </p>
          </div>

          <LegalFooterBar lang={lang} theme="light" />
        </article>
      </div>
    </div>
  );
}
