"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminLeafletMap } from "@/components/admin/AdminLeafletMap";
import { DemoTag, StatusPill } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { toast } from "sonner";

interface DeliveryZone {
  id: string;
  shop_name: string;
  area_name: string;
  pincode: string;
  radius_km: number;
  base_fee_inr: number;
  per_km_fee_inr: number;
  free_above_inr: number;
  own_rider_name: string;
  fallback_provider: string;
  is_demo: boolean;
}

interface ActiveDelivery {
  id: string;
  invoice_number: string;
  shop_name: string;
  pickup_lat: number;
  pickup_lng: number;
  drop_lat: number;
  drop_lng: number;
  area: string;
  provider: string;
  rider_name: string;
  status: string;
  eta_mins: number;
  is_demo: boolean;
}

export default function AdminDeliveryPage() {
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [deliveries, setDeliveries] = useState<ActiveDelivery[]>([]);
  const [assignTarget, setAssignTarget] = useState<{ id: string; riderName: string } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/delivery", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setZones(d.zones || []);
      setDeliveries(d.activeDeliveries || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const assignRider = async (id: string, riderName?: string) => {
    if (!riderName) {
      setAssignTarget({ id, riderName: "Senthil K" });
      return;
    }
    const res = await fetch("/api/admin/delivery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "assign_rider", deliveryId: id, riderName: riderName.trim(), provider: "OWN_RIDER" }),
    });
    if (res.ok) {
      toast.success("Rider assigned & audited.");
      setAssignTarget(null);
      await load();
    } else {
      const e = (await res.json()) as { error?: string };
      toast.error(e.error || "Permission denied.");
    }
  };

  return (
    <AdminShell
      resource="delivery"
      title="Delivery Operations"
      subtitle="Zones, radius & fee slabs + active deliveries map centered on Gandhipuram, Coimbatore"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "delivery", "update") && !user.readOnlySupport;
        return (
          <div className="space-y-6">
            {assignTarget && (
              <div className="rounded-2xl bg-[#0A1929] p-4 ring-2 ring-cyan-500/50 space-y-3">
                <p className="text-xs font-bold text-white">Assign Own Rider</p>
                <input
                  type="text"
                  value={assignTarget.riderName}
                  onChange={(e) => setAssignTarget({ ...assignTarget, riderName: e.target.value })}
                  placeholder="Rider name"
                  className="w-full min-h-[44px] rounded-xl bg-[#061526] px-3 text-base sm:text-sm text-white ring-1 ring-white/15"
                />
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAssignTarget(null)} className="min-h-[44px] rounded-xl bg-white/10 px-4 text-xs font-bold text-white cursor-pointer">
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!assignTarget.riderName.trim()}
                    onClick={() => void assignRider(assignTarget.id, assignTarget.riderName)}
                    className="min-h-[44px] rounded-xl bg-cyan-600 px-4 text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
                  >
                    Save Rider
                  </button>
                </div>
              </div>
            )}
            <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2">
              <p className="text-xs text-slate-400">
                Active pickups &amp; drop pins centered on Gandhipuram, Coimbatore (11.01827, 76.96777)
              </p>
              <AdminLeafletMap
                height={360}
                markers={deliveries.flatMap((d) => [
                  { id: `${d.id}-p`, lat: d.pickup_lat, lng: d.pickup_lng, label: `Pickup: ${d.shop_name}`, sublabel: d.invoice_number, color: "cyan" as const },
                  { id: `${d.id}-d`, lat: d.drop_lat, lng: d.drop_lng, label: `Drop: ${d.area}`, sublabel: `${d.provider} • ${d.eta_mins}m ETA`, color: "emerald" as const },
                ])}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                <h2 className="text-sm font-bold text-white">Active Deliveries</h2>
                {deliveries.map((d) => (
                  <div key={d.id} className="rounded-xl bg-[#061526] p-4 ring-1 ring-white/10 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-cyan-200">{d.invoice_number}</span>
                        <StatusPill status={d.status} />
                        <DemoTag isDemo={d.is_demo} />
                      </div>
                      <p className="text-xs text-slate-300 mt-1">
                        {d.shop_name} → {d.area} • {d.provider} ({d.rider_name || "Unassigned"})
                      </p>
                    </div>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => assignRider(d.id)}
                        className="min-h-[36px] rounded-lg bg-cyan-500 px-3 text-xs font-bold text-[#061526] cursor-pointer"
                      >
                        Assign Rider
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                <h2 className="text-sm font-bold text-white">Shop Delivery Zones &amp; Fee Slabs</h2>
                {zones.map((z) => (
                  <div key={z.id} className="rounded-xl bg-[#061526] p-4 ring-1 ring-white/10 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-sm">{z.shop_name}</span>
                      <DemoTag isDemo={z.is_demo} />
                    </div>
                    <p className="text-xs text-slate-300">
                      {z.area_name} ({z.pincode}) • Radius: <strong>{z.radius_km} km</strong> • Base: ₹{z.base_fee_inr} + ₹{z.per_km_fee_inr}/km
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Free above ₹{z.free_above_inr} • Own Rider: {z.own_rider_name} • Fallback: {z.fallback_provider}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      }}
    </AdminShell>
  );
}
