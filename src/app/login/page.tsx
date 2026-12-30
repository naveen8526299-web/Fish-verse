"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, ShieldCheck, Store, UserCheck, Users } from "lucide-react";
import { FishverseLogo } from "@/components/FishverseLogo";
import { BackButton } from "@/components/BackButton";
import { DoubleBezelCard } from "@/components/MotionPrimitives";
import { OtpAuthWidget } from "@/components/auth/OtpAuthWidget";
import { ForgotPasswordWidget } from "@/components/auth/ForgotPasswordWidget";

type RoleMode = "customer" | "owner" | "staff";
type AuthMethod = "otp" | "password" | "signup" | "reset";

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<RoleMode>("customer");
  const [method, setMethod] = useState<AuthMethod>("password");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      if (role === "customer") {
        const endpointAction = method === "signup" ? "customer_signup" : "customer_login";
        const res = await fetch("/api/auth/account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            method === "signup"
              ? { action: endpointAction, fullName, email, phone, password, marketingConsent }
              : { action: endpointAction, identifier: email, password }
          ),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Sign in failed.");
          return;
        }
        toast.success(
          method === "signup"
            ? `Account created! Welcome, ${data.customer.fullName}`
            : `Signed in as ${data.customer.fullName}`
        );
        router.push("/orders");
        return;
      }

      const res = await fetch("/api/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Invalid email or password.");
        return;
      }
      toast.success(`Signed in as ${data.owner.name} (${data.owner.role || "OWNER"})`);
      router.push("/partner");
    } catch {
      setErrorMsg("Network error signing in. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen ocean-gradient-mesh flex flex-col justify-center px-6 py-10">
      <div className="mx-auto w-full max-w-5xl mb-6">
        <BackButton fallbackHref="/" label="Back to Fisso" theme="dark" />
      </div>
      <div className="mx-auto w-full max-w-5xl grid gap-10 lg:grid-cols-12 items-center">
        <div className="lg:col-span-5 space-y-6">
          <FishverseLogo size="lg" href="/" />
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Sign in with OTP or Password.
          </h1>
          <p className="text-sm leading-relaxed text-[#AAB8C5]">
            Verified accounts for Customers, Shopkeepers, Owners, and Staff Workers — backed by Neon Postgres with scrypt password security and OTP password reset.
          </p>
          <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10 text-xs text-[#AAB8C5] space-y-2">
            <div className="flex items-center gap-2 text-[#29D9F2] font-semibold">
              <ShieldCheck className="h-4 w-4" /> Real Postgres Storage &amp; Reset Security
            </div>
            <p>
              Customers can save addresses, orders, and messages using Email, Mobile OTP, or Password. Forgot your password? Reset anytime in seconds with a 6-digit OTP.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <DoubleBezelCard tone="dark" innerClassName="p-6 sm:p-10 bg-[#061526]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-white/10">
              <h2 className="font-display text-xl font-bold text-white">Fisso Account Sign In</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/30">
                <Lock className="h-3 w-3" /> Postgres Verified
              </span>
            </div>

            {/* Role Selector */}
            <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.04] p-1 ring-1 ring-white/10">
              {(
                [
                  { id: "customer", label: "Customer", icon: UserCheck },
                  { id: "owner", label: "Shop Owner", icon: Store },
                  { id: "staff", label: "POS / Worker", icon: Users },
                ] as const
              ).map((r) => {
                const Icon = r.icon;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setRole(r.id);
                      setErrorMsg(null);
                      if (method === "signup" && r.id !== "customer") setMethod("password");
                    }}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                      role === r.id
                        ? "bg-[#29D9F2] text-[#061526]"
                        : "text-[#AAB8C5] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {r.label}
                  </button>
                );
              })}
            </div>

            {/* Auth Method Switcher */}
            {method !== "reset" && (
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMethod("otp");
                    setErrorMsg(null);
                  }}
                  className={`flex-1 min-h-[44px] rounded-xl py-2 text-xs font-bold cursor-pointer ring-1 ${
                    method === "otp"
                      ? "bg-white/15 text-white ring-[#29D9F2]"
                      : "bg-white/[0.03] text-[#AAB8C5] ring-white/10"
                  }`}
                >
                  OTP Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMethod("password");
                    setErrorMsg(null);
                  }}
                  className={`flex-1 min-h-[44px] rounded-xl py-2 text-xs font-bold cursor-pointer ring-1 ${
                    method === "password"
                      ? "bg-white/15 text-white ring-[#29D9F2]"
                      : "bg-white/[0.03] text-[#AAB8C5] ring-white/10"
                  }`}
                >
                  Password
                </button>
                {role === "customer" && (
                  <button
                    type="button"
                    onClick={() => {
                      setMethod("signup");
                      setErrorMsg(null);
                    }}
                    className={`flex-1 min-h-[44px] rounded-xl py-2 text-xs font-bold cursor-pointer ring-1 ${
                      method === "signup"
                        ? "bg-white/15 text-white ring-[#29D9F2]"
                        : "bg-white/[0.03] text-[#AAB8C5] ring-white/10"
                    }`}
                  >
                    Create Account
                  </button>
                )}
              </div>
            )}

            <div className="mt-5">
              {method === "reset" ? (
                <ForgotPasswordWidget
                  scope={role === "customer" ? "customer" : "partner"}
                  tone="dark"
                  onCancel={() => setMethod("password")}
                  onDone={() => setMethod("password")}
                />
              ) : method === "otp" ? (
                <OtpAuthWidget
                  purpose={role === "customer" ? "customer_login" : "owner_login"}
                  showNameField={role === "customer"}
                  tone="dark"
                  submitLabel={
                    role === "customer" ? "Verify & Open Storefront" : "Verify & Enter Shop Portal"
                  }
                  onSuccess={() => {
                    router.push(role === "customer" ? "/orders" : "/partner");
                  }}
                />
              ) : (
                <form onSubmit={handlePasswordLogin} className="space-y-4">
                  {errorMsg && (
                    <p
                      role="alert"
                      className="rounded-xl bg-rose-500/15 px-3.5 py-2.5 text-sm font-bold text-rose-200 ring-1 ring-rose-400/40"
                    >
                      {errorMsg}
                    </p>
                  )}
                  {method === "signup" && role === "customer" && (
                    <>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                          Full Name
                        </label>
                        <input
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your full name"
                          className="w-full min-h-[46px] rounded-xl bg-[#0A2238] px-4 py-3 text-base sm:text-sm text-white ring-1 ring-white/15"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                          Mobile Number (10 digits, optional if email provided)
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="98401 22410"
                          className="w-full min-h-[46px] rounded-xl bg-[#0A2238] px-4 py-3 text-base sm:text-sm text-white ring-1 ring-white/15 font-mono"
                        />
                      </div>
                    </>
                  )}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                      {role === "customer" && method === "password"
                        ? "Email or 10-digit Mobile Number"
                        : role === "customer"
                        ? "Email Address (optional if mobile provided)"
                        : "Owner or Worker Email"}
                    </label>
                    <input
                      required={role !== "customer" || method !== "signup" || !phone.trim()}
                      type={role === "customer" && method === "password" ? "text" : "email"}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        role === "customer" && method === "password"
                          ? "you@email.com or 9840122410"
                          : "you@email.com"
                      }
                      className="w-full min-h-[46px] rounded-xl bg-[#0A2238] px-4 py-3 text-base sm:text-sm text-white ring-1 ring-white/15"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#AAB8C5]">
                        Password {method === "signup" ? "(min 8 chars, letters + numbers)" : ""}
                      </label>
                      {method === "password" && (
                        <button
                          type="button"
                          onClick={() => {
                            setMethod("reset");
                            setErrorMsg(null);
                          }}
                          className="min-h-[36px] text-xs font-bold text-[#29D9F2] hover:underline cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        required
                        minLength={method === "signup" ? 8 : 1}
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={method === "signup" ? "e.g. Fish2026" : "••••••••"}
                        className="w-full min-h-[46px] rounded-xl bg-[#0A2238] pl-4 pr-12 py-3 text-base sm:text-sm text-white ring-1 ring-white/15"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-1.5 top-1.5 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#AAB8C5] hover:bg-white/10 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {method === "signup" && (
                      <p className="mt-1 text-[11px] text-[#AAB8C5]">
                        Use at least 8 characters with both letters and numbers. Use Email or Mobile number — no SMS needed to create your account.
                      </p>
                    )}
                  </div>
                  {method === "signup" && role === "customer" && (
                    <label className="flex items-start gap-2 rounded-xl bg-white/[0.04] p-3 text-xs text-[#AAB8C5] ring-1 ring-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={marketingConsent}
                        onChange={(e) => setMarketingConsent(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#29D9F2]"
                      />
                      <span>
                        Send me daily fresh catch offers &amp; discounts by email (optional — unsubscribe in 1 click anytime).
                      </span>
                    </label>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] py-3.5 text-sm font-extrabold text-[#061526] cursor-pointer"
                  >
                    <KeyRound className="h-4 w-4" />
                    {busy
                      ? "Please wait..."
                      : method === "signup"
                      ? "Create Account & Continue"
                      : role === "customer"
                      ? "Sign In to Fisso"
                      : "Sign In to Shop Portal"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#AAB8C5]">
              <Link href="/register" className="text-[#29D9F2] font-bold hover:underline">
                New Shopkeeper? Register Your Shop →
              </Link>
              <Link href="/" className="hover:text-white">
                ← Back to Storefront
              </Link>
            </div>
          </DoubleBezelCard>
        </div>
      </div>
    </div>
  );
}
