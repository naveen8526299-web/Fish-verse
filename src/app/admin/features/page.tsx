"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { toast } from "sonner";
import { Sliders, ShieldAlert, CheckCircle2, PauseCircle } from "lucide-react";

interface FlagRow {
  key: string;
  label: string;
  enabled_global: boolean;
  description: string;
  updated_at: string;
  updated_by: string | null;
}

export default function AdminFeaturesPage() {
  const [rows, setRows] = useState<FlagRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/features?details=1", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setRows(d.rows || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleFlag = async (key: string, nextVal: boolean) => {
    setBusyKey(key);
    try {
      const res = await fetch("/api/features", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_global", key, enabled: nextVal }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "Could not update feature switch.");
        return;
      }
      setRows((prev) =>
        prev.map((r) => (r.key === key ? { ...r, enabled_global: nextVal } : r))
      );
      toast.success(`${key} turned ${nextVal ? "ON" : "OFF"} live!`);
    } catch {
      toast.error("Network error updating switch.");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <AdminShell
      resource="settings"
      title="Feature Switches"
      subtitle="Toggle Phase 1 & Phase 2 modules live without redeploying — postponed OCR code stays safely preserved"
    >
      {() => (
        <div className="space-y-4">
          <div className="rounded-2xl bg-amber-500/10 p-4 ring-1 ring-amber-400/30 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-100 leading-relaxed">
              <strong>Safe Rollout:</strong> Postponed features like <code>rate_board_ocr</code> and{" "}
              <code>upi_ocr_reader</code> are <strong>flagged OFF</strong> (code untouched). Razorpay
              automatically stays OFF unless server secrets are configured AND its switch is ON.
            </p>
          </div>

          {loading ? (
            <div className="grid gap-3 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-28 rounded-2xl bg-[#0A1929] ring-1 ring-white/10" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {rows.map((f) => {
                const isPostponed = f.key === "rate_board_ocr" || f.key === "upi_ocr_reader";
                return (
                  <div
                    key={f.key}
                    className={`rounded-2xl bg-[#0A1929] p-4 ring-1 flex flex-col justify-between gap-3 ${
                      f.enabled_global ? "ring-emerald-400/35" : "ring-white/10"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Sliders className="h-4 w-4 text-cyan-300 shrink-0" />
                          <h3 className="text-sm font-extrabold text-white">{f.label}</h3>
                          {isPostponed && (
                            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                              PHASE 2
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[11px] text-slate-400">{f.key}</p>
                        <p className="text-xs text-slate-300">{f.description}</p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={f.enabled_global}
                        disabled={busyKey === f.key}
                        onClick={() => void toggleFlag(f.key, !f.enabled_global)}
                        className={`shrink-0 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold cursor-pointer disabled:opacity-50 ${
                          f.enabled_global
                            ? "bg-emerald-500 text-[#031628]"
                            : "bg-slate-800 text-slate-200 ring-1 ring-white/15"
                        }`}
                      >
                        {f.enabled_global ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" /> ON
                          </>
                        ) : (
                          <>
                            <PauseCircle className="h-4 w-4" /> OFF
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
