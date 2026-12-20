"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminDataTable } from "@/components/admin/AdminDataTable";
import { DemoTag, ReasonConfirmModal, StatusPill } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { Eye, Ban, Trash2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface CustomerRow {
  id: string;
  full_name: string;
  phone_display: string;
  street_address: string;
  area: string;
  pincode: string;
  total_orders: number;
  total_spent: number;
  blocked: boolean;
  delete_requested: boolean;
  delete_status?: string;
  marketing_consent: boolean;
  pii_masked: boolean;
  is_demo: boolean;
}

export default function AdminCustomersPage() {
  const [items, setItems] = useState<CustomerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [deleteOnly, setDeleteOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ row: CustomerRow; action: "block" | "unblock" | "approve_delete" } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "20",
        search,
        deleteOnly: String(deleteOnly),
      });
      const res = await fetch(`/api/admin/customers?${qs}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
        setTotal(d.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, deleteOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  const reveal = async (id: string) => {
    const res = await fetch("/api/admin/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId: id, action: "reveal_pii" }),
    });
    const d = (await res.json()) as { customer?: CustomerRow; error?: string };
    if (!res.ok) {
      toast.error(d.error || "Permission denied.");
      return;
    }
    if (d.customer) {
      setItems((prev) => prev.map((c) => (c.id === id ? d.customer! : c)));
      toast.success("Customer contact revealed & logged.");
    }
  };

  const runAction = async (reason: string) => {
    if (!modal) return;
    const res = await fetch("/api/admin/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId: modal.row.id, action: modal.action, reason }),
    });
    const d = (await res.json()) as { customer?: CustomerRow; error?: string };
    if (!res.ok) {
      toast.error(d.error || "Action blocked.");
      return;
    }
    setModal(null);
    toast.success(`Customer action "${modal.action}" completed & audited.`);
    await load();
  };

  return (
    <AdminShell
      resource="customers"
      title="Customers"
      subtitle="Server-masked PII directory, block/unblock controls & Delete-Account requests queue"
    >
      {({ user }) => {
        const canUnmask = hasPerm(user.permissions, "customers", "unmask_pii");
        const canUpdate = hasPerm(user.permissions, "customers", "update") && !user.readOnlySupport;

        return (
          <div className="space-y-4">
            <AdminDataTable
              rows={items}
              total={total}
              page={page}
              limit={20}
              loading={loading}
              onPageChange={setPage}
              onSearchChange={(q) => {
                setSearch(q);
                setPage(1);
              }}
              searchPlaceholder="Search name, phone, or area..."
              filters={
                <label className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#061526] px-3 text-xs font-bold text-rose-200 ring-1 ring-white/15 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deleteOnly}
                    onChange={(e) => setDeleteOnly(e.target.checked)}
                    className="h-4 w-4 accent-rose-500"
                  />
                  Delete-Account Queue
                </label>
              }
              columns={[
                {
                  key: "name",
                  label: "Customer",
                  render: (c) => (
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{c.full_name}</span>
                      <DemoTag isDemo={c.is_demo} />
                    </div>
                  ),
                },
                {
                  key: "phone",
                  label: "Phone",
                  render: (c) => (
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-200">{c.phone_display}</span>
                      {c.pii_masked && canUnmask && (
                        <button
                          type="button"
                          onClick={() => reveal(c.id)}
                          aria-label={`Reveal contact for ${c.full_name}`}
                          className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 cursor-pointer"
                        >
                          <Eye className="h-3 w-3" /> Reveal
                        </button>
                      )}
                    </div>
                  ),
                },
                {
                  key: "address",
                  label: "Address (Masked)",
                  render: (c) => <span className="text-xs text-slate-300">{c.street_address}</span>,
                },
                {
                  key: "stats",
                  label: "Orders / Spent",
                  render: (c) => (
                    <span className="font-mono text-xs">
                      {c.total_orders} • ₹{Number(c.total_spent || 0).toLocaleString("en-IN")}
                    </span>
                  ),
                },
                {
                  key: "consent",
                  label: "Marketing Consent",
                  render: (c) => (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        c.marketing_consent
                          ? "bg-emerald-500/20 text-emerald-200"
                          : "bg-slate-600/40 text-slate-300"
                      }`}
                    >
                      {c.marketing_consent ? "OPTED IN" : "EXCLUDED"}
                    </span>
                  ),
                },
                {
                  key: "status",
                  label: "Status",
                  render: (c) =>
                    c.delete_requested ? (
                      <StatusPill status={c.delete_status === "completed" ? "completed" : "pending"} />
                    ) : c.blocked ? (
                      <StatusPill status="blocked" />
                    ) : (
                      <StatusPill status="active" />
                    ),
                },
                {
                  key: "actions",
                  label: "Actions",
                  render: (c) =>
                    canUpdate ? (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setModal({ row: c, action: c.blocked ? "unblock" : "block" })}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[11px] font-bold text-white cursor-pointer"
                        >
                          {c.blocked ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                          {c.blocked ? "Unblock" : "Block"}
                        </button>
                        {c.delete_requested && c.delete_status !== "completed" && (
                          <button
                            type="button"
                            onClick={() => setModal({ row: c, action: "approve_delete" })}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-rose-600 px-2.5 text-[11px] font-bold text-white cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Anonymize
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">View only</span>
                    ),
                },
              ]}
            />
            <ReasonConfirmModal
              open={Boolean(modal)}
              title={
                modal?.action === "approve_delete"
                  ? "Approve Account Deletion (Anonymize)"
                  : modal?.action === "block"
                  ? "Block Customer Account"
                  : "Unblock Customer Account"
              }
              description="All customer moderation actions are strictly logged to admin_audit_logs."
              confirmLabel="Confirm"
              danger={modal?.action !== "unblock"}
              onCancel={() => setModal(null)}
              onConfirm={runAction}
            />
          </div>
        );
      }}
    </AdminShell>
  );
}
