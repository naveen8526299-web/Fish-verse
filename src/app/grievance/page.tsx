"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  Languages,
  Mail,
  MapPin,
  Printer,
  Search,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import {
  LEGAL_COMPLIANCE_DEFAULTS,
  type LegalComplianceSettings,
  type LegalLang,
} from "@/lib/legal-data";
import { buildTelHref, buildWhatsAppHref, formatIndianPhone } from "@/lib/phone";
import { LegalFooterBar } from "@/components/legal/LegalFooterBar";

interface CreatedTicket {
  ticketNo: string;
  category: string;
  description: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  orderId?: string;
  status: string;
  createdAt: string;
  ackDueAt: string;
  resolveDueAt: string;
  resolutionSummary?: string | null;
}

const CATEGORIES = [
  { id: "order_issue", en: "Order Issue / Delay", ta: "ஆர்டர் தாமதம் / சிக்கல்" },
  { id: "quality_food_safety", en: "Quality / Food Safety", ta: "தரம் / உணவு பாதுகாப்பு" },
  { id: "weight_mismatch", en: "Weight Mismatch (Gross/Net)", ta: "எடை வித்தியாசம்" },
  { id: "refund_payment", en: "Refund / Payment Issue", ta: "பணம் / ரீஃபண்ட் சிக்கல்" },
  { id: "privacy_data", en: "Privacy / Personal Data (DPDP)", ta: "தனியுரிமை / தரவுப் புகார்" },
  { id: "abuse_review", en: "Abusive Content / Review", ta: "தவறான விமர்சனம்" },
  { id: "seller_dispute", en: "Seller / Shop Dispute", ta: "கடை தொடர்பான புகார்" },
  { id: "other", en: "Other Grievance", ta: "பிற புகார்கள்" },
];

