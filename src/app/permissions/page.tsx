"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Camera,
  Cookie,
  Download,
  ExternalLink,
  Languages,
  MapPin,
  ShieldCheck,
  Trash2,
  UserCog,
} from "lucide-react";
import { toast } from "sonner";
import {
  getOrCreateDeviceId,
  logSingleConsent,
  openCookieSettingsModal,
  saveCookiePreferences,
} from "@/lib/legal-consent";
import type { LegalLang } from "@/lib/legal-data";
import { LegalFooterBar } from "@/components/legal/LegalFooterBar";
import { DeleteAccountCard } from "@/components/legal/DeleteAccountCard";

export default function PermissionsPage() {
  const [lang, setLang] = useState<LegalLang>("en");
  const [gpsStatus, setGpsStatus] = useState<string>("Not Asked");
  const [notifStatus, setNotifStatus] = useState<string>("Not Asked");
  const [mktWhatsapp, setMktWhatsapp] = useState(false);
  const [mktSms, setMktSms] = useState(false);
  const [mktEmail, setMktEmail] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [erasureOpen, setErasureOpen] = useState(false);
  const [erasureDetails, setErasureDetails] = useState("");
  const [erasureTicket, setErasureTicket] = useState<string | null>(null);

  useEffect(() => {
    if (typeof navigator !== "undefined" && "permissions" in navigator) {
      navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((res) => setGpsStatus(res.state))
        .catch(() => {});
    }
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifStatus(Notification.permission);
    }

    fetch("/api/legal/consent")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = (d?.consents || []) as Array<{ consent_type: string; granted: boolean }>;
        for (const c of list) {
          if (c.consent_type === "marketing_whatsapp") setMktWhatsapp(Boolean(c.granted));
          if (c.consent_type === "marketing_sms") setMktSms(Boolean(c.granted));
          if (c.consent_type === "marketing_email") setMktEmail(Boolean(c.granted));
        }
      })
      .catch(() => {});
  }, []);

  const requestGps = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is unavailable on this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setGpsStatus("granted");
        void logSingleConsent({
          consentType: "location_gps",
          granted: true,
          language: lang,
          source: "permissions_page",
        });
        toast.success("Location permission granted!");
      },
      () => {
        setGpsStatus("denied");
        toast.info("Location blocked. You can still pick Gandhipuram 641012 manually on the map.");
      }
    );
  };

  const requestNotif = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.error("Browser notifications are not supported here.");
      return;
    }
    const res = await Notification.requestPermission();
    setNotifStatus(res);
    await logSingleConsent({
      consentType: "push_notifications",
      granted: res === "granted",
      language: lang,
      source: "permissions_page",
    });
    toast.success(`Notifications: ${res}`);
  };

  const toggleMarketing = async (
    channel: "marketing_whatsapp" | "marketing_sms" | "marketing_email",
    nextVal: boolean
  ) => {
    if (channel === "marketing_whatsapp") setMktWhatsapp(nextVal);
    if (channel === "marketing_sms") setMktSms(nextVal);
    if (channel === "marketing_email") setMktEmail(nextVal);
    await logSingleConsent({
      consentType: channel,
      granted: nextVal,
      language: lang,
      source: "permissions_page",
    });
    toast.success(nextVal ? "Opted in to offers." : "Withdrawn! Optional messages turned OFF.");
  };

  const withdrawAllOptional = async () => {
    setMktWhatsapp(false);
    setMktSms(false);
    setMktEmail(false);
    await saveCookiePreferences({
      functional: false,
      analytics: false,
      marketing: false,
      language: lang,
      source: "permissions_page",
    });
    await Promise.all([
      logSingleConsent({ consentType: "marketing_whatsapp", granted: false, language: lang, source: "permissions_page" }),
      logSingleConsent({ consentType: "marketing_sms", granted: false, language: lang, source: "permissions_page" }),
      logSingleConsent({ consentType: "marketing_email", granted: false, language: lang, source: "permissions_page" }),
    ]);
    toast.success(
      lang === "ta"
        ? "அனைத்து விருப்ப அனுமதிகளும் ரத்து செய்யப்பட்டன."
        : "All optional consents have been withdrawn."
    );
  };

  const downloadMyData = async () => {
    setExporting(true);
    try {
      const deviceId = getOrCreateDeviceId();
      const res = await fetch(`/api/legal/data-request?deviceId=${encodeURIComponent(deviceId)}`);
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fissofish-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Downloaded your personal data summary (JSON).");
    } finally {
      setExporting(false);
    }
  };

  const submitErasure = async () => {
    const deviceId = getOrCreateDeviceId();
    const res = await fetch("/api/legal/data-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId,
        requestType: "erasure",
        details: erasureDetails || "Customer requested account & personal data erasure.",
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Could not submit request.");
      return;
    }
    setErasureTicket(d.request.ticketNo);
    setErasureOpen(false);
    toast.success(`Erasure request ${d.request.ticketNo} submitted.`);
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

        <div className="rounded-3xl bg-[#031628] text-white p-6 sm:p-8 shadow-lg">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5">
            <ShieldCheck className="h-7 w-7 text-[#10B981]" />
            {lang === "ta" ? "தனியுரிமை & அனுமதிகள் மையம்" : "Privacy & Permissions Center"}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            {lang === "ta"
              ? "DPDP சட்டம் 2023-ன் கீழ் உங்கள் அனுமதிகள் மற்றும் தரவு உரிமைகளை எளிதாகக் கட்டுப்படுத்தவும்."
              : "Manage every device permission, optional marketing toggle, and DPDP Act 2023 data right in one tap."}
          </p>
        </div>

        {/* Permission Status Cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold text-[#031628]">
                <MapPin className="h-5 w-5 text-[#FC8019]" /> Location / GPS
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                {gpsStatus}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              <strong>Why:</strong> Calculate distance &amp; delivery fees around Gandhipuram, Coimbatore.
              <br /><strong>If OFF:</strong> Pick your pin manually on the map or default to 641012.
            </p>
            <button
              type="button"
              onClick={requestGps}
              className="min-h-[44px] rounded-2xl bg-[#031628] px-4 text-xs font-extrabold text-white cursor-pointer"
            >
              Allow Location
            </button>
          </div>

          <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold text-[#031628]">
                <Bell className="h-5 w-5 text-[#10B981]" /> Order Notifications
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                {notifStatus}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              <strong>Why:</strong> Alert you when accepted, cutting, rider dispatched &amp; OTP ready.
              <br /><strong>If OFF:</strong> Check status manually anytime on <code>/track</code>.
            </p>
            <button
              type="button"
              onClick={() => void requestNotif()}
              className="min-h-[44px] rounded-2xl bg-[#031628] px-4 text-xs font-extrabold text-white cursor-pointer"
            >
              Allow Notifications
            </button>
          </div>

          <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 space-y-3">
            <div className="flex items-center gap-2 font-extrabold text-[#031628]">
              <Camera className="h-5 w-5 text-sky-600" /> Camera &amp; Photos
            </div>
            <p className="text-xs text-slate-600">
              <strong>Why:</strong> Optional UPI screenshot or fresh-fish defect proof photo upload.
              <br /><strong>Privacy:</strong> Strictly on-demand only — never accesses your gallery in background.
            </p>
            <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
              On-Demand Only
            </span>
          </div>

          <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 space-y-3">
            <div className="flex items-center gap-2 font-extrabold text-[#031628]">
              <Cookie className="h-5 w-5 text-amber-600" /> Cookies &amp; Local Storage
            </div>
            <p className="text-xs text-slate-600">
              Control Strictly Necessary, Functional, Analytics, and Marketing cookies.
            </p>
            <button
              type="button"
              onClick={() => openCookieSettingsModal()}
              className="min-h-[44px] rounded-2xl bg-slate-100 px-4 text-xs font-extrabold text-[#031628] ring-1 ring-slate-200 hover:bg-slate-200 cursor-pointer"
            >
              Open Cookie Settings
            </button>
          </div>
        </div>

        {/* Separate Marketing Toggles (ALL OFF by default) */}
        <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 space-y-3">
          <h2 className="font-display text-lg font-extrabold text-[#031628]">
            {lang === "ta"
              ? "விளம்பர & சலுகை செய்தி அனுமதிகள் (அனைத்தும் இயல்பாக OFF)"
              : "Optional Marketing & Offer Preferences (OFF by Default)"}
          </h2>
          <p className="text-xs text-slate-600">
            Essential transactional messages (order confirmations, bills, OTP &amp; delivery calls with your chosen shop) are always sent to fulfill orders. Promotional offers below are completely optional:
          </p>
          <div className="space-y-2">
            {[
              { id: "marketing_whatsapp" as const, label: "WhatsApp Offers & Morning Catch Alerts", val: mktWhatsapp },
              { id: "marketing_sms" as const, label: "SMS Promotions & Discount Codes", val: mktSms },
              { id: "marketing_email" as const, label: "Email Newsletters & Seasonal Combos", val: mktEmail },
            ].map((item) => (
              <label
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200 cursor-pointer"
              >
                <span className="text-sm font-bold text-[#031628]">{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.val}
                  onChange={(e) => void toggleMarketing(item.id, e.target.checked)}
                  className="h-5 w-5 accent-[#FC8019]"
                />
              </label>
            ))}
          </div>
        </div>

        {/* DPDP Data Principal Rights */}
        <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 space-y-4">
          <h2 className="font-display text-lg font-extrabold text-[#031628]">
            {lang === "ta" ? "உங்கள் DPDP தரவு உரிமைகள்" : "DPDP Act 2023 Data Principal Rights"}
          </h2>

          {erasureTicket && (
            <div className="rounded-2xl bg-emerald-50 p-4 text-xs font-bold text-emerald-900 ring-1 ring-emerald-200">
              Erasure request logged with Ticket ID: <span className="font-mono">{erasureTicket}</span>. Statutory tax invoices are retained solely as required by Indian law.
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => void downloadMyData()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#031628] text-white text-xs font-extrabold cursor-pointer"
            >
              <Download className="h-4 w-4" />
              {exporting ? "Preparing JSON..." : "Download My Data (JSON)"}
            </button>

            <Link
              href="/"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-100 text-[#031628] text-xs font-extrabold ring-1 ring-slate-200"
            >
              <UserCog className="h-4 w-4" /> Correct Name / Phone / Address
            </Link>

            <button
              type="button"
              onClick={() => void withdrawAllOptional()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-50 text-amber-900 text-xs font-extrabold ring-1 ring-amber-300 cursor-pointer"
            >
              Withdraw All Optional Consents
            </button>

            <button
              type="button"
              onClick={() => setErasureOpen(true)}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-50 text-rose-800 text-xs font-extrabold ring-1 ring-rose-300 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" /> Delete My Account &amp; Data
            </button>
          </div>

          {erasureOpen && (
            <div className="rounded-2xl bg-rose-50 p-4 ring-1 ring-rose-300 space-y-3">
              <p className="text-xs font-bold text-rose-900">
                Confirm Erasure Request: Note that completed tax invoices and immutable consent/audit proof records are retained strictly as required by Indian law.
              </p>
              <textarea
                rows={2}
                value={erasureDetails}
                onChange={(e) => setErasureDetails(e.target.value)}
                placeholder="Optional note (e.g., email/phone to remove)"
                className="w-full rounded-xl bg-white p-3 text-xs ring-1 ring-rose-200"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setErasureOpen(false)}
                  className="min-h-[42px] rounded-xl bg-white px-4 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void submitErasure()}
                  className="min-h-[42px] rounded-xl bg-rose-600 px-4 text-xs font-extrabold text-white cursor-pointer"
                >
                  Submit Erasure Request
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100 text-xs font-bold">
            <Link href="/grievance?category=privacy_data" className="text-[#C2410C] hover:underline">
              File a Data / Privacy Complaint →
            </Link>
            <a
              href="https://dpbi.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
            >
              Data Protection Board of India <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <DeleteAccountCard scope="customer" lang={lang} />

        <div className="rounded-3xl bg-white px-6 py-4 ring-1 ring-slate-200">
          <LegalFooterBar lang={lang} theme="light" />
        </div>
      </div>
    </div>
  );
}
