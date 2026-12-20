"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminDataTable } from "@/components/admin/AdminDataTable";
import { DemoTag, StatusPill } from "@/components/admin/AdminBadges";
import { downloadCsv, hasPerm } from "@/lib/admin-types";
import { AlertTriangle, Clock, ShieldAlert, ExternalLink } from "lucide-react";

interface OrderRow {
  id: string;
  invoice_number: string;
  shop_name: string;
  customer_name: string;
  customer_phone: string;
  area: string;
  order_status: string;
  payment_status: string;
  payment_method: string;
  grand_total: number;
  is_late: boolean;
  is_stuck: boolean;
  is_disputed: boolean;
  is_demo: boolean;
  created_at: string;
}

export default function AdminOrdersPage() {
  const [items, setItems] = useState<OrderRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "20",
        search,
        status,
        paymentStatus,
        flaggedOnly: String(flaggedOnly),
      });
      const res = await fetch(`/api/admin/orders?${qs}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
        setTotal(d.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, status, paymentStatus, flaggedOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminShell
      resource="orders"
      title="Live Orders Ops Board"
      subtitle="Monitor Late, Stuck & Disputed orders with server-masked customer PII"
    >
      {({ user }) => (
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
          searchPlaceholder="Search invoice, customer, or shop..."
          canExport={hasPerm(user.permissions, "orders", "export")}
          onExportCsv={() =>
            downloadCsv(
              "fisso-orders.csv",
              ["Invoice", "Shop", "Customer", "Phone (Masked)", "Area", "Status", "Payment", "Total INR", "Flags", "Demo"],
              items.map((o) => [
                o.invoice_number,
                o.shop_name,
                o.customer_name,
                o.customer_phone,
                o.area,
                o.order_status,
                o.payment_status,
                o.grand_total,
                [o.is_late && "LATE", o.is_stuck && "STUCK", o.is_disputed && "DISPUTED"].filter(Boolean).join("|"),
                o.is_demo ? "YES" : "NO",
              ])
            )
          }
          filters={
            <>
              <select
                aria-label="Filter order status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
              >
                <option value="all">All Statuses</option>
                <option value="placed">Placed</option>
                <option value="packing">Packing</option>
                <option value="out_for_delivery">Out for Delivery</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <select
                aria-label="Filter payment status"
                value={paymentStatus}
                onChange={(e) => {
                  setPaymentStatus(e.target.value);
                  setPage(1);
                }}
                className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
              >
                <option value="all">All Payments</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
              </select>
              <label className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#061526] px-3 text-xs font-bold text-amber-200 ring-1 ring-white/15 cursor-pointer">
                <input
                  type="checkbox"
                  checked={flaggedOnly}
                  onChange={(e) => setFlaggedOnly(e.target.checked)}
                  className="h-4 w-4 accent-amber-500"
                />
                Flagged Only
              </label>
            </>
          }
          columns={[
            {
              key: "invoice",
              label: "Invoice",
              render: (o) => (
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="font-mono font-bold text-cyan-200 hover:underline"
                    >
                      {o.invoice_number}
                    </Link>
                    <DemoTag isDemo={o.is_demo} />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {o.is_late && (
                      <span className="inline-flex items-center gap-1 rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold text-orange-200">
                        <Clock className="h-3 w-3" /> LATE
                      </span>
                    )}
                    {o.is_stuck && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                        <AlertTriangle className="h-3 w-3" /> STUCK
                      </span>
                    )}
                    {o.is_disputed && (
                      <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                        <ShieldAlert className="h-3 w-3" /> DISPUTED
                      </span>
                    )}
                  </div>
                </div>
              ),
            },
            { key: "shop_name", label: "Shop", render: (o) => <span className="text-xs font-semibold">{o.shop_name}</span> },
            {
              key: "customer",
              label: "Customer (Masked)",
              render: (o) => (
                <div>
                  <p className="text-xs font-semibold text-white">{o.customer_name}</p>
                  <p className="font-mono text-[11px] text-slate-400">{o.customer_phone}</p>
                </div>
              ),
            },
            { key: "area", label: "Area", render: (o) => <span className="text-xs">{o.area}</span> },
            { key: "order_status", label: "Order", render: (o) => <StatusPill status={o.order_status} /> },
            {
              key: "payment_status",
              label: "Payment",
              render: (o) => (
                <div className="space-y-0.5">
                  <StatusPill status={o.payment_status} />
                  <p className="text-[10px] text-slate-400">{o.payment_method}</p>
                </div>
              ),
            },
            {
              key: "grand_total",
              label: "Total",
              render: (o) => <span className="font-mono text-xs font-bold text-emerald-300">₹{o.grand_total}</span>,
            },
            {
              key: "detail",
              label: "Open",
              render: (o) => (
                <Link
                  href={`/admin/orders/${o.id}`}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white/10 px-2.5 text-xs font-bold text-white"
                >
                  View <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              ),
            },
          ]}
        />
      )}
    </AdminShell>
  );
}
