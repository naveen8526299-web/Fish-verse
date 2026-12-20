"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag, StatusPill } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { AlertTriangle, MessageSquare } from "lucide-react";
import { toast } from "sonner";

interface TicketRow {
  id: string;
  invoice_number: string;
  shop_name: string;
  customer_name: string;
  customer_phone: string | null;
  subject: string;
  priority: string;
  status: string;
  sla_due_at: string;
  sla_breached: boolean;
  csat_score?: number;
  notes: Array<{ by: string; at: string; text: string }>;
  is_demo: boolean;
}

interface CannedReply {
  id: string;
  title: string;
  language: "en" | "ta";
  body: string;
}

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [canned, setCanned] = useState<CannedReply[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/support", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setTickets(d.tickets || []);
      setCanned(d.cannedReplies || []);
      if (!selectedId && d.tickets?.[0]?.id) setSelectedId(d.tickets[0].id);
    }
  }, [selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = tickets.find((t) => t.id === selectedId) || null;

  const updateTicket = async (payload: Record<string, unknown>, msg: string) => {
    const res = await fetch("/api/admin/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      toast.success(msg);
      setNoteDraft("");
      await load();
    } else {
      const e = (await res.json()) as { error?: string };
      toast.error(e.error || "Action blocked.");
    }
  };

  return (
    <AdminShell
      resource="support"
      title="Support Desk & SLA"
      subtitle="Customer care inbox, SLA breach timers, internal notes & Tamil/English canned replies"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "support", "update") && !user.readOnlySupport;

        return (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-2.5">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full rounded-2xl p-4 text-left ring-1 transition cursor-pointer ${
                    selectedId === t.id
                      ? "bg-cyan-500/10 ring-cyan-400/50"
                      : "bg-[#0A1929] ring-white/10 hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-cyan-200">{t.invoice_number || "General"}</span>
                    <StatusPill status={t.status} />
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-white">{t.subject}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span>{t.customer_name} • {t.shop_name}</span>
                    {t.sla_breached && (
                      <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 font-bold text-rose-200">
                        <AlertTriangle className="h-3 w-3" /> SLA BREACHED
                      </span>
                    )}
                    <DemoTag isDemo={t.is_demo} />
                  </div>
                </button>
              ))}
            </div>

            <div className="lg:col-span-7 space-y-4">
              {selected ? (
                <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold text-white">{selected.subject}</h2>
                      <p className="text-xs text-slate-400">
                        {selected.customer_name} ({selected.customer_phone || "Masked"}) • {selected.shop_name}
                      </p>
                      {selected.csat_score && (
                        <p className="text-xs font-bold text-amber-300 mt-1">CSAT Score: {selected.csat_score} / 5</p>
                      )}
                    </div>
                    {canWrite && (
                      <div className="flex gap-1.5">
                        {(["open", "in_progress", "resolved"] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => void updateTicket({ action: "update_status", ticketId: selected.id, status: st }, `Ticket marked ${st}.`)}
                            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer ${
                              selected.status === st ? "bg-cyan-500 text-[#061526]" : "bg-white/10 text-white"
                            }`}
                          >
                            {st.replace("_", " ")}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Canned Replies (EN + TA) */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                      <MessageSquare className="h-3.5 w-3.5 text-cyan-300" /> 1-Click Canned Replies (EN / தமிழ்)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {canned.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setNoteDraft(c.body)}
                          className="rounded-lg bg-[#061526] px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 ring-1 ring-white/10 hover:ring-cyan-400/40 cursor-pointer"
                        >
                          [{c.language.toUpperCase()}] {c.title}
                        </button>
                      ))}
                    </div>
                  </div>

                  {canWrite && (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Add internal note or insert Tamil/English canned reply..."
                        className="w-full rounded-xl bg-[#061526] px-3 py-2 text-sm text-white ring-1 ring-white/15"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          noteDraft.trim() &&
                          void updateTicket({ action: "add_note", ticketId: selected.id, note: noteDraft.trim() }, "Note added.")
                        }
                        className="min-h-[40px] rounded-xl bg-cyan-500 px-4 text-xs font-bold text-[#061526] cursor-pointer"
                      >
                        Post Note
                      </button>
                    </div>
                  )}

                  <div className="space-y-2 border-t border-white/10 pt-3">
                    {(Array.isArray(selected.notes) ? selected.notes : []).map((n, i) => (
                      <div key={i} className="rounded-xl bg-[#061526] p-3 text-xs">
                        <p className="text-slate-200">{n.text}</p>
                        <p className="mt-1 text-[10px] text-slate-400">{n.by} • {new Date(n.at).toLocaleString("en-IN")}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#0A1929] p-8 text-center text-sm text-slate-400">
                  Select a ticket to inspect details.
                </div>
              )}
            </div>
          </div>
        );
      }}
    </AdminShell>
  );
}
