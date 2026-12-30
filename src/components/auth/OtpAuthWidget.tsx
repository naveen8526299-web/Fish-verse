"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  KeyRound,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { OtpChannel, OtpPurpose } from "@/lib/otp-service";
import { ShopLocationPicker, type ShopLocationValue } from "@/components/shared/ShopLocationPicker";
import { hasValidCoords } from "@/lib/marketplace-types";

export interface OtpVerifySuccessPayload {
  customer?: {
    name: string;
    email?: string;
    phone?: string;
    emailVerified: boolean;
    phoneVerified: boolean;
  };
  owner?: {
    id: string;
    shopId: string;
    name: string;
    email: string;
    role?: string;
  };
  shop?: {
    id: string;
    slug: string;
    name: string;
  };
}

export function OtpAuthWidget({
  purpose,
  defaultChannel = "email",
  defaultDestination = "",
  showNameField = false,
  showShopFields = false,
  tone = "light",
  lang = "en",
  submitLabel = "Verify & Continue",
  onSuccess,
}: {
  purpose: OtpPurpose;
  defaultChannel?: OtpChannel;
  defaultDestination?: string;
  showNameField?: boolean;
  showShopFields?: boolean;
  tone?: "light" | "dark";
  lang?: "en" | "ta";
  submitLabel?: string;
  onSuccess: (payload: OtpVerifySuccessPayload) => void;
}) {
  const isTa = lang === "ta";
  const isCustomer = purpose === "customer_login";
  const [channel, setChannel] = useState<OtpChannel>(defaultChannel);
  const [destination, setDestination] = useState(defaultDestination);
  const [name, setName] = useState("");
  const [shopName, setShopName] = useState("");
  const [shopLocation, setShopLocation] = useState<ShopLocationValue>({
    lat: null,
    lng: null,
    locationConfirmed: false,
    address: "",
    area: "",
    landmark: "",
    city: "",
    pincode: "",
    mapsUrl: "",
  });
  const [locationErr, setLocationErr] = useState<string | null>(null);
  const [extraEmail, setExtraEmail] = useState("");
  const [extraPhone, setExtraPhone] = useState("");
  const [password, setPassword] = useState("");

  const [step, setStep] = useState<"enter" | "verify">("enter");
  const [providers, setProviders] = useState<{
    emailConfigured: boolean;
    smsConfigured: boolean;
    whatsappConfigured: boolean;
  } | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentInfo, setSentInfo] = useState<{
    maskedDestination: string;
    deliveryMode: "live" | "demo_preview";
    provider: string;
    previewOtp?: string;
    setupHint?: string;
  } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/otp", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d?.providers) return;
        const p = d.providers as {
          emailConfigured?: boolean;
          smsConfigured?: boolean;
          whatsappConfigured?: boolean;
        };
        const status = {
          emailConfigured: Boolean(p.emailConfigured),
          smsConfigured: Boolean(p.smsConfigured),
          whatsappConfigured: Boolean(p.whatsappConfigured),
        };
        setProviders(status);
        setChannel((prev) => {
          if (prev === "sms" && !status.smsConfigured && status.emailConfigured) return "email";
          if (prev === "whatsapp" && !status.whatsappConfigured && status.emailConfigured) return "email";
          return prev;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const sendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    if (showShopFields) {
      if (name.trim().length < 2 || shopName.trim().length < 2) {
        setErrorMsg("Enter your Owner Name and Fish Shop Name first.");
        return;
      }
      if (!shopLocation.locationConfirmed || !hasValidCoords(shopLocation.lat, shopLocation.lng)) {
        const msg = "Please pin your exact shop location on the map before continuing.";
        setLocationErr(msg);
        setErrorMsg(msg);
        return;
      }
      if (
        !shopLocation.address.trim() ||
        !shopLocation.area.trim() ||
        !shopLocation.city.trim() ||
        shopLocation.pincode.replace(/\D/g, "").length !== 6
      ) {
        const msg = "Enter your shop street address, area/locality, city, and 6-digit pincode.";
        setLocationErr(msg);
        setErrorMsg(msg);
        return;
      }
      setLocationErr(null);
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          channel,
          destination,
          purpose,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not send OTP. Check details and try again.");
        return;
      }
      setSentInfo(data);
      setStep("verify");
      setCooldown(25);
      toast.success(
        data.deliveryMode === "live"
          ? `OTP sent via ${data.provider} to ${data.maskedDestination}`
          : `Test OTP ready for ${data.maskedDestination}`
      );
    } catch {
      setErrorMsg("Network error sending OTP. Please check internet connection.");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          channel,
          destination,
          purpose,
          code: otpCode,
          name: name.trim() || undefined,
          shopName: shopName.trim() || undefined,
          ...(showShopFields
            ? {
                address: shopLocation.address.trim(),
                area: shopLocation.area.trim(),
                landmark: shopLocation.landmark.trim(),
                city: shopLocation.city.trim(),
                pincode: shopLocation.pincode.replace(/\D/g, "").slice(0, 6),
                lat: shopLocation.lat,
                lng: shopLocation.lng,
                locationConfirmed: shopLocation.locationConfirmed,
                mapsUrl: shopLocation.mapsUrl.trim(),
              }
            : {}),
          email: extraEmail.trim() || undefined,
          phone: extraPhone.trim() || undefined,
          password: password.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Invalid OTP code.");
        return;
      }
      toast.success("Verified! Signed in cleanly.");
      onSuccess(data);
    } catch {
      setErrorMsg("Network error verifying OTP. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const isDark = tone === "dark";
  const inputCls = isDark
    ? "w-full min-h-[48px] rounded-xl bg-[#0A2238] px-4 py-2.5 text-base text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
    : "w-full min-h-[50px] rounded-2xl bg-[#F8F7F2] px-4 py-2.5 text-base font-semibold text-[#102B2E] placeholder:text-[#52696C] ring-1 ring-[#CBD5CD] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#205651]";
  const labelCls = isDark
    ? "block text-xs font-bold uppercase tracking-wider text-slate-200 mb-1.5"
    : "block text-sm font-bold text-[#102B2E] mb-1.5";

  return (
    <div className="space-y-4">
      {/* Delivery Channel Selector: Email OTP vs SMS Message OTP vs WhatsApp OTP */}
      <div
        className={`grid grid-cols-3 gap-1.5 rounded-2xl p-1 ${
          isDark ? "bg-white/[0.05] ring-1 ring-white/10" : "bg-slate-100"
        }`}
      >
        {(
          [
            {
              id: "email",
              label: isTa ? "மின்னஞ்சல்" : "Email",
              icon: Mail,
              live: providers ? providers.emailConfigured : true,
            },
            {
              id: "sms",
              label: "SMS",
              icon: Phone,
              live: providers ? providers.smsConfigured : true,
            },
            {
              id: "whatsapp",
              label: isTa ? "வாட்ஸ்அப்" : "WhatsApp",
              icon: MessageSquare,
              live: providers ? providers.whatsappConfigured : true,
            },
          ] as const
        ).map((ch) => {
          const Icon = ch.icon;
          const active = channel === ch.id;
          const disabled =
            ch.id === "email"
              ? providers !== null && !ch.live
              : providers === null || !ch.live;
          return (
            <button
              key={ch.id}
              type="button"
              disabled={disabled}
              title={disabled ? `${ch.label} OTP gateway not configured yet — use Email OTP or Password` : undefined}
              onClick={() => {
                setChannel(ch.id);
                setStep("enter");
                setErrorMsg(null);
                setSentInfo(null);
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-1.5 sm:px-2 py-2 text-xs sm:text-sm font-extrabold transition whitespace-nowrap ${
                disabled
                  ? "opacity-45 cursor-not-allowed"
                  : "cursor-pointer"
              } ${
                active
                  ? isDark
                    ? "bg-[#29D9F2] text-[#061526]"
                    : "bg-white text-[#102B2E] shadow-xs"
                  : isDark
                  ? "text-slate-200 hover:text-white"
                  : "text-[#2E4649]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{disabled ? `${ch.label} (Soon)` : ch.label}</span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className={`rounded-2xl px-4 py-3 text-sm sm:text-base font-bold ${
            isDark
              ? "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/40"
              : "bg-rose-50 text-rose-800 ring-1 ring-rose-300"
          }`}
        >
          {errorMsg}
        </div>
      )}

      {step === "enter" ? (
        <form onSubmit={sendOtp} className="space-y-3">
          {showShopFields && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Owner Full Name *</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Karthik"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Fish Shop Name *</label>
                  <input
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="Fresh Catch Fish Shop"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Password (optional, min 8 chars with letters &amp; numbers)</label>
                  <input
                    type="password"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="e.g. Shop2026 (optional with OTP)"
                    className={inputCls}
                  />
                </div>
              </div>
              <ShopLocationPicker
                theme={isDark ? "dark" : "light"}
                compact
                pinLabel={shopName.trim() || "Your Fish Shop"}
                value={shopLocation}
                error={locationErr}
                onChange={(patch) => {
                  setShopLocation((prev) => ({ ...prev, ...patch }));
                  if (patch.locationConfirmed || patch.lat !== undefined) {
                    setLocationErr(null);
                  }
                }}
              />
            </div>
          )}

          {showNameField && !showShopFields && (
            <div>
              <label className={labelCls}>
                {isTa
                  ? "உங்கள் பெயர் (புதிய கணக்கிற்கு)"
                  : "Your Name (for new accounts)"}
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  isCustomer
                    ? isTa
                      ? "எ.கா. கார்த்திக்"
                      : "Your full name"
                    : "Aravind / Shopkeeper Name"
                }
                className={inputCls}
              />
            </div>
          )}

          <div>
            <label className={labelCls}>
              {channel === "email"
                ? isTa
                  ? "மின்னஞ்சல் முகவரி *"
                  : "Email Address *"
                : isTa
                ? "10-இலக்க மொபைல் / வாட்ஸ்அப் எண் (+91) *"
                : "10-Digit Mobile / WhatsApp Number (+91) *"}
            </label>
            <input
              required
              type={channel === "email" ? "email" : "tel"}
              inputMode={channel === "email" ? "email" : "tel"}
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder={
                channel === "email"
                  ? isCustomer
                    ? "you@example.com"
                    : "owner@marinafresh.in"
                  : "9840155214"
              }
              className={inputCls}
            />
          </div>

          {showShopFields && channel !== "email" && (
            <div>
              <label className={labelCls}>Shop Email (for bills & login) *</label>
              <input
                required
                type="email"
                value={extraEmail}
                onChange={(e) => setExtraEmail(e.target.value)}
                placeholder="shop@fisso.in"
                className={inputCls}
              />
            </div>
          )}

          {showShopFields && channel === "email" && (
            <div>
              <label className={labelCls}>Shop Phone / WhatsApp (+91)</label>
              <input
                type="tel"
                value={extraPhone}
                onChange={(e) => setExtraPhone(e.target.value)}
                placeholder="9840012345"
                className={inputCls}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className={`w-full min-h-[52px] rounded-2xl px-5 py-3 text-base font-extrabold cursor-pointer transition disabled:opacity-60 ${
              isDark
                ? "bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] text-[#061526]"
                : "bg-[#205651] text-white hover:bg-[#173F3B]"
            }`}
          >
            {busy
              ? isTa
                ? "OTP அனுப்பப்படுகிறது..."
                : "Sending OTP..."
              : channel === "email"
              ? isTa
                ? "மின்னஞ்சல் OTP அனுப்பு"
                : "Send Email OTP"
              : channel === "sms"
              ? isTa
                ? "SMS OTP அனுப்பு"
                : "Send SMS OTP"
              : isTa
              ? "வாட்ஸ்அப் OTP அனுப்பு"
              : "Send WhatsApp OTP"}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyOtp} className="space-y-4">
          {sentInfo && (
            <div
              className={`rounded-2xl p-4 text-sm space-y-2 ${
                sentInfo.deliveryMode === "live"
                  ? isDark
                    ? "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/40"
                    : "bg-emerald-50 text-emerald-950 ring-1 ring-emerald-300"
                  : isDark
                  ? "bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/40"
                  : "bg-amber-50 text-amber-950 ring-1 ring-amber-300"
              }`}
            >
              <div className="flex items-center gap-2 font-extrabold">
                {sentInfo.deliveryMode === "live" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <Sparkles className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {sentInfo.deliveryMode === "live"
                    ? `Live OTP sent via ${sentInfo.provider} to ${sentInfo.maskedDestination}`
                    : `Sandbox Verification Mode (${sentInfo.maskedDestination})`}
                </span>
              </div>
              {sentInfo.previewOtp && (
                <div className="rounded-xl bg-black/10 px-3 py-2 font-mono text-base font-extrabold tracking-widest flex items-center justify-between">
                  <span>Test OTP: {sentInfo.previewOtp}</span>
                  <button
                    type="button"
                    onClick={() => setOtpCode(sentInfo.previewOtp || "")}
                    className="rounded-lg bg-white/90 px-2.5 py-1 text-xs font-extrabold text-[#0F2942] cursor-pointer"
                  >
                    Fill
                  </button>
                </div>
              )}
              {sentInfo.setupHint && (
                <p className="text-xs opacity-90">{sentInfo.setupHint}</p>
              )}
            </div>
          )}

          <div>
            <label className={labelCls}>Enter 6-Digit OTP Code *</label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
              <input
                required
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className={`${inputCls} pl-11 font-mono text-xl font-extrabold tracking-[0.3em]`}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy || otpCode.length !== 6}
            className={`w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-base font-extrabold cursor-pointer disabled:opacity-60 ${
              isDark
                ? "bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] text-[#061526]"
                : "bg-[#16A34A] text-white hover:bg-[#15803d]"
            }`}
          >
            <ShieldCheck className="h-5 w-5" />
            {busy ? "Verifying..." : submitLabel}
          </button>

          <div className="flex items-center justify-between text-xs sm:text-sm">
            <button
              type="button"
              onClick={() => {
                setStep("enter");
                setOtpCode("");
                setErrorMsg(null);
              }}
              className="font-bold underline cursor-pointer opacity-80 hover:opacity-100"
            >
              Change email / phone
            </button>
            <button
              type="button"
              disabled={cooldown > 0 || busy}
              onClick={() => void sendOtp()}
              className="inline-flex items-center gap-1 font-bold disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
