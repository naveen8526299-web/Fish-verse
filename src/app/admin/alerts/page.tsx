"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag, StatusPill } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { toast } from "sonner";

interface AlertRow {
  id: string;
  severity: string;
  category: string;
  title: string;
  detail: string;
  status: string;
  is_demo: boolean;
  created_at: string;
}

export default function AdminAlertsPage() {
  const [items, setItems] = useState<AlertRow[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/alerts", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setItems(d.items || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (alertId: string, action: "acknowledge" | "resolve") => {
    const res = await fetch("/api/admin/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alertId, action }),
    });
    if (res.ok) {
      toast.success(`Alert ${action}d & audited.`);
      await load();
    }
  };

  return (
    <AdminShell
      resource="alerts"
      title="Automated Alerts"
      subtitle="Payment spikes, cancellation thresholds, offline shops & security events"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "alerts", "update") && !user.readOnlySupport;
        return (
          <div className="space-y-3">
            {items.length === 0 ? (
              <div className="rounded-2xl bg-[#0A1929] p-8 text-center text-sm text-slate-400">
                No alerts triggered.
              </div>
            ) : (
              items.map((a) => (
                <div key={a.id} className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={a.severity} />
                      <StatusPill status={a.status} />
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-200">{a.category}</span>
                      <DemoTag isDemo={a.is_demo} />
                    </div>
                    <h2 className="text-base font-bold text-white">{a.title}</h2>
                    <p className="text-xs text-slate-300">{a.detail}</p>
                    <p className="text-[10px] font-mono text-slate-500">{new Date(a.created_at).toLocaleString("en-IN")}</p>
                  </div>
                  {canWrite && a.status !== "resolved" && (
                    <div className="flex gap-2">
                      {a.status === "open" && (
                        <button type="button" onClick={() => void act(a.id, "acknowledge")} className="min-h-[38px] rounded-xl bg-amber-600 px-3 text-xs font-bold text-white cursor-pointer">
                          Acknowledge
                        </button>
                      )}
                      <button type="button" onClick={() => void act(a.id, "resolve")} className="min-h-[38px] rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white cursor-pointer">
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        );
      }}
    </AdminShell>
  );
}
