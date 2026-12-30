"use client";

import { FormEvent, useEffect, useState } from "react";
import { KeyRound, Mail, MessageSquare, Phone, CheckCircle2, ArrowLeft, Eye, EyeOff, RefreshCw } from "lucide-react";
import { toast } from "sonner";

type ResetChannel = "email" | "sms" | "whatsapp";

export function ForgotPasswordWidget({
  scope,
  tone = "light",
  onDone,
  onCancel,
}: {
  scope: "customer" | "partner";
  tone?: "light" | "dark";
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const [step, setStep] = useState<"request" | "verify" | "done">("request");
  const [channel, setChannel] = useState<ResetChannel>("email");
  const [destination, setDestination] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [providers, setProviders] = useState<{
    emailConfigured: boolean;
    smsConfigured: boolean;
    whatsappConfigured: boolean;
  } | null>(null);
  const [previewCode, setPreviewCode] = useState<string | null>(null);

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
        setProviders({
          emailConfigured: Boolean(p.emailConfigured),
          smsConfigured: Boolean(p.smsConfigured),
          whatsappConfigured: Boolean(p.whatsappConfigured),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [maskedDest, setMaskedDest] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDark = tone === "dark";
  const inputCls = isDark
    ? "w-full min-h-[46px] rounded-xl bg-[#0A2238] px-3.5 py-2.5 text-base sm:text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
    : "w-full min-h-[46px] rounded-xl bg-slate-50 px-3.5 py-2.5 text-base sm:text-sm text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F2942]";

  const handleRequestOtp = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_reset_otp",
          channel,
          destination,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        destinationMasked?: string;
        deliveryMode?: string;
        devPreviewCode?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not send reset code.");
        return;
      }
      setMaskedDest(data.destinationMasked || destination);
      setPreviewCode(data.devPreviewCode || null);
      setStep("verify");
      setCooldown(25);
      toast.success(
        data.deliveryMode === "live"
          ? `Reset OTP sent to ${data.destinationMasked}!`
          : "Sandbox reset code generated."
      );
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError("New password must be at least 8 characters and include both letters and numbers.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_reset_password",
          scope,
          channel,
          destination,
          code,
          newPassword,
        }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(data.error || "Password reset failed.");
        return;
      }
      setStep("done");
      toast.success(data.message || "Password reset successfully!");
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setBusy(false);
    }
  };

  if (step === "done") {
    return (
      <div className={`rounded-2xl p-5 space-y-3 text-center ${isDark ? "bg-emerald-500/15 ring-1 ring-emerald-400/35" : "bg-emerald-50 ring-1 ring-emerald-200"}`}>
        <CheckCircle2 className={`h-8 w-8 mx-auto ${isDark ? "text-emerald-300" : "text-emerald-700"}`} />
        <h3 className={`font-display text-lg font-extrabold ${isDark ? "text-white" : "text-[#031628]"}`}>
          {channel === "email"
            ? "Email Verified & Password Reset Complete"
            : "Password Reset Complete"}
        </h3>
        <p className={`text-xs ${isDark ? "text-emerald-100" : "text-emerald-900"}`}>
          {channel === "email"
            ? "Your email address is now verified. You can sign in with your new password."
            : "You can now sign in with your new password."}
        </p>
        <button
          type="button"
          onClick={() => (onDone ? onDone() : onCancel?.())}
          className="w-full min-h-[46px] rounded-xl bg-[#047857] text-sm font-extrabold text-white hover:bg-emerald-800 cursor-pointer"
        >
          Back to Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className={`font-display text-base font-extrabold flex items-center gap-2 ${isDark ? "text-white" : "text-[#0F2942]"}`}>
          <KeyRound className={`h-4 w-4 ${isDark ? "text-[#29D9F2]" : "text-[#C2410C]"}`} />
          Reset {scope === "partner" ? "Partner" : "Account"} Password
        </h3>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 text-xs font-bold cursor-pointer ${
              isDark ? "bg-white/10 text-white hover:bg-white/20" : "bg-slate-100 text-[#0F2942] hover:bg-slate-200"
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className={`rounded-xl px-3.5 py-2.5 text-xs font-bold ${isDark ? "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/40" : "bg-rose-50 text-rose-800 ring-1 ring-rose-200"}`}>
          {error}
        </p>
      )}

      {step === "request" ? (
        <form onSubmit={handleRequestOtp} className="space-y-3">
          <div className={`grid grid-cols-3 gap-1.5 rounded-xl p-1 ${isDark ? "bg-white/5 ring-1 ring-white/10" : "bg-slate-100"}`}>
            {(
              [
                { id: "email", label: "Email", icon: Mail, live: providers ? providers.emailConfigured : true },
                { id: "sms", label: "SMS", icon: Phone, live: providers ? providers.smsConfigured : true },
                { id: "whatsapp", label: "WhatsApp", icon: MessageSquare, live: providers ? providers.whatsappConfigured : true },
              ] as const
            ).map((c) => {
              const Icon = c.icon;
              const active = channel === c.id;
              const disabled =
                c.id === "email"
                  ? providers !== null && !c.live
                  : providers === null || !c.live;
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={disabled}
                  title={disabled ? `${c.label} OTP gateway not configured yet — use Email` : undefined}
                  onClick={() => {
                    setChannel(c.id);
                    setDestination("");
                    setError(null);
                  }}
                  className={`flex min-h-[44px] items-center justify-center gap-1 rounded-lg text-xs font-bold ${
                    disabled ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
                  } ${
                    active
                      ? isDark
                        ? "bg-[#29D9F2] text-[#061526]"
                        : "bg-white text-[#0F2942] shadow-xs"
                      : isDark
                      ? "text-[#AAB8C5]"
                      : "text-slate-600"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {disabled ? `${c.label} (Soon)` : c.label}
                </button>
              );
            })}
          </div>

          <input
            required
            type={channel === "email" ? "email" : "tel"}
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder={
              channel === "email"
                ? "Registered email address"
                : "Registered 10-digit mobile number"
            }
            className={inputCls}
          />

          <button
            type="submit"
            disabled={busy}
            className={`w-full min-h-[48px] rounded-xl text-sm font-extrabold cursor-pointer disabled:opacity-60 ${
              isDark
                ? "bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] text-[#061526]"
                : "bg-[#C2410C] text-white hover:bg-[#9A3412]"
            }`}
          >
            {busy ? "Sending Reset OTP..." : "Send 6-Digit Reset OTP"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleConfirmReset} className="space-y-3">
          <p className={`text-xs ${isDark ? "text-slate-300" : "text-slate-600"}`}>
            Enter the 6-digit code sent to <strong>{maskedDest}</strong> and choose a new password.
          </p>
          {previewCode && (
            <div className="rounded-xl bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-800 ring-1 ring-amber-400/40">
              Sandbox Preview OTP: <span className="font-mono text-sm">{previewCode}</span>
            </div>
          )}
          <input
            required
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="6-digit OTP code"
            className={`${inputCls} font-mono tracking-[0.3em] text-center font-extrabold`}
          />
          <div className="relative">
            <input
              required
              type={showPw ? "text" : "password"}
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars, letters + numbers)"
              className={`${inputCls} pr-12`}
            />
            <button
              type="button"
              aria-label={showPw ? "Hide password" : "Show password"}
              onClick={() => setShowPw((v) => !v)}
              className="absolute right-0.5 top-0.5 min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center opacity-75 hover:opacity-100 cursor-pointer"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <input
            required
            type={showPw ? "text" : "password"}
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            className={inputCls}
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] rounded-xl bg-[#047857] text-sm font-extrabold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-60"
          >
            {busy ? "Updating Password..." : "Verify OTP & Reset Password"}
          </button>
          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => {
                setStep("request");
                setCode("");
                setError(null);
              }}
              className="font-bold underline cursor-pointer opacity-80 hover:opacity-100"
            >
              Change email / phone
            </button>
            <button
              type="button"
              disabled={cooldown > 0 || busy}
              onClick={() => void handleRequestOtp()}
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
