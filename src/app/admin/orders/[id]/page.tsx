"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag, ReasonConfirmModal, StatusPill } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { ArrowLeft, Eye, Phone } from "lucide-react";
import { toast } from "sonner";

interface OrderDetail {
  id: string;
  invoice_number: string;
  shop_name: string;
  customer_name: string;
  customer_phone: string;
  street_address: string;
  area: string;
  pincode: string;
  pii_masked: boolean;
  order_status: string;
  payment_status: string;
  payment_method: string;
  grand_total: number;
  rider_name?: string;
  rider_provider?: string;
  items: Array<{ name: string; category: string; cut: string; grossKg: number; netKg: number; rate: number }>;
  weight_history: Array<{ at: string; item: string; grossKg: number; netKg: number; note: string }>;
  timeline: Array<{ status: string; at: string; by?: string; reason?: string }>;
  is_demo: boolean;
}

export default function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<"cancel" | "refund_request" | "reassign_support" | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/orders?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setOrder(d.order || null);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const revealContact = async () => {
    const res = await fetch("/api/admin/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: id, action: "reveal_pii" }),
    });
    const d = (await res.json()) as { error?: string; order?: OrderDetail };
    if (!res.ok) {
      toast.error(d.error || "Not authorized to reveal PII.");
      return;
    }
    setOrder(d.order || null);
    toast.success("Contact revealed & logged to admin_audit_logs.");
  };

  const runAction = async (action: "cancel" | "refund_request" | "reassign_support", reason: string) => {
    const res = await fetch("/api/admin/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: id, action, reason }),
    });
    const d = (await res.json()) as { error?: string; order?: OrderDetail };
    if (!res.ok) {
      toast.error(d.error || "Action blocked.");
      return;
    }
    setOrder(d.order || null);
    setModal(null);
    toast.success(`Order action "${action}" completed & audited.`);
  };

  return (
    <AdminShell
      resource="orders"
      title={order?.invoice_number || "Order Detail"}
      subtitle="Line items, gross-vs-net weight history, timeline, payment & PII-audited actions"
    >
      {({ user }) => {
        const canUpdate = hasPerm(user.permissions, "orders", "update") && !user.readOnlySupport;
        const canUnmask = hasPerm(user.permissions, "orders", "unmask_pii");

        return (
          <div className="space-y-6">
            <Link
              href="/admin/orders"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/5 px-3 text-xs font-bold text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Orders
            </Link>

            {loading || !order ? (
              <div className="rounded-2xl bg-[#0A1929] p-8 text-center text-sm text-slate-400">
                {loading ? "Loading order…" : "Order not found."}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#0A1929] p-6 ring-1 ring-white/10">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-mono text-2xl font-extrabold text-white">{order.invoice_number}</h2>
                      <StatusPill status={order.order_status} />
                      <StatusPill status={order.payment_status} />
                      <DemoTag isDemo={order.is_demo} />
                    </div>
                    <p className="text-sm text-slate-300">
                      Shop: <strong>{order.shop_name}</strong> • Total:{" "}
                      <strong className="text-emerald-300 font-mono">₹{order.grand_total}</strong> ({order.payment_method})
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 pt-1">
                      <Phone className="h-3.5 w-3.5 text-cyan-300" />
                      <span>{order.customer_name}</span>
                      <span className="font-mono">{order.customer_phone}</span>
                      <span>• {order.street_address}</span>
                      {order.pii_masked && canUnmask && (
                        <button
                          type="button"
                          onClick={revealContact}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-200 ring-1 ring-amber-400/40 cursor-pointer"
                        >
                          <Eye className="h-3 w-3" /> Reveal Contact (Audited)
                        </button>
                      )}
                    </div>
                  </div>
                  {canUpdate && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setModal("refund_request")}
                        className="min-h-[42px] rounded-xl bg-amber-600 px-3.5 text-xs font-bold text-white cursor-pointer"
                      >
                        Create Refund Request
                      </button>
                      <button
                        type="button"
                        onClick={() => setModal("reassign_support")}
                        className="min-h-[42px] rounded-xl bg-cyan-600 px-3.5 text-xs font-bold text-white cursor-pointer"
                      >
                        Reassign to Support
                      </button>
                      <button
                        type="button"
                        onClick={() => setModal("cancel")}
                        className="min-h-[42px] rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white cursor-pointer"
                      >
                        Cancel Order
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                    <h3 className="text-sm font-bold text-white">Line Items &amp; Weight Variance</h3>
                    {(Array.isArray(order.items) ? order.items : []).map((it, i) => (
                      <div key={i} className="rounded-xl bg-[#061526] p-3 text-xs flex justify-between gap-3">
                        <div>
                          <p className="font-bold text-white">{it.name} ({it.cut})</p>
                          <p className="text-slate-400">
                            Gross: {it.grossKg}kg → Net Cleaned: {it.netKg}kg • {it.category}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-emerald-300">₹{it.rate}/kg</span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                    <h3 className="text-sm font-bold text-white">Status Timeline</h3>
                    {(Array.isArray(order.timeline) ? order.timeline : []).map((t, i) => (
                      <div key={i} className="flex items-start justify-between rounded-xl bg-[#061526] p-3 text-xs">
                        <div>
                          <StatusPill status={t.status} />
                          {t.reason && <p className="mt-1 text-slate-300">{t.reason}</p>}
                        </div>
                        <span className="font-mono text-[11px] text-slate-400">
                          {new Date(t.at).toLocaleString("en-IN")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <ReasonConfirmModal
                  open={Boolean(modal)}
                  title={
                    modal === "cancel"
                      ? "Cancel Order"
                      : modal === "refund_request"
                      ? "Create Refund Request"
                      : "Reassign Order to Support"
                  }
                  description="This action is executed server-side and recorded in the immutable audit log."
                  confirmLabel="Confirm"
                  danger={modal === "cancel"}
                  onCancel={() => setModal(null)}
                  onConfirm={(reason) => (modal ? runAction(modal, reason) : undefined)}
                />
              </>
            )}
          </div>
        );
      }}
    </AdminShell>
  );
}
