"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusPill } from "@/components/admin/AdminBadges";
import { downloadCsv } from "@/lib/admin-types";
import { Download } from "lucide-react";
import { toast } from "sonner";

interface ComplaintRow {
  id: string;
  shop_id: string;
  shop_name: string;
  order_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  category: string;
  description: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  resolution_note: string | null;
  admin_internal_note: string | null;
  created_at: string;
}

export default function AdminComplaintsPage() {
  const [rows, setRows] = useState<ComplaintRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/complaints?status=${statusFilter}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setRows(d.complaints || []);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (id: string, status: ComplaintRow["status"], resolutionNote?: string) => {
    const res = await fetch("/api/admin/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, resolutionNote, notifyShop: Boolean(resolutionNote) }),
    });
    if (res.ok) {
      toast.success("Complaint updated & shop notified.");
      await load();
    } else {
      const e = (await res.json()) as { error?: string };
      toast.error(e.error || "Update failed.");
    }
  };

  return (
    <AdminShell
      resource="support"
      title="Global Complaints Inbox"
      subtitle="Cross-shop customer complaints, status tracking, resolution notes & internal audit notes"
    >
      {() => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {["all", "open", "in_progress", "resolved", "closed"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold uppercase cursor-pointer ${
                    statusFilter === st ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-300"
                  }`}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  "fisso-complaints.csv",
                  ["Shop", "Customer", "Category", "Status", "Description", "Resolution", "Created"],
                  rows.map((r) => [r.shop_name, r.customer_name, r.category, r.status, r.description, r.resolution_note || "", r.created_at])
                )
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white cursor-pointer"
            >
              <Download className="h-4 w-4 text-cyan-300" /> Export CSV
            </button>
          </div>

          <div className="space-y-3">
            {rows.length === 0 ? (
              <div className="rounded-2xl bg-[#0A1929] p-8 text-center text-sm text-slate-400 ring-1 ring-white/10">
                No complaints found for this filter.
              </div>
            ) : (
              rows.map((c) => (
                <div key={c.id} className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{c.shop_name || "Shop"}</span>
                        <StatusPill status={c.status} />
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-200">{c.category}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        By {c.customer_name} {c.customer_phone ? `(${c.customer_phone})` : ""} • {new Date(c.created_at).toLocaleString("en-IN")}
                      </p>
                    </div>
                    <select
                      value={c.status}
                      onChange={(e) => void updateStatus(c.id, e.target.value as ComplaintRow["status"], notes[c.id])}
                      className="min-h-[38px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                  <p className="text-sm text-slate-200">{c.description}</p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={notes[c.id] ?? c.resolution_note ?? ""}
                      onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })}
                      placeholder="Resolution note (sent to shop)..."
                      className="flex-1 min-w-[220px] min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
                    />
                    <button
                      type="button"
                      onClick={() => void updateStatus(c.id, "resolved", notes[c.id] || "Resolved by FissoFish Ops")}
                      className="min-h-[40px] rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white cursor-pointer"
                    >
                      Resolve &amp; Notify
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
