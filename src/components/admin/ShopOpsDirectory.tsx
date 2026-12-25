"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Crown,
  Download,
  ExternalLink,
  MessageCircle,
  Send,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { downloadCsv } from "@/lib/admin-types";
import { hasValidCoords } from "@/lib/marketplace-types";
import { useHistoryOverlay } from "@/components/navigation/NavigationHistoryProvider";
import { AppBackBar } from "@/components/navigation/AppBackBar";

interface EnrichedShop {
  id: string;
  name: string;
  owner_name: string;
  owner_phone: string;
  area: string;
  city: string;
  pincode: string;
  address: string;
  lat: number | null;
  lng: number | null;
  status: string;
  is_open: boolean;
  shop_categories?: string[];
  halal_certified?: boolean;
  item_count: number;
  last_price_update: string | null;
  plan_type: string;
  effective_sub_status: string;
  days_remaining: number | null;
  current_period_end: string | null;
  next_payment_amount: number;
  deposit_amount_paid: number;
  notification_credits: number;
  is_lifetime_access: boolean;
  total_orders: number;
  revenue_inr: number;
  open_complaints: number;
  customer_rating_avg: number;
  admin_quality_avg: number | null;
  fssai_number: string | null;
}

interface ShopDetailData {
  shop: EnrichedShop | null;
  liveShop: Record<string, unknown> | null;
  products: Array<{
    id: string;
    name: string;
    tamilName: string;
    pricePerKg: number;
    stockGrams: number;
    inStock: boolean;
    waterType: string;
  }>;
  ordersCount: number;
  ordersRevenue: number;
  payments: Array<{
    id: string;
    amount: number;
    plan_type: string;
    utr_number: string;
    status: string;
    created_at: string;
  }>;
  complaints: Array<{
    id: string;
    customer_name: string;
    category: string;
    description: string;
    status: string;
    resolution_note: string | null;
    created_at: string;
  }>;
  reviews: Array<{
    id: string;
    reviewer_type: "customer" | "admin_quality_check";
    reviewer_name: string;
    rating: number;
    comment: string | null;
    is_public: boolean;
    created_at: string;
  }>;
}

type FilterChip =
  | "all"
  | "open"
  | "closed"
  | "no_items"
  | "stale"
  | "trial"
  | "expiring"
  | "expired"
  | "lifetime"
  | "complaints"
  | "cat_fish"
  | "cat_chicken"
  | "cat_mutton"
  | "cat_multi";

