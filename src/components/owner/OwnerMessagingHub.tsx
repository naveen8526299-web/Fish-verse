"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Megaphone,
  MessageCircle,
  Send,
  Smartphone,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import type { MarketplaceShop } from "@/lib/marketplace-types";

interface GatewayStatus {
  emailConfigured: boolean;
  emailProvider: string;
  smsConfigured: boolean;
  smsProvider: string;
  whatsappConfigured: boolean;
  whatsappProvider: string;
  whatsappVerifyTokenConfigured: boolean;
  webhookUrl: string;
  requiredEnvKeys: {
    whatsappCloud: string[];
    smsIndia: string[];
    email: string[];
  };
}

interface BlastResultItem {
  name: string;
  phoneMasked: string;
  orderCount: number;
  mode: "live" | "wa_manual_fallback";
  ok: boolean;
  provider: string;
  waLink: string;
}

const AD_TEMPLATES = [
  {
    id: "morning_catch",
    label: "Morning Fresh Catch (EN+TA)",
    code: "FRESH10",
    text: "வணக்கம் {{name}}! Today's fresh Dam & Sea catch just arrived at our shop — ice-packed & zero chemicals. Enjoy 10% OFF this morning!",
  },
  {
    id: "repeat_vip",
    label: "Repeat Customer ₹50 OFF",
    code: "VIP50",
    text: "Thank you for being a loyal customer, {{name}}! Here is an exclusive FLAT ₹50 OFF on your next fresh fish order above ₹499.",
  },
  {
    id: "sunday_family",
    label: "Sunday Family Feast",
    code: "SUNDAY",
    text: "வணக்கம் {{name}}! Pre-book your Sunday family fish curry & fry slices now so you get the best morning catch with priority cutting!",
  },
  {
    id: "free_delivery",
    label: "Free Express Delivery",
    code: "FREEDEL",
    text: "Hi {{name}}! Order fresh fish today and get FREE chilled express delivery straight to your doorstep.",
  },
];

