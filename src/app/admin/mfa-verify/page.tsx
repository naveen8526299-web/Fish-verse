"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, AlertTriangle } from "lucide-react";

export default function AdminMfaVerifyPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/auth/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, mode: "verify" }),
      });
      if (res.status === 401) {
        const d = (await res.json()) as { error?: string };
        setError(d.error || "Invalid 6-digit code.");
        return;
      }
      if (!res.ok) {
        setError("Verification failed. Sign in again.");
        return;
      }
      router.replace("/admin");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#040C16] p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#0A1929] p-7 ring-1 ring-white/10 shadow-2xl space-y-5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-6 w-6 text-cyan-400" />
          <h1 className="font-display text-xl font-extrabold text-white">Verify 2FA Code</h1>
        </div>
        <p className="text-sm text-slate-300">
          Enter the 6-digit TOTP code from your authenticator app to upgrade your session to AAL2.
        </p>
        {error && (
          <div role="alert" className="flex items-center gap-2 rounded-xl bg-rose-500/15 p-3 text-xs text-rose-200 ring-1 ring-rose-400/35">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <form onSubmit={handleVerify} className="space-y-4">
          <label htmlFor="mfa-verify-code" className="sr-only">
            6-digit code
          </label>
          <input
            id="mfa-verify-code"
            inputMode="numeric"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            className="w-full min-h-[52px] rounded-xl bg-[#061526] px-4 text-center font-mono text-2xl font-bold tracking-[0.4em] text-white ring-1 ring-white/20 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
          <button
            type="submit"
            disabled={busy || code.length !== 6}
            className="min-h-[46px] w-full rounded-xl bg-cyan-500 text-sm font-extrabold text-[#061526] hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
          >
            {busy ? "Verifying..." : "Verify & Continue"}
          </button>
        </form>
      </div>
    </div>
  );
}