export function ShopOpsDirectory() {
  const [shops, setShops] = useState<EnrichedShop[]>([]);
  const [kpis, setKpis] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<FilterChip>("all");
  const [drawerShopId, setDrawerShopId] = useState<string | null>(null);
  useHistoryOverlay(Boolean(drawerShopId), () => setDrawerShopId(null), "admin-shop-ops-drawer");
  const [drawerTab, setDrawerTab] = useState<"overview" | "items" | "subscription" | "complaints" | "reviews">("overview");
  const [detail, setDetail] = useState<ShopDetailData | null>(null);
  const [creditsAdd, setCreditsAdd] = useState("100");
  const [offlineAmt, setOfflineAmt] = useState("499");
  const [qualRating, setQualRating] = useState(5);
  const [qualComment, setQualComment] = useState("");
  const [privNote, setPrivNote] = useState("");

  const loadList = useCallback(async () => {
    const res = await fetch("/api/admin/shop-ops", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setShops(d.shops || []);
      setKpis(d.kpis || {});
    }
  }, []);

  const loadDetail = useCallback(async (sid: string) => {
    const res = await fetch(`/api/admin/shop-ops?shopId=${encodeURIComponent(sid)}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setDetail(d);
      setPrivNote(String(d.shop?.admin_private_notes || ""));
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (drawerShopId) void loadDetail(drawerShopId);
  }, [drawerShopId, loadDetail]);

  const runShopAction = async (payload: Record<string, unknown>, msg: string) => {
    const res = await fetch("/api/admin/shop-ops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const e = (await res.json()) as { error?: string };
      toast.error(e.error || "Action failed.");
      return;
    }
    toast.success(msg);
    await loadList();
    if (drawerShopId) await loadDetail(drawerShopId);
  };

  const filtered = shops.filter((s) => {
    if (filter === "open") return s.is_open;
    if (filter === "closed") return !s.is_open;
    if (filter === "no_items") return s.item_count === 0;
    if (filter === "stale") {
      if (!s.last_price_update) return true;
      return Date.now() - new Date(s.last_price_update).getTime() > 86_400_000;
    }
    if (filter === "trial") return s.effective_sub_status === "trial";
    if (filter === "expiring") return s.effective_sub_status === "expiring_soon";
    if (filter === "expired") return s.effective_sub_status === "expired" || s.effective_sub_status === "grace_period";
    if (filter === "lifetime") return s.effective_sub_status === "lifetime";
    if (filter === "complaints") return s.open_complaints > 0;
    const cats = Array.isArray(s.shop_categories) && s.shop_categories.length > 0 ? s.shop_categories : ["fish"];
    if (filter === "cat_fish") return cats.includes("fish");
    if (filter === "cat_chicken") return cats.includes("chicken");
    if (filter === "cat_mutton") return cats.includes("mutton");
    if (filter === "cat_multi") return cats.length >= 2;
    return true;
  });

  const waHref = (phone: string, text: string) => {
    const d = (phone || "").replace(/\D/g, "").slice(-10);
    return d.length === 10 ? `https://wa.me/91${d}?text=${encodeURIComponent(text)}` : null;
  };

  return (
    <div className="space-y-4">
      {/* 9-KPI Command Strip */}
      <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-9">
        {[
          { label: "Total", val: kpis.total ?? 0, cls: "text-white" },
          { label: "Open Now", val: kpis.openNow ?? 0, cls: "text-emerald-300" },
          { label: "Closed", val: kpis.closedNow ?? 0, cls: "text-slate-300" },
          { label: "No Items", val: kpis.noItems ?? 0, cls: "text-rose-300" },
          { label: "Active/Trial", val: kpis.trialOrActive ?? 0, cls: "text-cyan-300" },
          { label: "Expiring ≤3d", val: kpis.expiringSoon ?? 0, cls: "text-amber-300" },
          { label: "Expired", val: kpis.expired ?? 0, cls: "text-rose-400" },
          { label: "Pending Pay", val: kpis.pendingRenewals ?? 0, cls: "text-orange-300" },
          { label: "Complaints", val: kpis.openComplaints ?? 0, cls: "text-rose-300" },
        ].map((k) => (
          <div key={k.label} className="rounded-xl bg-[#0A1929] p-3 ring-1 ring-white/10">
            <p className="text-[10px] font-bold uppercase text-slate-400">{k.label}</p>
            <p className={`mt-0.5 font-mono text-lg font-extrabold ${k.cls}`}>{k.val}</p>
          </div>
        ))}
      </div>

      {/* Filter Chips + CSV Export */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["open", "Open"],
              ["closed", "Closed"],
              ["no_items", "No Items"],
              ["stale", "Stale Prices (>24h)"],
              ["trial", "Trial"],
              ["expiring", "Expiring Soon"],
              ["expired", "Expired"],
              ["lifetime", "Lifetime"],
              ["complaints", "Open Complaints"],
              ["cat_fish", "🐟 Fish"],
              ["cat_chicken", "🍗 Chicken"],
              ["cat_mutton", "🥩 Mutton"],
              ["cat_multi", "Multi-Category"],
            ] as Array<[FilterChip, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`min-h-[34px] rounded-full px-3 text-[11px] font-bold cursor-pointer ${
                filter === id ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              "fisso-shops-ops.csv",
              ["Shop", "Area", "Open", "Items", "Plan", "Sub Status", "Days Left", "Next Pay INR", "Complaints", "Credits"],
              filtered.map((s) => [
                s.name, s.area, s.is_open ? "OPEN" : "CLOSED", s.item_count,
                s.plan_type, s.effective_sub_status, s.days_remaining ?? "Lifetime",
                s.next_payment_amount, s.open_complaints, s.notification_credits,
              ])
            )
          }
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-cyan-300" /> Export CSV
        </button>
      </div>

      {/* Enriched Live Ops Table */}
      <div className="rounded-2xl bg-[#0A1929] ring-1 ring-white/10 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-[10px] uppercase text-slate-400">
            <tr>
              <th className="p-3.5">Shop &amp; Open Status</th>
              <th className="p-3.5">Items Status</th>
              <th className="p-3.5">Subscription &amp; Next Pay</th>
              <th className="p-3.5">Orders / Complaints</th>
              <th className="p-3.5">Ratings</th>
              <th className="p-3.5">Quick Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400">
                  No shops match this filter.
                </td>
              </tr>
            ) : (
              filtered.map((s) => {
                const wa = waHref(s.owner_phone, `Hi ${s.name}, update from FissoFish Ops: `);
                return (
                  <tr key={s.id} className="hover:bg-white/[0.02]">
                    <td className="p-3.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            s.is_open ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-600/40 text-slate-300"
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${s.is_open ? "bg-emerald-400" : "bg-slate-400"}`} />
                          {s.is_open ? "OPEN" : "CLOSED"}
                        </span>
                        <span className="font-bold text-white">{s.name}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{s.area || s.city || "Area unset"} • {s.pincode || "—"}</p>
                    </td>
                    <td className="p-3.5">
                      {s.item_count === 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-0.5 font-bold text-rose-200">
                          <AlertTriangle className="h-3 w-3" /> 0 Items — Missing!
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-bold text-emerald-200">
                          {s.item_count} Items
                        </span>
                      )}
                      <p className="text-[10px] text-slate-400 mt-1">
                        {s.last_price_update
                          ? `Updated ${new Date(s.last_price_update).toLocaleDateString("en-IN")}`
                          : "No update timestamp"}
                      </p>
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-200">
                          {s.effective_sub_status === "lifetime" ? "LIFETIME" : s.effective_sub_status.replace("_", " ")}
                        </span>
                        <span className="font-mono text-[11px] text-slate-200">
                          {s.is_lifetime_access ? "₹0/mo" : `₹${s.next_payment_amount}`}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {s.is_lifetime_access
                          ? "Never expires"
                          : s.days_remaining !== null && s.days_remaining < 0
                          ? `Expired ${Math.abs(s.days_remaining)}d ago`
                          : `${s.days_remaining ?? 0} days left`}
                        {` • Credits: ${s.notification_credits}`}
                      </p>
                    </td>
                    <td className="p-3.5 font-mono">
                      <span className="text-white font-bold">{s.total_orders} orders</span>
                      {s.open_complaints > 0 && (
                        <span className="ml-2 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                          {s.open_complaints} open
                        </span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <span className="inline-flex items-center gap-0.5 text-amber-300 font-bold">
                        <Star className="h-3 w-3 fill-amber-300" /> {Number(s.customer_rating_avg || 0).toFixed(1)}
                      </span>
                      {s.admin_quality_avg && (
                        <p className="text-[10px] text-cyan-300 font-bold">Fisso Check: {s.admin_quality_avg}★</p>
                      )}
                    </td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDrawerTab("overview");
                            setDrawerShopId(s.id);
                          }}
                          className="rounded-lg bg-cyan-500 px-2.5 py-1.5 text-[11px] font-extrabold text-[#061526] cursor-pointer"
                        >
                          Manage
                        </button>
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/25 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> WA
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Full 5-Tab Shop Details Drawer */}
      {drawerShopId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70">
          <div className="h-full w-full max-w-2xl overflow-y-auto bg-[#061526] shadow-2xl border-l border-white/10">
            <AppBackBar
              title={detail?.shop?.name || "Loading shop..."}
              subtitle="Shop Details & Operations"
              backLabel="Shops"
              theme="dark"
              onBack={() => setDrawerShopId(null)}
            />
            <div className="p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  {detail?.shop?.name || "Loading shop..."}
                </h2>
                <p className="text-xs text-slate-400">
                  {detail?.shop?.area || detail?.shop?.city} • {detail?.shop?.owner_phone}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close drawer"
                onClick={() => {
                  setDrawerShopId(null);
                  setDetail(null);
                }}
                className="rounded-lg bg-white/10 p-2 text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["overview", "items", "subscription", "complaints", "reviews"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDrawerTab(t)}
                  className={`min-h-[36px] rounded-xl px-3 text-xs font-bold uppercase cursor-pointer ${
                    drawerTab === t ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-300"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {drawerTab === "overview" && detail?.shop && (
              <div className="space-y-3 text-xs text-slate-200">
                <div className="rounded-xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-1.5">
                  <p><strong>Address:</strong> {detail.shop.address || "—"}</p>
                  <p><strong>Area / City / Pin:</strong> {detail.shop.area} / {detail.shop.city} / {detail.shop.pincode}</p>
                  <p><strong>FSSAI:</strong> {detail.shop.fssai_number || "Not submitted"}</p>
                  <p><strong>Orders:</strong> {detail.ordersCount} • <strong>Revenue:</strong> ₹{Math.round(detail.ordersRevenue).toLocaleString("en-IN")}</p>
                  {hasValidCoords(detail.shop.lat, detail.shop.lng) && (
                    <a
                      href={`https://www.google.com/maps?q=${detail.shop.lat},${detail.shop.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-cyan-300 underline pt-1"
                    >
                      Verify Pin on Google Maps <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}

            {drawerTab === "items" && detail && (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <p className="text-xs font-bold text-slate-300">{detail.products.length} Fish Items Added</p>
                  <button
                    type="button"
                    onClick={() => void runShopAction({ action: "send_items_reminder", shopId: drawerShopId }, "Add-items reminder popup sent to shop!")}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-amber-500 px-3 text-xs font-extrabold text-[#061526] cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" /> Send Reminder to Add Items
                  </button>
                </div>
                {detail.products.length === 0 ? (
                  <p className="rounded-xl bg-[#0A1929] p-6 text-center text-xs text-rose-300 ring-1 ring-rose-500/30">
                    This shop has added 0 fish items! Click &ldquo;Send Reminder to Add Items&rdquo; above.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {detail.products.map((p) => (
                      <div key={p.id} className="flex items-center justify-between rounded-xl bg-[#0A1929] p-3 ring-1 ring-white/10 text-xs">
                        <div>
                          <p className="font-bold text-white">{p.name} <span className="text-slate-400">({p.tamilName})</span></p>
                          <p className="text-[11px] text-slate-400">{p.waterType} • Stock: {(p.stockGrams / 1000).toFixed(1)} kg</p>
                        </div>
                        <span className={`font-mono font-bold ${p.inStock ? "text-emerald-300" : "text-rose-300"}`}>
                          ₹{p.pricePerKg}/kg
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {drawerTab === "subscription" && detail?.shop && (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-3">
                  <p className="text-xs font-bold text-white">Quick Extend / Set Plan</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => void runShopAction({ action: "extend_sub", shopId: drawerShopId, days: 7 }, "Extended +7 days!")} className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer">+7 Days</button>
                    <button type="button" onClick={() => void runShopAction({ action: "extend_sub", shopId: drawerShopId, days: 30 }, "Extended +30 days!")} className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer">+30 Days</button>
                    <button type="button" onClick={() => void runShopAction({ action: "extend_sub", shopId: drawerShopId, days: 365 }, "Extended +365 days!")} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer">+365 Days</button>
                    <button type="button" onClick={() => void runShopAction({ action: "set_lifetime", shopId: drawerShopId }, "Lifetime Core Access Activated!")} className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-[#061526] cursor-pointer">
                      <Crown className="h-3.5 w-3.5" /> Set Lifetime
                    </button>
                  </div>
                </div>

                {/* Offline Payment Record */}
                <div className="rounded-xl bg-[#0A1929] p-4 ring-1 ring-white/10 flex flex-wrap items-center gap-2">
                  <input type="number" min={0} value={offlineAmt} onChange={(e) => setOfflineAmt(e.target.value)} className="w-28 min-h-[38px] rounded-lg bg-[#061526] px-2.5 font-mono text-xs text-white ring-1 ring-white/15" />
                  <button
                    type="button"
                    onClick={() => void runShopAction({ action: "record_offline_payment", shopId: drawerShopId, amount: Number(offlineAmt), days: 30 }, "Offline payment recorded (+30d)!")}
                    className="min-h-[38px] rounded-lg bg-emerald-600 px-3 text-xs font-extrabold text-white cursor-pointer"
                  >
                    Record Offline Payment (₹)
                  </button>
                </div>

                {/* Notification Credits Top-up */}
                <div className="rounded-xl bg-[#0A1929] p-4 ring-1 ring-cyan-500/30 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-cyan-200">
                    Alert Credits Balance: <strong className="font-mono text-white">{detail.shop.notification_credits}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <input type="number" min={10} value={creditsAdd} onChange={(e) => setCreditsAdd(e.target.value)} className="w-24 min-h-[38px] rounded-lg bg-[#061526] px-2.5 font-mono text-xs text-white ring-1 ring-white/15" />
                    <button
                      type="button"
                      onClick={() => void runShopAction({ action: "topup_credits", shopId: drawerShopId, creditsDelta: Number(creditsAdd) }, `Added +${creditsAdd} notification credits!`)}
                      className="min-h-[38px] rounded-lg bg-cyan-500 px-3 text-xs font-extrabold text-[#061526] cursor-pointer"
                    >
                      Top-up Credits
                    </button>
                  </div>
                </div>
              </div>
            )}

            {drawerTab === "complaints" && detail && (
              <div className="space-y-2.5">
                {detail.complaints.length === 0 ? (
                  <p className="rounded-xl bg-[#0A1929] p-6 text-center text-xs text-slate-400">No complaints for this shop.</p>
                ) : (
                  detail.complaints.map((c) => (
                    <div key={c.id} className="rounded-xl bg-[#0A1929] p-3.5 ring-1 ring-white/10 text-xs space-y-1">
                      <p className="font-bold text-white">{c.category.toUpperCase()} • {c.status.toUpperCase()}</p>
                      <p className="text-slate-300">{c.description}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {drawerTab === "reviews" && detail && (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#0A1929] p-4 ring-1 ring-cyan-500/30 space-y-2.5">
                  <p className="text-xs font-extrabold text-cyan-200">
                    Add FissoFish Quality Rating (Publicly labeled &ldquo;FissoFish Team Check&rdquo;)
                  </p>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" onClick={() => setQualRating(n)} className="cursor-pointer">
                        <Star className={`h-5 w-5 ${n <= qualRating ? "fill-amber-400 text-amber-400" : "text-slate-600"}`} />
                      </button>
                    ))}
                  </div>
                  <textarea rows={2} value={qualComment} onChange={(e) => setQualComment(e.target.value)} placeholder="Hygiene / ice packing / freshness verification note..." className="w-full rounded-lg bg-[#061526] p-2.5 text-xs text-white ring-1 ring-white/15" />
                  <button
                    type="button"
                    onClick={async () => {
                      await runShopAction({ action: "add_quality_rating", shopId: drawerShopId, rating: qualRating, comment: qualComment, isPublic: true }, "FissoFish Quality Rating posted!");
                      setQualComment("");
                    }}
                    className="min-h-[38px] rounded-lg bg-cyan-500 px-4 text-xs font-extrabold text-[#061526] cursor-pointer"
                  >
                    Post Quality Rating
                  </button>
                </div>

                {/* Private Admin Note */}
                <div className="rounded-xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2">
                  <p className="text-xs font-bold text-amber-200">Private Admin Notes (Super Admin only)</p>
                  <textarea rows={2} value={privNote} onChange={(e) => setPrivNote(e.target.value)} className="w-full rounded-lg bg-[#061526] p-2.5 text-xs text-white ring-1 ring-white/15" />
                  <button
                    type="button"
                    onClick={() => void runShopAction({ action: "save_private_note", shopId: drawerShopId, note: privNote }, "Private note saved.")}
                    className="min-h-[36px] rounded-lg bg-white/10 px-3 text-xs font-bold text-white cursor-pointer"
                  >
                    Save Private Note
                  </button>
                </div>

                {/* Reviews List */}
                <div className="space-y-2">
                  {detail.reviews.map((r) => (
                    <div key={r.id} className="flex items-start justify-between gap-2 rounded-xl bg-[#0A1929] p-3 ring-1 ring-white/10 text-xs">
                      <div>
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${r.reviewer_type === "admin_quality_check" ? "bg-cyan-500/20 text-cyan-200" : "bg-emerald-500/20 text-emerald-200"}`}>
                          {r.reviewer_type === "admin_quality_check" ? "FissoFish Quality Rating" : "Customer Review"}
                        </span>
                        <p className="mt-1 font-bold text-white">{r.reviewer_name} • {r.rating}★</p>
                        {r.comment && <p className="text-slate-300">{r.comment}</p>}
                      </div>
                      <button type="button" onClick={() => void runShopAction({ action: "delete_review", reviewId: r.id }, "Review removed.")} className="text-rose-400 p-1 cursor-pointer">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