export function OwnerMessagingHub({ shop }: { shop: MarketplaceShop | undefined }) {
  const [status, setStatus] = useState<GatewayStatus | null>(null);
  const [channel, setChannel] = useState<"whatsapp" | "sms">("whatsapp");
  const [audience, setAudience] = useState<"all" | "repeat" | "vip">("repeat");
  const [couponCode, setCouponCode] = useState("FRESH10");
  const [message, setMessage] = useState(AD_TEMPLATES[0].text);
  const [busy, setBusy] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [testBusy, setTestBusy] = useState(false);
  const [blastResults, setBlastResults] = useState<{
    totalRecipients: number;
    liveSent: number;
    fallbackLinks: number;
    broadcastCopyText: string;
    results: BlastResultItem[];
  } | null>(null);

  useEffect(() => {
    fetch("/api/messaging", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setStatus(d))
      .catch(() => {});
  }, []);

  const handleSendBlast = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/messaging", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_offer_blast",
          channel,
          audience,
          couponCode,
          message,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "Could not prepare offer blast.");
        return;
      }
      setBlastResults(d);
      if (d.liveSent > 0) {
        toast.success(`Sent ${d.liveSent} live ${channel.toUpperCase()} offers!`);
      } else if (d.totalRecipients > 0) {
        toast.info(`Ready! ${d.fallbackLinks} 1-tap WhatsApp offer links generated.`);
      } else {
        toast.info("No matching customers yet for this audience. You can still copy the broadcast ad!");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async () => {
    setTestBusy(true);
    try {
      const res = await fetch("/api/messaging", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_test_message",
          channel,
          phone: testPhone,
          message: `Test alert from ${shop?.name || "Fisso"}! WhatsApp/SMS gateway is connected.`,
        }),
      });
      const d = await res.json();
      if (d.mode === "live" && d.ok) {
        toast.success(`Live ${channel.toUpperCase()} test sent via ${d.provider}!`);
      } else if (d.waLink && channel === "whatsapp") {
        toast.info("Live WhatsApp API key not added yet — opening 1-tap WhatsApp link.");
        window.open(d.waLink, "_blank", "noopener,noreferrer");
      } else {
        toast.error(d.error || "Add SMS gateway API key in Vercel to send live SMS.");
      }
    } finally {
      setTestBusy(false);
    }
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    toast.success(`${label} copied!`);
  };

  return (
    <div className="space-y-6">
      {/* 1. Live Gateway Status Cards */}
      <div className="grid gap-3 md:grid-cols-3">
        {[
          {
            label: "WhatsApp Cloud API",
            ok: Boolean(status?.whatsappConfigured),
            provider: status?.whatsappConfigured
              ? "LIVE (Meta Cloud)"
              : "1-Tap Smart wa.me Mode",
            note: "Used for OTPs, order alerts & offer ads",
          },
          {
            label: "SMS Gateway (+91)",
            ok: Boolean(status?.smsConfigured),
            provider: status?.smsConfigured
              ? `LIVE (${status.smsProvider})`
              : "API Key Pending",
            note: "Fast2SMS / MSG91 / Twilio / Webhook",
          },
          {
            label: "Email OTP (Resend)",
            ok: Boolean(status?.emailConfigured),
            provider: status?.emailConfigured
              ? `LIVE (${status.emailProvider})`
              : "API Key Pending",
            note: "Verify custom domain for all inboxes",
          },
        ].map((g) => (
          <div
            key={g.label}
            className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-base font-extrabold text-[#0F2942]">
                {g.label}
              </span>
              {g.ok ? (
                <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
              )}
            </div>
            <p
              className={`text-sm font-extrabold ${
                g.ok ? "text-[#16A34A]" : "text-amber-700"
              }`}
            >
              {g.provider}
            </p>
            <p className="text-xs text-slate-600">{g.note}</p>
          </div>
        ))}
      </div>

      {/* 2. Customer Advertisement & Offer Sender */}
      <div className="rounded-3xl bg-white p-5 sm:p-6 ring-2 ring-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#0F2942] flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-[#FC8019]" />
              Send Advertisement &amp; Offers to Customers
            </h2>
            <p className="text-sm text-slate-600">
              Automatically dispatches via WhatsApp Cloud / SMS API when connected, or creates 1-tap personalized WhatsApp links immediately.
            </p>
          </div>
        </div>

        {/* Templates */}
        <div className="flex flex-wrap gap-2">
          {AD_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                setMessage(tpl.text);
                setCouponCode(tpl.code);
              }}
              className="min-h-[42px] rounded-xl bg-slate-100 px-3.5 text-sm font-bold text-[#0F2942] ring-1 ring-slate-300 hover:bg-orange-50 hover:text-[#C25400] cursor-pointer"
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-bold text-[#0F2942] mb-1">Channel</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as "whatsapp" | "sms")}
              className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3 text-base font-bold ring-1 ring-slate-300"
            >
              <option value="whatsapp">WhatsApp Message</option>
              <option value="sms">SMS (+91 Mobile)</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-[#0F2942] mb-1">Target Customers</label>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as "all" | "repeat" | "vip")}
              className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3 text-base font-bold ring-1 ring-slate-300"
            >
              <option value="repeat">Repeat Customers (2+ orders)</option>
              <option value="vip">VIP Customers (5+ orders)</option>
              <option value="all">All My Shop Customers</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-[#0F2942] mb-1">Coupon Code</label>
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="FRESH10"
              className="w-full min-h-[50px] rounded-xl bg-slate-50 px-3 font-mono text-base font-bold ring-1 ring-slate-300"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-[#0F2942] mb-1">
            Advertisement / Offer Message (use {"{{name}}"} for customer name)
          </label>
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-2xl bg-slate-50 p-3.5 text-base text-[#0F2942] ring-1 ring-slate-300"
          />
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSendBlast()}
            className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-6 text-base font-extrabold text-white shadow-sm hover:bg-[#15803d] disabled:opacity-60 cursor-pointer"
          >
            <Send className="h-5 w-5" />
            {busy ? "Preparing..." : `Send Offer Blast (${channel.toUpperCase()})`}
          </button>
          <button
            type="button"
            onClick={() =>
              copyText(
                `${message.replace(/\{\{name\}\}/gi, "Customer")}\n${couponCode ? `Use Code: ${couponCode}\n` : ""}Order fresh: https://fissofish.vercel.app${shop ? `/s/${shop.slug}` : ""}`,
                "WhatsApp Broadcast Ad"
              )
            }
            className="inline-flex min-h-[54px] items-center gap-2 rounded-2xl bg-slate-100 px-5 text-base font-extrabold text-[#0F2942] ring-1 ring-slate-300 cursor-pointer"
          >
            <Copy className="h-5 w-5" /> Copy for Broadcast Group
          </button>
        </div>

        {/* Results */}
        {blastResults && (
          <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-sm font-extrabold text-[#0F2942]">
              <span>Audience: {blastResults.totalRecipients}</span>
              <span className="text-[#16A34A]">Live API Sent: {blastResults.liveSent}</span>
              <span className="text-[#C25400]">1-Tap WhatsApp Links: {blastResults.fallbackLinks}</span>
            </div>
            {blastResults.results.length > 0 && (
              <div className="divide-y divide-slate-200 max-h-64 overflow-y-auto">
                {blastResults.results.map((r, i) => (
                  <div key={i} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-[#0F2942]">
                        {r.name} <span className="font-mono text-xs text-slate-500">({r.phoneMasked})</span>
                      </p>
                      <p className="text-xs text-slate-600">
                        {r.orderCount} orders • {r.mode === "live" && r.ok ? `Sent via ${r.provider}` : "Ready to send manually"}
                      </p>
                    </div>
                    <a
                      href={r.waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 text-xs font-extrabold text-white"
                    >
                      <MessageCircle className="h-4 w-4" /> Send WhatsApp <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Test Live OTP / Alert Sender */}
      <div className="rounded-3xl bg-white p-5 sm:p-6 ring-2 ring-slate-200 space-y-3">
        <h3 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-[#FC8019]" />
          Test WhatsApp / SMS Connection
        </h3>
        <div className="flex flex-wrap gap-2">
          <input
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder="10-digit mobile number"
            inputMode="numeric"
            className="flex-1 min-w-[200px] min-h-[50px] rounded-xl bg-slate-50 px-3.5 font-mono text-base ring-1 ring-slate-300"
          />
          <button
            type="button"
            disabled={testBusy || testPhone.length !== 10}
            onClick={() => void handleSendTest()}
            className="min-h-[50px] rounded-xl bg-[#0F2942] px-5 text-base font-extrabold text-white disabled:opacity-50 cursor-pointer"
          >
            {testBusy ? "Sending..." : `Send Test ${channel.toUpperCase()}`}
          </button>
        </div>
      </div>

      {/* 4. Exact Vercel Env Var Setup Checklist */}
      <div className="rounded-3xl bg-[#0F2942] p-5 sm:p-6 text-white space-y-4">
        <h3 className="font-display text-lg font-extrabold">
          Enable Automatic Live OTP &amp; Ad Delivery (Vercel Setup)
        </h3>
        <div className="grid gap-4 md:grid-cols-2 text-xs">
          <div className="rounded-2xl bg-white/10 p-4 space-y-1.5">
            <p className="font-extrabold text-emerald-300 uppercase">Meta WhatsApp Cloud API</p>
            {(status?.requiredEnvKeys.whatsappCloud || [
              "WHATSAPP_TOKEN",
              "WHATSAPP_PHONE_NUMBER_ID",
              "WHATSAPP_VERIFY_TOKEN",
            ]).map((k) => (
              <p key={k} className="font-mono text-slate-100">{k}</p>
            ))}
            <div className="pt-2 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-300 truncate">
                Webhook: {status?.webhookUrl || "https://fissofish.vercel.app/api/messaging/webhook"}
              </span>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    status?.webhookUrl || "https://fissofish.vercel.app/api/messaging/webhook",
                    "Meta Webhook URL"
                  )
                }
                className="rounded-lg bg-white/20 px-2 py-1 text-[10px] font-bold shrink-0 cursor-pointer"
              >
                Copy
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 p-4 space-y-1.5">
            <p className="font-extrabold text-amber-300 uppercase">India SMS OTP &amp; Promo (Choose 1)</p>
            {(status?.requiredEnvKeys.smsIndia || [
              "FAST2SMS_API_KEY (easiest India setup)",
              "OR MSG91_AUTH_KEY + MSG91_TEMPLATE_ID",
            ]).map((k) => (
              <p key={k} className="font-mono text-slate-100">{k}</p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
