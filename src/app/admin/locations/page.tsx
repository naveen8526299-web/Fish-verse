"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { hasPerm } from "@/lib/admin-types";
import { MapPin, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { PlatformLocationRow } from "@/lib/locations-db";

export default function AdminLocationsPage() {
  const [locations, setLocations] = useState<PlatformLocationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [cityName, setCityName] = useState("");
  const [areaName, setAreaName] = useState("");
  const [stateName, setStateName] = useState("Tamil Nadu");
  const [pincode, setPincode] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/locations?scope=admin", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setLocations((d.locations || []) as PlatformLocationRow[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cityName,
          areaName,
          state: stateName,
          pincode: pincode || undefined,
          deliverySupported: true,
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(d.error || "Could not add service area.");
        return;
      }
      toast.success(`Added ${areaName}, ${cityName}!`);
      setAreaName("");
      setPincode("");
      void load();
    } finally {
      setSaving(false);
    }
  };

  const toggleEnabled = async (loc: PlatformLocationRow) => {
    const res = await fetch("/api/admin/locations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: loc.id, enabled: !loc.enabled }),
    });
    if (res.ok) {
      toast.success(`${loc.area_name} ${loc.enabled ? "disabled" : "enabled"}!`);
      void load();
    }
  };

  const toggleDelivery = async (loc: PlatformLocationRow) => {
    const res = await fetch("/api/admin/locations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: loc.id, deliverySupported: !loc.delivery_supported }),
    });
    if (res.ok) {
      toast.success(`Updated delivery availability for ${loc.area_name}.`);
      void load();
    }
  };

  const removeLoc = async (loc: PlatformLocationRow) => {
    const res = await fetch(`/api/admin/locations?id=${encodeURIComponent(loc.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast.success(`Removed ${loc.area_name}.`);
      void load();
    }
  };

  const cities = Array.from(new Set(locations.map((l) => l.city_name)));

  return (
    <AdminShell
      resource="settings"
      title="Locations & Service Areas"
      subtitle="Manage Coimbatore localities and expand FissoFish to any city across Tamil Nadu & India"
    >
      {({ user }) => {
        const canCreate = hasPerm(user.permissions, "settings", "create") && !user.readOnlySupport;
        const canUpdate = hasPerm(user.permissions, "settings", "update") && !user.readOnlySupport;
        const canDelete = hasPerm(user.permissions, "settings", "delete") && !user.readOnlySupport;

        return (
          <div className="space-y-5">
            {canCreate && (
              <form
                onSubmit={addLocation}
                className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                    <Plus className="h-4 w-4 text-cyan-300" /> Add City / Service Area
                  </h2>
                  <button
                    type="button"
                    onClick={() => void load()}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white/10 px-3 text-xs font-bold text-white cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    required
                    value={cityName}
                    onChange={(e) => setCityName(e.target.value)}
                    placeholder="City (e.g. Coimbatore, Chennai, Madurai)"
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
                  />
                  <input
                    required
                    value={areaName}
                    onChange={(e) => setAreaName(e.target.value)}
                    placeholder="Area / Locality (e.g. Podanur)"
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
                  />
                  <input
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="State (Tamil Nadu)"
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
                  />
                  <input
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="Pincode (optional)"
                    className="min-h-[42px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-500 px-4 text-xs font-extrabold text-[#061526] cursor-pointer"
                >
                  {saving ? "Saving..." : "Add Service Area"}
                </button>
              </form>
            )}

            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
              <p className="text-xs font-bold text-slate-300">
                Active Cities ({cities.length}): {cities.join(", ") || "None yet"} • Total Areas: {locations.length}
              </p>
              {loading ? (
                <p className="text-xs text-slate-400">Loading locations...</p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {locations.map((loc) => (
                    <div
                      key={loc.id}
                      className="rounded-xl bg-[#061526] p-3.5 ring-1 ring-white/10 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-extrabold text-white flex items-center gap-1.5 truncate">
                          <MapPin className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                          {loc.area_name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {loc.city_name}, {loc.state}
                          {loc.pincode ? ` • ${loc.pincode}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <div className="flex gap-1">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => void toggleEnabled(loc)}
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                                loc.enabled ? "bg-emerald-500/20 text-emerald-200" : "bg-slate-600/40 text-slate-300"
                              }`}
                            >
                              {loc.enabled ? "Active" : "Off"}
                            </button>
                          )}
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => void toggleDelivery(loc)}
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                                loc.delivery_supported ? "bg-cyan-500/20 text-cyan-200" : "bg-amber-500/20 text-amber-200"
                              }`}
                            >
                              {loc.delivery_supported ? "Delivery" : "Pickup"}
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void removeLoc(loc)}
                              aria-label={`Delete ${loc.area_name}`}
                              className="rounded-md bg-rose-500/20 p-1 text-rose-200 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      }}
    </AdminShell>
  );
}