export default function GrievancePage() {
  const [lang, setLang] = useState<LegalLang>("en");
  const [settings, setSettings] = useState<LegalComplianceSettings>(LEGAL_COMPLIANCE_DEFAULTS);

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderId, setOrderId] = useState("");
  const [category, setCategory] = useState("order_issue");
  const [description, setDescription] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<CreatedTicket | null>(null);

  const [lookupTicketNo, setLookupTicketNo] = useState("");
  const [lookupContact, setLookupContact] = useState("");
  const [lookupResult, setLookupResult] = useState<CreatedTicket | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get("category");
    if (cat && CATEGORIES.some((c) => c.id === cat)) setCategory(cat);

    fetch("/api/legal/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) setSettings(d.settings);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/legal/grievance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          orderId,
          category,
          description,
          websiteUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not submit grievance.");
        return;
      }
      setSubmittedTicket(data.ticket);
      toast.success(`Ticket ${data.ticket.ticketNo} created!`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    setLookupBusy(true);
    setLookupResult(null);
    try {
      const res = await fetch(
        `/api/legal/grievance?ticketNo=${encodeURIComponent(lookupTicketNo)}&contact=${encodeURIComponent(lookupContact)}`
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Ticket not found.");
        return;
      }
      setLookupResult(data.ticket);
    } finally {
      setLookupBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2942] px-4 py-8 sm:py-10">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-white px-4 text-sm font-bold text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> Back to FissoFish
          </Link>
          <button
            type="button"
            onClick={() => setLang(lang === "en" ? "ta" : "en")}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#031628] px-4 text-sm font-extrabold text-white cursor-pointer"
          >
            <Languages className="h-4 w-4 text-[#FC8019]" />
            {lang === "en" ? "தமிழ்" : "English"}
          </button>
        </div>

        {/* Grievance Officer Contact Card */}
        <div className="rounded-3xl bg-[#031628] text-white p-6 sm:p-8 shadow-lg space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-8 w-8 text-[#FC8019] shrink-0" />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
                {lang === "ta" ? "புகார் தீர்வு & தொடர்பு" : "Grievance Redressal & Contact Us"}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                {settings.legalEntityName} · Target Acknowledgement: <strong>48 hours</strong> · Target Resolution: <strong>30 days</strong>
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-2xl bg-white/10 p-4 space-y-1">
              <p className="font-bold text-cyan-300 uppercase tracking-wider text-[10px]">
                {settings.grievanceOfficerDesignation}
              </p>
              <p className="text-base font-extrabold">{settings.grievanceOfficerName}</p>
              <p className="flex items-center gap-1.5 text-slate-200">
                <Mail className="h-3.5 w-3.5" />
                <a href={`mailto:${settings.grievanceOfficerEmail}`} className="underline">
                  {settings.grievanceOfficerEmail}
                </a>
              </p>
              {settings.grievanceOfficerPhone && (
                <p className="text-slate-200 flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={buildTelHref(settings.platformEscalationPhone || settings.grievanceOfficerPhone)}
                    className="rounded-lg bg-white/15 px-2.5 py-1 font-bold text-white hover:bg-white/25"
                  >
                    Call {formatIndianPhone(settings.platformEscalationPhone || settings.grievanceOfficerPhone)}
                  </a>
                  <a
                    href={buildWhatsAppHref(
                      settings.platformEscalationWhatsapp || settings.grievanceOfficerPhone,
                      "Hi FissoFish Support, I need help with a grievance or escalation."
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white hover:bg-emerald-500"
                  >
                    WhatsApp
                  </a>
                </p>
              )}
            </div>
            <div className="rounded-2xl bg-white/10 p-4 space-y-1">
              <p className="font-bold text-emerald-300 uppercase tracking-wider text-[10px]">
                Operator &amp; Service Base
              </p>
              <p className="text-base font-extrabold">{settings.legalEntityName}</p>
              <p className="flex items-start gap-1.5 text-slate-200">
                <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{settings.registeredOfficeAddress}</span>
              </p>
              {settings.platformFssaiNo && <p className="text-emerald-200">FSSAI: {settings.platformFssaiNo}</p>}
              {settings.platformGstin && <p className="text-blue-200">GSTIN: {settings.platformGstin}</p>}
            </div>
          </div>
        </div>

        {/* Recorded Complaint Receipt OR Form */}
        {submittedTicket ? (
          <div className="rounded-3xl bg-white p-6 sm:p-8 ring-2 ring-emerald-400 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
              <h2 className="font-display text-xl font-extrabold">
                {lang === "ta" ? "புகார் பதிவு செய்யப்பட்டது!" : "Grievance Recorded Successfully"}
              </h2>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 text-xs sm:text-sm space-y-1.5 ring-1 ring-slate-200">
              <p><strong>Ticket No:</strong> <span className="font-mono text-[#031628]">{submittedTicket.ticketNo}</span></p>
              <p><strong>Category:</strong> {submittedTicket.category}</p>
              <p><strong>Submitted At:</strong> {new Date(submittedTicket.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p>
              <p><strong>48-Hour ACK Deadline:</strong> {new Date(submittedTicket.ackDueAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p>
              <p><strong>30-Day Resolution Deadline:</strong> {new Date(submittedTicket.resolveDueAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
              <p><strong>Description:</strong> {submittedTicket.description}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#031628] px-4 text-xs font-extrabold text-white cursor-pointer"
              >
                <Printer className="h-4 w-4" /> Print / Save Recorded Copy
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    `FissoFish Grievance ${submittedTicket.ticketNo}\nCategory: ${submittedTicket.category}\nSubmitted: ${submittedTicket.createdAt}\nACK Due: ${submittedTicket.ackDueAt}\nResolve Due: ${submittedTicket.resolveDueAt}\nDetails: ${submittedTicket.description}`
                  );
                  toast.success("Recorded complaint copied!");
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-slate-100 px-4 text-xs font-extrabold text-[#031628] cursor-pointer"
              >
                <Copy className="h-4 w-4" /> Copy Recorded Copy
              </button>
              <button
                type="button"
                onClick={() => setSubmittedTicket(null)}
                className="min-h-[44px] rounded-2xl bg-emerald-50 px-4 text-xs font-extrabold text-emerald-800 cursor-pointer"
              >
                Submit Another
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="rounded-3xl bg-white p-6 sm:p-8 ring-1 ring-slate-200 shadow-xs space-y-4">
            <h2 className="font-display text-xl font-extrabold text-[#031628]">
              {lang === "ta" ? "புதிய புகாரைப் பதிவு செய்யவும்" : "Lodge a Complaint / Grievance"}
            </h2>
            {/* Honeypot hidden field */}
            <input
              type="text"
              name="websiteUrl"
              tabIndex={-1}
              autoComplete="off"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              className="hidden"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={lang === "ta" ? "உங்கள் முழுப் பெயர் *" : "Your Full Name *"}
                className="min-h-[48px] rounded-2xl bg-slate-50 px-4 text-sm ring-1 ring-slate-200"
              />
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder={lang === "ta" ? "மின்னஞ்சல்" : "Email Address"}
                className="min-h-[48px] rounded-2xl bg-slate-50 px-4 text-sm ring-1 ring-slate-200"
              />
              <input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder={lang === "ta" ? "10-இலக்க மொபைல் எண்" : "10-Digit Mobile Number"}
                className="min-h-[48px] rounded-2xl bg-slate-50 px-4 text-sm ring-1 ring-slate-200"
              />
              <input
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                placeholder={lang === "ta" ? "ஆர்டர் / இன்வாய்ஸ் எண் (விருப்பம்)" : "Order / Invoice No (optional)"}
                className="min-h-[48px] rounded-2xl bg-slate-50 px-4 text-sm ring-1 ring-slate-200"
              />
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[48px] rounded-2xl bg-slate-50 px-4 text-sm font-bold ring-1 ring-slate-200"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === "ta" ? c.ta : c.en}
                </option>
              ))}
            </select>

            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                lang === "ta"
                  ? "புகாரை விரிவாக எழுதவும் (குறைந்தது 10 எழுத்துகள்) *"
                  : "Describe your grievance clearly (min 10 characters) *"
              }
              className="w-full rounded-2xl bg-slate-50 p-4 text-sm ring-1 ring-slate-200"
            />

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[50px] w-full sm:w-auto rounded-2xl bg-[#FC8019] px-8 text-sm font-extrabold text-white shadow hover:bg-[#e8700d] cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Submitting..." : lang === "ta" ? "புகாரைப் பதிவு செய்" : "Submit Grievance & Get Ticket ID"}
            </button>
          </form>
        )}

        {/* Track Existing Ticket */}
        <form onSubmit={handleTrack} className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 shadow-xs space-y-3">
          <h2 className="font-display text-lg font-extrabold text-[#031628] flex items-center gap-2">
            <Search className="h-5 w-5 text-[#FC8019]" />
            {lang === "ta" ? "என் புகாரைக் கண்காணிக்க" : "Track My Ticket"}
          </h2>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              required
              value={lookupTicketNo}
              onChange={(e) => setLookupTicketNo(e.target.value)}
              placeholder="GRV-2026-1234"
              className="min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-mono ring-1 ring-slate-200"
            />
            <input
              required
              value={lookupContact}
              onChange={(e) => setLookupContact(e.target.value)}
              placeholder="Registered Email or 10-digit Phone"
              className="min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm ring-1 ring-slate-200"
            />
            <button
              type="submit"
              disabled={lookupBusy}
              className="min-h-[44px] rounded-xl bg-[#031628] px-4 text-xs font-extrabold text-white cursor-pointer"
            >
              {lookupBusy ? "Checking..." : "Check Status"}
            </button>
          </div>
          {lookupResult && (
            <div className="rounded-2xl bg-slate-50 p-4 text-xs space-y-1 ring-1 ring-slate-200">
              <p><strong>{lookupResult.ticketNo}</strong> · Status: <span className="uppercase font-extrabold text-emerald-700">{lookupResult.status}</span></p>
              <p>{lookupResult.description}</p>
              {lookupResult.resolutionSummary && (
                <p className="font-bold text-[#031628]">Resolution: {lookupResult.resolutionSummary}</p>
              )}
            </div>
          )}
        </form>

        {/* External Statutory Escalation Links */}
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <a
            href={settings.nchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 hover:bg-slate-50 flex items-center justify-between gap-2"
          >
            <div>
              <p className="font-extrabold text-[#031628]">National Consumer Helpline (NCH)</p>
              <p className="text-slate-600">{settings.nchUrl}</p>
            </div>
            <ExternalLink className="h-4 w-4 text-[#FC8019]" />
          </a>
          <a
            href={settings.dpbPortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 hover:bg-slate-50 flex items-center justify-between gap-2"
          >
            <div>
              <p className="font-extrabold text-[#031628]">Data Protection Board of India</p>
              <p className="text-slate-600">{settings.dpbPortalUrl}</p>
            </div>
            <ExternalLink className="h-4 w-4 text-emerald-600" />
          </a>
        </div>

        <div className="rounded-3xl bg-white px-6 py-4 ring-1 ring-slate-200">
          <LegalFooterBar lang={lang} theme="light" />
        </div>
      </div>
    </div>
  );
}
