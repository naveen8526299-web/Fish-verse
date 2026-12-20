"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, AlertTriangle } from "lucide-react";

export default function AdminMfaSetupPage() {
  const router = useRouter();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [secret, setSecret] = useState<string>("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/auth/mfa", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace("/admin/login");
          return;
        }
        const d = (await r.json()) as {
          totpEnabled?: boolean;
          aal?: string;
          qrDataUrl?: string;
          secret?: string;
        };
        if (d.totpEnabled) {
          router.replace(d.aal === "aal2" ? "/admin" : "/admin/mfa-verify");
          return;
        }
        setQrDataUrl(d.qrDataUrl || null);
        setSecret(d.secret || "");
      })
      .catch(() => {});
  }, [router]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/auth/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, mode: "setup" }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Invalid code.");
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
          <ShieldCheck className="h-6 w-6 text-emerald-400" />
          <h1 className="font-display text-xl font-extrabold text-white">Mandatory 2FA Setup</h1>
        </div>
        <p className="text-sm text-slate-300">
          Scan this QR code in Google Authenticator, Authy, or 1Password, then enter the 6-digit code to activate AAL2 access.
        </p>

        {qrDataUrl && (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrDataUrl} alt="TOTP MFA setup QR code" className="h-48 w-48" />
          </div>
        )}

        {secret && (
          <div className="rounded-xl bg-[#061526] p-3 ring-1 ring-white/10">
            <p className="text-[11px] font-semibold text-slate-400 mb-1">Manual Setup Key</p>
            <p className="font-mono text-xs text-cyan-200 break-all select-all">{secret}</p>
          </div>
        )}

        {error && (
          <div role="alert" className="flex items-center gap-2 rounded-xl bg-rose-500/15 p-3 text-xs text-rose-200 ring-1 ring-rose-400/35">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <label htmlFor="mfa-code" className="sr-only">
            6-digit authenticator code
          </label>
          <input
            id="mfa-code"
            inputMode="numeric"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            className="w-full min-h-[52px] rounded-xl bg-[#061526] px-4 text-center font-mono text-2xl font-bold tracking-[0.4em] text-white ring-1 ring-white/20 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
          <button
            type="submit"
            disabled={busy || code.length !== 6}
            className="min-h-[46px] w-full rounded-xl bg-emerald-500 text-sm font-extrabold text-[#061526] hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
          >
            {busy ? "Verifying..." : "Activate 2FA & Enter Fisso Ops"}
          </button>
        </form>
      </div>
    </div>
  );
}
