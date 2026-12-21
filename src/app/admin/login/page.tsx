"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ShieldCheck, Lock, AlertTriangle } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [checking, setChecking] = useState(true);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.authenticated && d?.user?.aal === "aal2") {
          router.replace("/admin");
          return;
        }
        if (d?.authenticated && d?.user?.aal !== "aal2") {
          router.replace(d.user.totpEnabled ? "/admin/mfa-verify" : "/admin/mfa-setup");
          return;
        }
        setNeedsBootstrap(Boolean(d?.needsBootstrap));
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint = needsBootstrap ? "/api/admin/auth/bootstrap" : "/api/admin/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(needsBootstrap ? { fullName, email, password } : { email, password }),
      });
      const data = (await res.json()) as { error?: string; nextStep?: string };
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      router.replace(data.nextStep || "/admin/mfa-setup");
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#040C16] p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#0A1929] p-7 ring-1 ring-white/10 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="relative h-12 w-12 overflow-hidden rounded-2xl ring-2 ring-cyan-400/40 shrink-0">
            <Image src="/icons/customer-logo.webp" alt="Fisso Ops" fill sizes="48px" className="object-cover" />
          </div>
          <div>
            <h1 className="font-display text-xl font-extrabold text-white">Fisso Ops</h1>
            <p className="text-xs font-semibold text-cyan-300">
              {needsBootstrap ? "First Super Admin Setup" : "Restricted Control Center Sign In"}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl bg-cyan-500/10 p-3 text-xs text-cyan-100 ring-1 ring-cyan-400/25">
          <ShieldCheck className="h-4 w-4 text-cyan-300 shrink-0 mt-0.5" />
          <span>
            Role-verified DB sessions + mandatory TOTP 2FA (AAL2) + rate-limited login protection.
          </span>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-500/15 p-3 text-xs text-rose-200 ring-1 ring-rose-400/35">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {checking ? (
          <div className="py-6 text-center text-sm text-slate-400">Checking security status…</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {needsBootstrap && (
              <div>
                <label htmlFor="adm-name" className="block text-xs font-bold text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  id="adm-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Naveen S"
                  className="w-full min-h-[44px] rounded-xl bg-[#061526] px-3.5 text-base sm:text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                />
              </div>
            )}
            <div>
              <label htmlFor="adm-email" className="block text-xs font-bold text-slate-300 mb-1.5">
                Admin Email
              </label>
              <input
                id="adm-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@fisso.in"
                className="w-full min-h-[44px] rounded-xl bg-[#061526] px-3.5 text-base sm:text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
            <div>
              <label htmlFor="adm-pass" className="block text-xs font-bold text-slate-300 mb-1.5">
                Password {needsBootstrap && "(min 8 characters)"}
              </label>
              <input
                id="adm-pass"
                type="password"
                required
                minLength={needsBootstrap ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full min-h-[44px] rounded-xl bg-[#061526] px-3.5 text-base sm:text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 text-sm font-extrabold text-[#061526] hover:bg-cyan-400 disabled:opacity-60 cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              {busy
                ? "Verifying..."
                : needsBootstrap
                ? "Create Super Admin & Setup 2FA"
                : "Continue to 2FA Verification"}
            </button>
          </form>
        )}

        {needsBootstrap && (
          <p className="text-[11px] text-slate-400 leading-relaxed">
            This one-time bootstrap locks permanently after creating the first Super Admin. Additional admins can only be invited by a Super Admin inside Settings.
          </p>
        )}
      </div>
    </div>
  );
}
