"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminDataTable } from "@/components/admin/AdminDataTable";
import { downloadCsv, hasPerm } from "@/lib/admin-types";
import { Eye, X } from "lucide-react";

interface AuditRow {
  id: string;
  actor_email: string;
  actor_role: string;
  action: string;
  resource: string;
  entity_id: string;
  old_value: unknown;
  new_value: unknown;
  reason: string;
  ip_address: string;
  created_at: string;
}

export default function AdminAuditLogsPage() {
  const [items, setItems] = useState<AuditRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [resource, setResource] = useState("all");
  const [loading, setLoading] = useState(true);
  const [diffRow, setDiffRow] = useState<AuditRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: "25", search, resource });
      const res = await fetch(`/api/admin/audit-logs?${qs}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
        setTotal(d.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, resource]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminShell
      resource="audit_logs"
      title="Immutable Audit Logs"
      subtitle="Append-only security trail protected by PostgreSQL BEFORE UPDATE OR DELETE trigger"
    >
      {({ user }) => (
        <div className="space-y-4">
          <AdminDataTable
            rows={items}
            total={total}
            page={page}
            limit={25}
            loading={loading}
            onPageChange={setPage}
            onSearchChange={(q) => {
              setSearch(q);
              setPage(1);
            }}
            searchPlaceholder="Search actor email, action, entity ID, reason..."
            canExport={hasPerm(user.permissions, "audit_logs", "export")}
            onExportCsv={() =>
              downloadCsv(
                "fisso-audit-logs.csv",
                ["Timestamp", "Actor", "Role", "Action", "Resource", "Entity", "Reason", "IP"],
                items.map((r) => [r.created_at, r.actor_email, r.actor_role, r.action, r.resource, r.entity_id, r.reason, r.ip_address])
              )
            }
            filters={
              <select
                aria-label="Filter resource"
                value={resource}
                onChange={(e) => {
                  setResource(e.target.value);
                  setPage(1);
                }}
                className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
              >
                <option value="all">All Resources</option>
                <option value="auth">auth</option>
                <option value="shops">shops</option>
                <option value="orders">orders</option>
                <option value="customers">customers</option>
                <option value="finance">finance</option>
                <option value="offers">offers</option>
                <option value="settings">settings</option>
                <option value="admin_users">admin_users</option>
              </select>
            }
            columns={[
              { key: "created_at", label: "Time", render: (r) => <span className="font-mono text-[11px] text-slate-300 whitespace-nowrap">{new Date(r.created_at).toLocaleString("en-IN")}</span> },
              { key: "actor", label: "Actor / Role", render: (r) => <div><p className="text-xs font-bold text-white">{r.actor_email || "system"}</p><p className="text-[10px] text-cyan-300 uppercase">{r.actor_role}</p></div> },
              { key: "action", label: "Action", render: (r) => <span className="font-mono text-xs text-emerald-300">{r.action}</span> },
              { key: "resource", label: "Resource", render: (r) => <span className="text-xs">{r.resource}</span> },
              { key: "entity_id", label: "Entity", render: (r) => <span className="font-mono text-[11px] text-slate-400">{r.entity_id || "—"}</span> },
              { key: "reason", label: "Reason", render: (r) => <span className="text-xs text-slate-300">{r.reason || "—"}</span> },
              {
                key: "diff",
                label: "JSON Diff",
                render: (r) => (
                  <button type="button" onClick={() => setDiffRow(r)} className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[11px] font-bold text-white cursor-pointer">
                    <Eye className="h-3.5 w-3.5" /> Diff
                  </button>
                ),
              },
            ]}
          />

          {diffRow && (
            <div className="fixed inset-0 z-50 flex justify-end bg-black/70">
              <div className="w-full max-w-lg bg-[#0A1929] p-6 overflow-y-auto space-y-4 ring-1 ring-white/15">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-white">Audit JSON Diff</h2>
                  <button type="button" onClick={() => setDiffRow(null)} aria-label="Close diff" className="rounded-lg p-2 hover:bg-white/10 cursor-pointer"><X className="h-5 w-5" /></button>
                </div>
                <p className="font-mono text-xs text-cyan-300">{diffRow.action} • {diffRow.entity_id}</p>
                <div>
                  <p className="text-xs font-bold text-rose-300 mb-1">Old Value</p>
                  <pre className="rounded-xl bg-[#061526] p-3 text-[11px] text-slate-200 overflow-x-auto">{JSON.stringify(diffRow.old_value, null, 2) || "null"}</pre>
                </div>
                <div>
                  <p className="text-xs font-bold text-emerald-300 mb-1">New Value</p>
                  <pre className="rounded-xl bg-[#061526] p-3 text-[11px] text-slate-200 overflow-x-auto">{JSON.stringify(diffRow.new_value, null, 2) || "null"}</pre>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
