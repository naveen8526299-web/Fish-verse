"use client";

import { FormEvent, useState } from "react";
import { Eye, EyeOff, KeyRound, Mail, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { OtpAuthWidget } from "@/components/auth/OtpAuthWidget";
import { ForgotPasswordWidget } from "@/components/auth/ForgotPasswordWidget";

export interface AuthenticatedCustomerInfo {
  signedIn: boolean;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  phoneVerified?: boolean;
  emailVerified?: boolean;
}

type Tab = "signin" | "signup" | "otp" | "reset";

export function CustomerAuthPanel({
  defaultTab = "signup",
  onSuccess,
}: {
  defaultTab?: Tab;
  onSuccess: (customer: AuthenticatedCustomerInfo) => void;
}) {
  const [tab, setTab] = useState<Tab>(defaultTab);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (tab === "signup") {
      if (fullName.trim().length < 2) {
        setErrorMsg("Enter your full name (at least 2 letters).");
        return;
      }
      if (!email.trim().includes("@") && phone.replace(/\D/g, "").length < 10) {
        setErrorMsg("Enter a valid email address or 10-digit Indian mobile number.");
        return;
      }
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        setErrorMsg("Password must be at least 8 characters and include letters and numbers.");
        return;
      }
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          tab === "signup"
            ? {
                action: "customer_signup",
                fullName: fullName.trim(),
                email: email.trim(),
                phone: phone.trim(),
                password,
                marketingConsent,
              }
            : {
                action: "customer_login",
                identifier: email.trim() || phone.trim(),
                password,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not complete request. Please check your details.");
        return;
      }
      toast.success(
        tab === "signup"
          ? `Account created! Welcome, ${data.customer.fullName}`
          : `Welcome back, ${data.customer.fullName}`
      );
      onSuccess({
        signedIn: true,
        name: data.customer.fullName,
        email: data.customer.email || null,
        phone: data.customer.phone10 || null,
      });
    } catch {
      setErrorMsg("Network error. Please check your internet and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {tab !== "reset" && (
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#E7EFE9]/70 p-1">
          <button
            type="button"
            onClick={() => {
              setTab("signup");
              setErrorMsg(null);
            }}
            className={`min-h-[42px] rounded-xl text-xs font-extrabold cursor-pointer ${
              tab === "signup"
                ? "bg-[#102B2E] text-white"
                : "text-[#2E4649] hover:text-[#102B2E]"
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("signin");
              setErrorMsg(null);
            }}
            className={`min-h-[42px] rounded-xl text-xs font-extrabold cursor-pointer ${
              tab === "signin"
                ? "bg-[#102B2E] text-white"
                : "text-[#2E4649] hover:text-[#102B2E]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("otp");
              setErrorMsg(null);
            }}
            className={`min-h-[42px] rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
              tab === "otp"
                ? "bg-[#102B2E] text-white"
                : "text-[#2E4649] hover:text-[#102B2E]"
            }`}
          >
            <Mail className="h-3.5 w-3.5" /> OTP
          </button>
        </div>
      )}

      {tab === "reset" ? (
        <ForgotPasswordWidget
          scope="customer"
          tone="light"
          onCancel={() => setTab("signin")}
          onDone={() => setTab("signin")}
        />
      ) : tab === "otp" ? (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-[#2E4649]">
            Use Email OTP to verify past guest orders placed with your email. For instant account creation without waiting for SMS, use <strong>Create Account</strong>.
          </p>
          <OtpAuthWidget
            purpose="customer_login"
            showNameField
            submitLabel="Verify & Sign In"
            onSuccess={(payload) => {
              if (payload.customer) {
                onSuccess({
                  signedIn: true,
                  name: payload.customer.name,
                  email: payload.customer.email,
                  phone: payload.customer.phone,
                });
              }
            }}
          />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          {errorMsg && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800 ring-1 ring-rose-200"
            >
              {errorMsg}
            </p>
          )}
          {tab === "signup" && (
            <>
              <div>
                <label className="block text-xs font-extrabold text-[#102B2E] mb-1">
                  Full Name *
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full min-h-[46px] rounded-xl bg-[#F8F7F2] px-3.5 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#102B2E] mb-1">
                  Mobile Number (10 digits, optional if email entered)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98401 22410"
                  className="w-full min-h-[46px] rounded-xl bg-[#F8F7F2] px-3.5 text-sm font-mono text-[#102B2E] ring-1 ring-[#DCE3DD]"
                />
              </div>
            </>
          )}
          <div>
            <label className="block text-xs font-extrabold text-[#102B2E] mb-1">
              {tab === "signin"
                ? "Email or 10-digit Mobile Number *"
                : "Email Address (optional if mobile entered)"}
            </label>
            <input
              required={tab === "signin" || !phone.trim()}
              type={tab === "signin" ? "text" : "email"}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={tab === "signin" ? "you@email.com or 9840122410" : "you@email.com"}
              className="w-full min-h-[46px] rounded-xl bg-[#F8F7F2] px-3.5 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-extrabold text-[#102B2E]">
                Password {tab === "signup" ? "(min 8 chars, letters + numbers)" : "*"}
              </label>
              {tab === "signin" && (
                <button
                  type="button"
                  onClick={() => {
                    setTab("reset");
                    setErrorMsg(null);
                  }}
                  className="text-xs font-bold text-[#205651] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                required
                minLength={tab === "signup" ? 8 : 1}
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={tab === "signup" ? "e.g. Fish2026" : "Enter password"}
                className="w-full min-h-[46px] rounded-xl bg-[#F8F7F2] pl-3.5 pr-12 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]"
              />
              <button
                type="button"
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-0.5 top-0.5 min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center text-[#2E4649] hover:bg-[#E7EFE9] cursor-pointer"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {tab === "signup" && (
            <label className="flex items-start gap-2 rounded-xl bg-[#F8F7F2] p-2.5 text-xs text-[#2E4649] ring-1 ring-[#DCE3DD] cursor-pointer">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#205651]"
              />
              <span>
                Send me daily fresh catch offers &amp; discounts by email (optional — unsubscribe in 1 click anytime).
              </span>
            </label>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#205651] text-sm font-extrabold text-white hover:bg-[#102B2E] disabled:opacity-50 cursor-pointer"
          >
            {tab === "signup" ? (
              <UserPlus className="h-4 w-4" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            {busy
              ? "Please wait..."
              : tab === "signup"
              ? "Create Account"
              : "Sign In"}
          </button>
        </form>
      )}
    </div>
  );
}
