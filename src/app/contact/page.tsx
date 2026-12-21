"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, MapPin, ShieldAlert, Store } from "lucide-react";
import { LEGAL_COMPLIANCE_DEFAULTS, type LegalComplianceSettings } from "@/lib/legal-data";
import { buildTelHref, buildWhatsAppHref, formatIndianPhone } from "@/lib/phone";
import { LegalFooterBar } from "@/components/legal/LegalFooterBar";

export default function ContactPage() {
  const [settings, setSettings] = useState<LegalComplianceSettings>(LEGAL_COMPLIANCE_DEFAULTS);

  useEffect(() => {
    fetch("/api/legal/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) setSettings(d.settings);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2942] px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-white px-4 text-sm font-bold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" /> Back to FissoFish
        </Link>

        <div className="rounded-3xl bg-white p-6 sm:p-10 ring-1 ring-slate-200 shadow-xs space-y-6">
          <div>
            <h1 className="font-display text-3xl font-extrabold text-[#031628]">
              Contact {settings.platformName}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Operated by <strong>{settings.legalEntityName}</strong>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 text-sm">
            <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 space-y-1">
              <p className="flex items-center gap-2 font-extrabold text-[#031628]">
                <MapPin className="h-4 w-4 text-[#FC8019]" /> Service Base
              </p>
              <p className="text-xs text-slate-600">{settings.registeredOfficeAddress}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 space-y-1">
              <p className="flex items-center gap-2 font-extrabold text-[#031628]">
                <Mail className="h-4 w-4 text-emerald-600" /> {settings.grievanceOfficerDesignation}
              </p>
              <p className="text-xs font-bold text-[#031628]">{settings.grievanceOfficerName}</p>
              <a
                href={`mailto:${settings.grievanceOfficerEmail}`}
                className="text-xs text-sky-700 underline"
              >
                {settings.grievanceOfficerEmail}
              </a>
              {settings.platformEscalationPhone && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={buildTelHref(settings.platformEscalationPhone)}
                    className="text-xs font-bold text-[#031628] underline"
                  >
                    {formatIndianPhone(settings.platformEscalationPhone)}
                  </a>
                  <a
                    href={buildWhatsAppHref(
                      settings.platformEscalationWhatsapp || settings.platformEscalationPhone,
                      "Hi FissoFish Support, I need assistance."
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-emerald-700 underline"
                  >
                    WhatsApp
                  </a>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/grievance"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#FC8019] px-5 text-sm font-extrabold text-white shadow hover:bg-[#e8700d]"
            >
              <ShieldAlert className="h-4 w-4" /> Lodge a Complaint / Grievance
            </Link>
            <Link
              href="/partner/"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#031628] px-5 text-sm font-extrabold text-white hover:bg-slate-800"
            >
              <Store className="h-4 w-4 text-[#10B981]" /> Register Your Fish Shop
            </Link>
          </div>

          <LegalFooterBar theme="light" />
        </div>
      </div>
    </div>
  );
}
