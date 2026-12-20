"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

interface CouponRow {
  id: string;
  code: string;
  discount_type: string;
  discount_value: number;
  max_discount_inr: number | null;
  min_order_inr: number;
  usage_limit_total: number;
  usage_count: number;
  per_customer_limit: number;
  active: boolean;
  valid_until: string;
  is_demo: boolean;
}

export default function AdminOffersPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [code, setCode] = useState("");
  const [type, setType] = useState<"flat" | "percent">("flat");
  const [value, setValue] = useState(100);
  const [minOrder, setMinOrder] = useState(499);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/offers", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setCoupons(d.coupons || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/offers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create", code, discount_type: type, discount_value: value, min_order_inr: minOrder }),
    });
    if (res.ok) {
      setCode("");
      toast.success("Coupon created (atomic redemption enabled).");
      await load();
    } else {
      const err = (await res.json()) as { error?: string };
      toast.error(err.error || "Failed.");
    }
  };

  return (
    <AdminShell
      resource="offers"
      title="Offers & Platform Coupons"
      subtitle="Atomic DB-checked coupon redemption preventing race-condition double usage"
    >
      {({ user }) => {
        const canCreate = hasPerm(user.permissions, "offers", "create") && !user.readOnlySupport;
        const canUpdate = hasPerm(user.permissions, "offers", "update") && !user.readOnlySupport;
        const canDelete = hasPerm(user.permissions, "offers", "delete") && !user.readOnlySupport;

        return (
          <div className="space-y-6">
            {canCreate && (
              <form onSubmit={createCoupon} className="flex flex-wrap items-end gap-3 rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Coupon Code</label>
                  <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="KOVAI50" className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-sm text-white ring-1 ring-white/15" />
                </div>
                <select aria-label="Discount type" value={type} onChange={(e) => setType(e.target.value as "flat" | "percent")} className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15">
                  <option value="flat">Flat ₹</option>
                  <option value="percent">Percent %</option>
                </select>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Value</label>
                  <input type="number" min={1} value={value} onChange={(e) => setValue(Number(e.target.value))} className="w-24 min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-sm text-white ring-1 ring-white/15" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Min Order (₹)</label>
                  <input type="number" min={0} value={minOrder} onChange={(e) => setMinOrder(Number(e.target.value))} className="w-28 min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-sm text-white ring-1 ring-white/15" />
                </div>
                <button type="submit" className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-500 px-4 text-xs font-extrabold text-[#061526] cursor-pointer">
                  <Plus className="h-4 w-4" /> Create Coupon
                </button>
              </form>
            )}

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {coupons.map((c) => (
                <div key={c.id} className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-lg font-extrabold text-cyan-200">{c.code}</span>
                    <DemoTag isDemo={c.is_demo} />
                  </div>
                  <p className="text-sm font-bold text-white">
                    {c.discount_type === "percent" ? `${c.discount_value}% OFF` : `Flat ₹${c.discount_value} OFF`}
                    {c.max_discount_inr ? ` (cap ₹${c.max_discount_inr})` : ""}
                  </p>
                  <p className="text-xs text-slate-400">
                    Min bill ₹{c.min_order_inr} • Used {c.usage_count} / {c.usage_limit_total} • Limit {c.per_customer_limit}/phone
                  </p>
                  <div className="flex gap-2 pt-2">
                    {canUpdate && (
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/admin/offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "toggle", id: c.id, active: !c.active }) });
                          await load();
                        }}
                        className={`min-h-[36px] rounded-lg px-3 text-xs font-bold cursor-pointer ${c.active ? "bg-emerald-600/20 text-emerald-200" : "bg-slate-600/40 text-slate-300"}`}
                      >
                        {c.active ? "Active" : "Paused"}
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/admin/offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", id: c.id }) });
                          await load();
                        }}
                        aria-label={`Delete ${c.code}`}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-rose-600/20 px-3 text-xs font-bold text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      }}
    </AdminShell>
  );
}
