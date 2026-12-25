"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusPill } from "@/components/admin/AdminBadges";
import { toast } from "sonner";

interface SubPayRow {
  id: string;
  shop_id: string;
  shop_name: string;
  plan_type: string;
  amount: number;
  period_days: number;
  utr_number: string;
  screenshot_url: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  created_at: string;
  verified_by: string | null;
}

export default function AdminPaymentsPage() {
  const [rows, setRows] = useState<SubPayRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/payments?status=${statusFilter}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setRows(d.payments || []);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (id: string, decision: "approved" | "rejected") => {
    const res = await fetch("/api/admin/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, decision, adminNote: notes[id] || "" }),
    });
    if (res.ok) {
      toast.success(decision === "approved" ? "Payment approved — shop plan extended & notified!" : "Payment rejected & shop notified.");
      await load();
    } else {
      const e = (await res.json()) as { error?: string };
      toast.error(e.error || "Action failed.");
    }
  };

  return (
    <AdminShell
      resource="finance"
      title="Subscription Renewal Payments"
      subtitle="Verify pending UTR proofs — approving auto-extends validity, activates shop & fires a live popup to the owner"
    >
      {() => (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {["all", "pending", "approved", "rejected"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold uppercase cursor-pointer ${
                  statusFilter === st ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-300"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {rows.length === 0 ? (
              <div className="rounded-2xl bg-[#0A1929] p-8 text-center text-sm text-slate-400 ring-1 ring-white/10">
                No renewal payment proofs found.
              </div>
            ) : (
              rows.map((p) => (
                <div key={p.id} className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white text-base">{p.shop_name}</span>
                        <StatusPill status={p.status} />
                      </div>
                      <p className="font-mono text-xs text-cyan-200 mt-1">
                        ₹{p.amount} • {p.plan_type} ({p.period_days}d) • UTR: {p.utr_number}
                      </p>
                      <p className="text-[11px] text-slate-400">{new Date(p.created_at).toLocaleString("en-IN")}</p>
                    </div>
                  </div>
                  {p.status === "pending" && (
                    <div className="flex flex-wrap gap-2">
                      <input
                        value={notes[p.id] || ""}
                        onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })}
                        placeholder="Admin verification note (optional)"
                        className="flex-1 min-w-[200px] min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
                      />
                      <button type="button" onClick={() => void decide(p.id, "approved")} className="min-h-[40px] rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white cursor-pointer">
                        Approve &amp; Activate
                      </button>
                      <button type="button" onClick={() => void decide(p.id, "rejected")} className="min-h-[40px] rounded-xl bg-rose-600 px-4 text-xs font-extrabold text-white cursor-pointer">
                        Reject
                      </button>
                    </div>
                  )}
                  {p.admin_note && <p className="text-xs text-slate-300">Note: {p.admin_note}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
