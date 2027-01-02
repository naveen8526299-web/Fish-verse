"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminLeafletMap } from "@/components/admin/AdminLeafletMap";
import { DemoTag, StatusPill } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { hasValidCoords } from "@/lib/marketplace-types";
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
  const [editingZone, setEditingZone] = useState<DeliveryZone | null>(null);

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
    if (riderName === undefined) {
      setAssignTarget({ id, riderName: "" });
      return;
    }
    if (!riderName.trim()) {
      toast.error("Enter a verified rider name.");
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
      subtitle="Shop-managed delivery zones, self-pickup status & active delivery dispatch"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "delivery", "update") && !user.readOnlySupport;
        return (
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-emerald-500/10 p-4 ring-1 ring-emerald-400/30">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">Mode A • Active</p>
                <p className="text-sm font-extrabold text-white mt-1">Shop-Managed Delivery</p>
                <p className="text-xs text-slate-300 mt-1">Shops fulfil orders with their own staff within configured zones.</p>
              </div>
              <div className="rounded-2xl bg-cyan-500/10 p-4 ring-1 ring-cyan-400/30">
                <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">Mode C • Active</p>
                <p className="text-sm font-extrabold text-white mt-1">Customer Self-Pickup</p>
                <p className="text-xs text-slate-300 mt-1">Customers collect orders directly from open partner shops.</p>
              </div>
              <div className="rounded-2xl bg-amber-500/10 p-4 ring-1 ring-amber-400/30">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">Mode B • Gated OFF</p>
                <p className="text-sm font-extrabold text-white mt-1">FissoFish Central Network</p>
                <p className="text-xs text-slate-300 mt-1">Disabled until verified riders &amp; dispatch SOPs are live. View <a href="/delivery" className="underline text-amber-200">/delivery</a>.</p>
              </div>
            </div>
            {assignTarget && (
              <div className="rounded-2xl bg-[#0A1929] p-4 ring-2 ring-cyan-500/50 space-y-3">
                <p className="text-xs font-bold text-white">Assign Shop-Managed Rider</p>
                <input
                  type="text"
                  value={assignTarget.riderName}
                  onChange={(e) => setAssignTarget({ ...assignTarget, riderName: e.target.value })}
                  placeholder="Enter verified rider name"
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
                Active pickups &amp; drop pins plotted only when real coordinates are recorded on orders
              </p>
              <AdminLeafletMap
                height={360}
                markers={deliveries
                  .filter((d) => hasValidCoords(d.pickup_lat, d.pickup_lng) && hasValidCoords(d.drop_lat, d.drop_lng))
                  .flatMap((d) => [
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
                  <div key={z.id} className="rounded-xl bg-[#061526] p-4 ring-1 ring-white/10 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white text-sm">{z.shop_name}</span>
                      <div className="flex items-center gap-2">
                        <DemoTag isDemo={z.is_demo} />
                        {canWrite && editingZone?.id !== z.id && (
                          <button
                            type="button"
                            onClick={() => setEditingZone({ ...z })}
                            className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                          >
                            Edit Zone
                          </button>
                        )}
                      </div>
                    </div>
                    {editingZone?.id === z.id ? (
                      <div className="grid gap-2 sm:grid-cols-2 pt-1">
                        <label className="text-[11px] text-slate-400">
                          Radius (km)
                          <input type="number" min={1} max={50} value={editingZone.radius_km} onChange={(e) => setEditingZone({ ...editingZone, radius_km: Number(e.target.value) })} className="mt-0.5 w-full min-h-[38px] rounded-lg bg-[#0A1929] px-2 font-mono text-xs text-white ring-1 ring-white/15" />
                        </label>
                        <label className="text-[11px] text-slate-400">
                          Base Fee (₹)
                          <input type="number" min={0} value={editingZone.base_fee_inr} onChange={(e) => setEditingZone({ ...editingZone, base_fee_inr: Number(e.target.value) })} className="mt-0.5 w-full min-h-[38px] rounded-lg bg-[#0A1929] px-2 font-mono text-xs text-white ring-1 ring-white/15" />
                        </label>
                        <label className="text-[11px] text-slate-400">
                          Per-km Fee (₹)
                          <input type="number" min={0} value={editingZone.per_km_fee_inr} onChange={(e) => setEditingZone({ ...editingZone, per_km_fee_inr: Number(e.target.value) })} className="mt-0.5 w-full min-h-[38px] rounded-lg bg-[#0A1929] px-2 font-mono text-xs text-white ring-1 ring-white/15" />
                        </label>
                        <label className="text-[11px] text-slate-400">
                          Free Above (₹)
                          <input type="number" min={0} value={editingZone.free_above_inr} onChange={(e) => setEditingZone({ ...editingZone, free_above_inr: Number(e.target.value) })} className="mt-0.5 w-full min-h-[38px] rounded-lg bg-[#0A1929] px-2 font-mono text-xs text-white ring-1 ring-white/15" />
                        </label>
                        <label className="text-[11px] text-slate-400">
                          Own Rider Name
                          <input value={editingZone.own_rider_name || ""} onChange={(e) => setEditingZone({ ...editingZone, own_rider_name: e.target.value })} className="mt-0.5 w-full min-h-[38px] rounded-lg bg-[#0A1929] px-2 text-xs text-white ring-1 ring-white/15" />
                        </label>
                        <label className="text-[11px] text-slate-400">
                          3PL Fallback
                          <select value={editingZone.fallback_provider} onChange={(e) => setEditingZone({ ...editingZone, fallback_provider: e.target.value })} className="mt-0.5 w-full min-h-[38px] rounded-lg bg-[#0A1929] px-2 text-xs font-bold text-white ring-1 ring-white/15">
                            <option value="PORTER_2W">PORTER_2W</option>
                            <option value="RAPIDO_PARCEL">RAPIDO_PARCEL</option>
                            <option value="SHIPROCKET_QUICK">SHIPROCKET_QUICK</option>
                            <option value="OWN_RIDER">OWN_RIDER</option>
                          </select>
                        </label>
                        <div className="sm:col-span-2 flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await fetch("/api/admin/delivery", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "update_zone",
                                  zoneId: editingZone.id,
                                  radiusKm: editingZone.radius_km,
                                  baseFeeInr: editingZone.base_fee_inr,
                                  perKmFeeInr: editingZone.per_km_fee_inr,
                                  freeAboveInr: editingZone.free_above_inr,
                                  ownRiderName: editingZone.own_rider_name,
                                  fallbackProvider: editingZone.fallback_provider,
                                }),
                              });
                              if (res.ok) {
                                toast.success("Delivery zone updated & synced to storefront!");
                                setEditingZone(null);
                                await load();
                              } else {
                                const err = (await res.json()) as { error?: string };
                                toast.error(err.error || "Could not save zone.");
                              }
                            }}
                            className="min-h-[38px] rounded-lg bg-emerald-600 px-4 text-xs font-extrabold text-white cursor-pointer"
                          >
                            Save Zone
                          </button>
                          <button type="button" onClick={() => setEditingZone(null)} className="min-h-[38px] rounded-lg bg-white/10 px-3 text-xs font-bold text-white cursor-pointer">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="text-xs text-slate-300">
                          {z.area_name || "Area unset"} ({z.pincode || "—"}) • Radius: <strong>{z.radius_km} km</strong> • Base: ₹{z.base_fee_inr} + ₹{z.per_km_fee_inr}/km
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Free above ₹{z.free_above_inr} • Own Rider: {z.own_rider_name || "Unassigned"} • Fallback: {z.fallback_provider}
                        </p>
                      </>
                    )}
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
