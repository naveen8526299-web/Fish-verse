"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { Megaphone, RefreshCw } from "lucide-react";
import type { ShopAdRow } from "@/lib/categories-db";

export default function AdminAdsPage() {
  const [ads, setAds] = useState<ShopAdRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ads?scope=admin", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        const list = (d.ads || []) as ShopAdRow[];
        setAds(list);
        const map: Record<string, string> = {};
        for (const a of list) map[a.id] = String(a.price_inr || 0);
        setPriceDrafts(map);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateAd = async (id: string, status: "active" | "paused" | "rejected") => {
    const priceInr = Number(priceDrafts[id] || 0);
    const res = await fetch("/api/ads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, priceInr }),
    });
    if (!res.ok) {
      toast.error("Could not update advertisement.");
      return;
    }
    toast.success(`Ad marked ${status}!`);
    void load();
  };

  return (
    <AdminShell
      resource="offers"
      title="Ads & Sponsored Placements"
      subtitle="Approve, price, pause, or reject shop promotional banners and featured listings"
    >
      {() => (
        <div className="space-y-5">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-amber-400" /> All Sponsored Requests ({ads.length})
            </h2>
            {loading ? (
              <p className="text-xs text-slate-400">Loading ads...</p>
            ) : ads.length === 0 ? (
              <p className="text-xs text-slate-400">No shop advertisement requests yet.</p>
            ) : (
              <div className="space-y-3">
                {ads.map((ad) => (
                  <div
                    key={ad.id}
                    className="rounded-xl bg-[#061526] p-4 ring-1 ring-white/10 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-extrabold text-white">
                        {ad.title}{" "}
                        <span className="ml-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase text-amber-200">
                          {ad.status}
                        </span>
                      </p>
                      <p className="text-slate-300">
                        Shop: <strong>{ad.shop_name}</strong> • Placement:{" "}
                        <span className="font-mono">{ad.placement}</span>
                        {ad.target_category ? ` • Category: ${ad.target_category}` : ""}
                      </p>
                      {ad.subtitle && <p className="text-slate-400">{ad.subtitle}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        aria-label="Ad fee INR"
                        value={priceDrafts[ad.id] ?? "0"}
                        onChange={(e) =>
                          setPriceDrafts((prev) => ({ ...prev, [ad.id]: e.target.value }))
                        }
                        className="w-24 min-h-[38px] rounded-lg bg-[#0A1929] px-2.5 font-mono text-xs text-white ring-1 ring-white/15"
                        placeholder="₹ Fee"
                      />
                      <button
                        type="button"
                        onClick={() => void updateAd(ad.id, "active")}
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 font-extrabold text-[#061526] cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateAd(ad.id, "paused")}
                        className="rounded-lg bg-amber-500 px-3 py-1.5 font-extrabold text-[#061526] cursor-pointer"
                      >
                        Pause
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateAd(ad.id, "rejected")}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 font-extrabold text-white cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
