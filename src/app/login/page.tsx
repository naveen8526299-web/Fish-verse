"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, KeyRound, Lock, ShieldCheck, Store, UserCheck, Users } from "lucide-react";
import { FishverseLogo } from "@/components/FishverseLogo";
import { BackButton } from "@/components/BackButton";
import { DoubleBezelCard } from "@/components/MotionPrimitives";
import { OtpAuthWidget } from "@/components/auth/OtpAuthWidget";

type RoleMode = "customer" | "owner" | "staff";
type AuthMethod = "otp" | "password";

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<RoleMode>("customer");
  const [method, setMethod] = useState<AuthMethod>("otp");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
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
      router.push("/owner");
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
            Sign in with Email or Mobile OTP.
          </h1>
          <p className="text-sm leading-relaxed text-[#AAB8C5]">
            Verified accounts for Customers, Shopkeepers, Owners, and Staff Workers — backed by Neon Postgres with zero-overwrite concurrency.
          </p>
          <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10 text-xs text-[#AAB8C5] space-y-2">
            <div className="flex items-center gap-2 text-[#29D9F2] font-semibold">
              <ShieldCheck className="h-4 w-4" /> Real Postgres Sessions &amp; Role Security
            </div>
            <p>
              Customers verify via Email, SMS, or Message OTP to sync saved addresses and bills. Shopkeepers &amp; workers authenticate strictly into their own shop workspace.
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
                      if (r.id === "customer") setMethod("otp");
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors cursor-pointer ${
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

            {role !== "customer" && (
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setMethod("otp")}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold cursor-pointer ring-1 ${
                    method === "otp"
                      ? "bg-white/15 text-white ring-[#29D9F2]"
                      : "bg-white/[0.03] text-[#AAB8C5] ring-white/10"
                  }`}
                >
                  OTP Sign In (Email / Mobile)
                </button>
                <button
                  type="button"
                  onClick={() => setMethod("password")}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold cursor-pointer ring-1 ${
                    method === "password"
                      ? "bg-white/15 text-white ring-[#29D9F2]"
                      : "bg-white/[0.03] text-[#AAB8C5] ring-white/10"
                  }`}
                >
                  Password Sign In
                </button>
              </div>
            )}

            <div className="mt-5">
              {method === "otp" || role === "customer" ? (
                <OtpAuthWidget
                  purpose={role === "customer" ? "customer_login" : "owner_login"}
                  showNameField={role === "customer"}
                  tone="dark"
                  submitLabel={
                    role === "customer" ? "Verify & Open Storefront" : "Verify & Enter Shop Portal"
                  }
                  onSuccess={() => {
                    router.push(role === "customer" ? "/" : "/owner");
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
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                      Owner or Worker Email
                    </label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl bg-[#0A2238] px-4 py-3 text-sm text-white ring-1 ring-white/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                      Password
                    </label>
                    <input
                      required
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl bg-[#0A2238] px-4 py-3 text-sm text-white ring-1 ring-white/15"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] py-3.5 text-sm font-extrabold text-[#061526] cursor-pointer"
                  >
                    <KeyRound className="h-4 w-4" />
                    {busy ? "Signing In..." : "Sign In to Shop Portal"}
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
