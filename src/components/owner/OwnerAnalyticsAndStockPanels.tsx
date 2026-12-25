"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  BarChart3,
  CheckCircle2,
  Download,
  IndianRupee,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Scale,
  Share2,
  Trash2,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import type { MarketplaceProduct, MarketplaceShop } from "@/lib/marketplace-types";
import type { AppLang } from "@/lib/i18n";
import { downloadCsv } from "@/lib/admin-types";

interface AnalyticsResp {
  range: string;
  kpis: {
    completedRevenue: number;
    pendingRevenue: number;
    totalOrders: number;
    completedOrders: number;
    pendingOrders: number;
    totalKgSold: number;
    avgOrderValue: number;
    hasCostData: boolean;
    estimatedGrossProfit: number | null;
    totalCustomers: number;
    repeatCustomers: number;
    repeatRatePct: number;
    deliveryCount: number;
    pickupCount: number;
  };
  dailyTrend: Array<{ day: string; revenue: number; orders: number }>;
  topFish: Array<{ name: string; revenue: number; kgSold: number; orders: number }>;
  topCustomers: Array<{ name: string; phone: string; orders: number; spent: number; lastDate: string }>;
  lowStockItems: Array<{ id: string; name: string; status: string }>;
  slowMovers: Array<{ id: string; name: string; pricePerKg: number }>;
}

export function OwnerAnalyticsDashboard({ shopId, lang }: { shopId: string; lang: AppLang }) {
  const [range, setRange] = useState<"today" | "7d" | "month" | "30d">("7d");
  const [data, setData] = useState<AnalyticsResp | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/partner/analytics?shopId=${encodeURIComponent(shopId)}&range=${range}`, {
        cache: "no-store",
      });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [shopId, range]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = () => {
    if (!data) return;
    downloadCsv(
      `fisso-sales-${range}.csv`,
      ["Day", "Orders", "Completed Revenue INR"],
      data.dailyTrend.map((d) => [d.day, d.orders, d.revenue])
    );
    toast.success(lang === "ta" ? "விற்பனை அறிக்கை பதிவிறக்கம் செய்யப்பட்டது!" : "Sales report CSV downloaded!");
  };

  const k = data?.kpis;
  const maxDayRev = Math.max(1, ...(data?.dailyTrend.map((d) => d.revenue) || [1]));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-4 sm:p-5 ring-2 ring-slate-200">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "today", en: "Today", ta: "இன்று" },
              { id: "7d", en: "7 Days", ta: "7 நாட்கள்" },
              { id: "month", en: "This Month", ta: "இந்த மாதம்" },
              { id: "30d", en: "30 Days", ta: "30 நாட்கள்" },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`min-h-[46px] rounded-2xl px-4 text-sm font-extrabold cursor-pointer ${
                range === r.id ? "bg-[#0F2942] text-white" : "bg-slate-100 text-[#0F2942]"
              }`}
            >
              {lang === "ta" ? r.ta : r.en}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={!data || data.dailyTrend.length === 0}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-extrabold text-white disabled:opacity-50 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          {lang === "ta" ? "CSV பதிவிறக்கு" : "Export CSV"}
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-3xl bg-white ring-2 ring-slate-200" />
          ))}
        </div>
      ) : !k || k.totalOrders === 0 ? (
        <div className="rounded-3xl bg-white p-8 ring-2 ring-slate-200 text-center space-y-2">
          <BarChart3 className="h-10 w-10 text-slate-400 mx-auto" />
          <h3 className="text-lg font-extrabold text-[#0F2942]">
            {lang === "ta" ? "இந்த காலத்தில் ஆர்டர்கள் இல்லை" : "No orders in this period yet"}
          </h3>
          <p className="text-sm text-slate-600">
            {lang === "ta"
              ? "முதல் ஆர்டர் முடிந்தவுடன் விற்பனை, எடை & லாப விவரங்கள் இங்கே தெரியும்."
              : "Sales, weight sold, and top fish stats appear automatically once orders come in."}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: lang === "ta" ? "விற்பனை (முடிந்தவை)" : "Completed Sales", value: `₹${k.completedRevenue.toLocaleString("en-IN")}`, sub: `${k.completedOrders} orders` },
              { label: lang === "ta" ? "மொத்த எடை" : "Total Weight Sold", value: `${k.totalKgSold} kg`, sub: `Avg ₹${k.avgOrderValue}` },
              {
                label: lang === "ta" ? "மதிப்பீட்டு லாபம்" : "Est. Gross Profit",
                value: k.hasCostData && k.estimatedGrossProfit !== null ? `₹${k.estimatedGrossProfit.toLocaleString("en-IN")}` : "—",
                sub: k.hasCostData ? "From buy cost entered" : "Enter buy cost on items",
              },
              { label: lang === "ta" ? "மீண்டும் வரும் வாடிக்கையாளர்" : "Repeat Rate", value: `${k.repeatRatePct}%`, sub: `${k.repeatCustomers}/${k.totalCustomers} repeat` },
            ].map((card) => (
              <div key={card.label} className="rounded-3xl bg-white p-4 ring-2 ring-slate-200 space-y-1">
                <p className="text-xs sm:text-sm font-bold text-slate-600">{card.label}</p>
                <p className="font-mono text-2xl font-extrabold text-[#0F2942]">{card.value}</p>
                <p className="text-xs font-semibold text-emerald-700">{card.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Lightweight daily trend bar chart (zero heavy animations) */}
            <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-3">
              <h3 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-[#FC8019]" />
                {lang === "ta" ? "தினசரி விற்பனை" : "Daily Sales Trend"}
              </h3>
              <div className="space-y-2">
                {data.dailyTrend.map((d) => (
                  <div key={d.day} className="flex items-center gap-3 text-xs font-bold">
                    <span className="w-20 font-mono text-slate-600">{d.day.slice(5)}</span>
                    <div className="flex-1 h-6 rounded-lg bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-[#0F2942] rounded-lg"
                        style={{ width: `${Math.max(4, Math.round((d.revenue / maxDayRev) * 100))}%` }}
                      />
                    </div>
                    <span className="w-20 text-right font-mono text-[#0F2942]">
                      ₹{d.revenue.toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-500">
                Delivery: <strong>{k.deliveryCount}</strong> • Self-Pickup / Walk-in: <strong>{k.pickupCount}</strong>
              </p>
            </div>

            {/* Top 5 Popular Fish */}
            <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-3">
              <h3 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
                <IndianRupee className="h-5 w-5 text-emerald-700" />
                {lang === "ta" ? "அதிகம் விற்கும் 5 மீன்கள்" : "Top 5 Popular Fish"}
              </h3>
              <div className="space-y-2">
                {data.topFish.map((f, idx) => (
                  <div key={f.name} className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-sm">
                    <span className="font-extrabold text-[#0F2942] truncate">
                      {idx + 1}. {f.name}
                    </span>
                    <span className="font-mono font-bold text-emerald-800 shrink-0">
                      ₹{f.revenue.toLocaleString("en-IN")} • {f.kgSold} kg
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-3">
              <h3 className="font-display text-lg font-extrabold text-[#0F2942]">
                {lang === "ta" ? "முக்கிய வாடிக்கையாளர்கள்" : "Top Customers (Your Shop)"}
              </h3>
              <div className="space-y-2">
                {data.topCustomers.slice(0, 6).map((c) => (
                  <div key={c.phone + c.name} className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3.5 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="font-extrabold text-[#0F2942] truncate">{c.name}</p>
                      <p className="text-xs text-slate-600">{c.orders} orders</p>
                    </div>
                    <span className="font-mono font-extrabold text-[#0F2942]">₹{c.spent.toLocaleString("en-IN")}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-3">
              <h3 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                {lang === "ta" ? "குறைந்த இருப்பு / மெதுவான விற்பனை" : "Low Stock & Slow Movers"}
              </h3>
              {data.lowStockItems.length === 0 && data.slowMovers.length === 0 ? (
                <p className="text-sm text-emerald-700 font-semibold">All items healthy &amp; moving well!</p>
              ) : (
                <div className="space-y-2">
                  {data.lowStockItems.map((i) => (
                    <div key={i.id} className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2 text-sm">
                      <span className="font-bold text-rose-900">{i.name}</span>
                      <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white uppercase">
                        {i.status.replace("_", " ")}
                      </span>
                    </div>
                  ))}
                  {data.slowMovers.slice(0, 3).map((s) => (
                    <div key={s.id} className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-sm">
                      <span className="font-bold text-amber-900">{s.name}</span>
                      <span className="text-xs font-bold text-amber-800">0 orders in range</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

interface ProductMetaRow {
  product_id: string;
  pricing_mode: "per_kg" | "custom_packs";
  allow_250g: boolean;
  allow_500g: boolean;
  allow_1kg: boolean;
  price_250g: number | null;
  price_500g: number | null;
  price_1kg: number | null;
  display_unit: "250g" | "500g" | "1kg";
  cost_price_per_kg: number | null;
  cleaning_fee_per_kg: number;
  stock_status: "available" | "limited" | "sold_out";
  stock_tracking_mode: "status_only" | "weight_based";
  available_stock_grams: number | null;
  low_stock_threshold_grams: number;
}

export function OwnerLiveStockAndRateCardPanel({
  shop,
  products,
  lang,
  onProductsChanged,
}: {
  shop: MarketplaceShop;
  products: MarketplaceProduct[];
  lang: AppLang;
  onProductsChanged: () => void;
}) {
  const [metaMap, setMetaMap] = useState<Record<string, ProductMetaRow>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    pricingMode: "per_kg" as "per_kg" | "custom_packs",
    price1kg: "480",
    price500g: "240",
    price250g: "120",
    displayUnit: "1kg" as "250g" | "500g" | "1kg",
    costPricePerKg: "",
    cleaningFeePerKg: "0",
    allow250g: true,
    allow500g: true,
    allow1kg: true,
    stockTrackingMode: "weight_based" as "status_only" | "weight_based",
  });

  const loadMeta = useCallback(async () => {
    const res = await fetch(`/api/commerce?mode=product_meta&shopId=${encodeURIComponent(shop.id)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const d = await res.json();
      const map: Record<string, ProductMetaRow> = {};
      for (const r of (d.items || []) as ProductMetaRow[]) {
        map[r.product_id] = r;
      }
      setMetaMap(map);
    }
  }, [shop.id]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  const adjustStock = async (
    p: MarketplaceProduct,
    payload: { stockStatus?: "available" | "limited" | "sold_out"; deltaGrams?: number; setGrams?: number }
  ) => {
    setBusyId(p.id);
    try {
      const res = await fetch("/api/commerce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust_stock",
          shopId: shop.id,
          productId: p.id,
          productName: p.name,
          currentStockGrams: p.stockGrams,
          stockTrackingMode: payload.deltaGrams !== undefined || payload.setGrams !== undefined ? "weight_based" : undefined,
          ...payload,
        }),
      });
      if (res.ok) {
        await loadMeta();
        onProductsChanged();
        toast.success(`${p.name} updated!`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const resetAllStock = async () => {
    const res = await fetch("/api/commerce", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "bulk_reset_stock", shopId: shop.id, defaultGrams: 10000 }),
    });
    if (res.ok) {
      await loadMeta();
      onProductsChanged();
      toast.success(lang === "ta" ? "அனைத்து மீன்களும் 10 kg இருப்பில் அமைக்கப்பட்டது!" : "All items reset to Available (10 kg)!");
    }
  };

  const shareDailyRateCard = () => {
    const live = products.filter((p) => p.inStock);
    const lines = live.map((p) => {
      const m = metaMap[p.id];
      const p1 = m?.price_1kg ?? p.pricePerKg;
      const p500 = m?.price_500g ?? Math.round(p1 / 2);
      const p250 = m?.price_250g ?? Math.round(p1 / 4);
      return `• ${p.name} (${p.tamilName})\n  250g: ₹${p250} | 500g: ₹${p500} | 1kg: ₹${p1}`;
    });
    const text =
      `🐟 *${shop.name} — Today's Fresh Catch Rates*\n` +
      `📅 ${new Date().toLocaleDateString("en-IN")}\n\n` +
      (lines.length > 0 ? lines.join("\n") : "Rates updating shortly!") +
      `\n\nOrder online: https://fissofish.in/s/${shop.slug}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const openPackEditor = (p: MarketplaceProduct) => {
    const m = metaMap[p.id];
    const p1 = m?.price_1kg ?? p.pricePerKg;
    setEditingId(p.id);
    setDraft({
      pricingMode: m?.pricing_mode || "per_kg",
      price1kg: String(p1),
      price500g: String(m?.price_500g ?? Math.round(p1 / 2)),
      price250g: String(m?.price_250g ?? Math.round(p1 / 4)),
      displayUnit: m?.display_unit || "1kg",
      costPricePerKg: m?.cost_price_per_kg !== null && m?.cost_price_per_kg !== undefined ? String(m.cost_price_per_kg) : "",
      cleaningFeePerKg: String(m?.cleaning_fee_per_kg || 0),
      allow250g: m?.allow_250g !== false,
      allow500g: m?.allow_500g !== false,
      allow1kg: m?.allow_1kg !== false,
      stockTrackingMode: m?.stock_tracking_mode || "weight_based",
    });
  };

  const savePackEditor = async (p: MarketplaceProduct) => {
    setBusyId(p.id);
    try {
      const res = await fetch("/api/commerce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_product_meta",
          shopId: shop.id,
          productId: p.id,
          ...draft,
          price1kg: Number(draft.price1kg),
          price500g: Number(draft.price500g),
          price250g: Number(draft.price250g),
          costPricePerKg: draft.costPricePerKg ? Number(draft.costPricePerKg) : null,
          cleaningFeePerKg: Number(draft.cleaningFeePerKg || 0),
        }),
      });
      if (res.ok) {
        setEditingId(null);
        await loadMeta();
        onProductsChanged();
        toast.success(`Custom pack prices & buy cost saved for ${p.name}!`);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl bg-white p-4 ring-2 ring-slate-200">
        <div>
          <h3 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
            <Scale className="h-5 w-5 text-emerald-700" />
            {lang === "ta" ? "நேரடி இருப்பு & 250g/500g/1kg விலை" : "Live Stock & Custom Pack Pricing"}
          </h3>
          <p className="text-xs text-slate-600">
            {lang === "ta" ? "ஒரே தட்டில் இருப்பு & வாட்ஸ்அப் விலை பட்டியல்." : "One-tap stock status, kg controls & WhatsApp rate card."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={shareDailyRateCard}
            className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-[#25D366] px-4 text-sm font-extrabold text-[#031628] cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            {lang === "ta" ? "WhatsApp விலை பட்டியல்" : "Share Rate Card"}
          </button>
          <button
            type="button"
            onClick={() => void resetAllStock()}
            className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-[#0F2942] px-4 text-sm font-extrabold text-white cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            {lang === "ta" ? "எல்லாம் உள்ளது" : "Mark All In Stock"}
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {products.map((p) => {
          const m = metaMap[p.id];
          const status = m?.stock_status || (p.inStock ? "available" : "sold_out");
          const grams = m?.available_stock_grams ?? p.stockGrams ?? 0;
          const busy = busyId === p.id;
          const isEditing = editingId === p.id;
          const frontPrice =
            draft.displayUnit === "250g"
              ? draft.price250g
              : draft.displayUnit === "500g"
              ? draft.price500g
              : draft.price1kg;

          return (
            <div key={p.id} className="rounded-3xl bg-white p-4 ring-2 ring-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-base font-extrabold text-[#0F2942] truncate">{p.name}</p>
                  <p className="text-xs font-bold text-slate-600">{p.tamilName} • {(grams / 1000).toFixed(1)} kg</p>
                </div>
                <button
                  type="button"
                  onClick={() => (isEditing ? setEditingId(null) : openPackEditor(p))}
                  className="min-h-[40px] rounded-xl bg-cyan-50 px-3 text-xs font-extrabold text-[#0F2942] ring-1 ring-cyan-200 cursor-pointer"
                >
                  {isEditing ? "Close" : "250g/500g/Cost"}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "available", label: lang === "ta" ? "உள்ளது" : "Available", cls: "bg-[#16A34A] text-white" },
                    { id: "limited", label: lang === "ta" ? "குறைவு" : "Limited", cls: "bg-amber-500 text-[#031628]" },
                    { id: "sold_out", label: lang === "ta" ? "தீர்ந்தது" : "Sold Out", cls: "bg-rose-600 text-white" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void adjustStock(p, { stockStatus: st.id })}
                    className={`min-h-[44px] rounded-xl text-xs font-extrabold cursor-pointer ${
                      status === st.id ? st.cls : "bg-slate-100 text-[#0F2942]"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[-1000, -500, 1000, 5000].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    disabled={busy}
                    onClick={() => void adjustStock(p, { deltaGrams: delta })}
                    className="flex-1 min-h-[42px] rounded-xl bg-slate-50 px-2 text-xs font-mono font-extrabold text-[#0F2942] ring-1 ring-slate-300 cursor-pointer"
                  >
                    {delta > 0 ? `+${delta / 1000}kg` : `${delta / 1000}kg`}
                  </button>
                ))}
              </div>

              {isEditing && (
                <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200 space-y-2.5 text-xs">
                  <div className="grid grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="font-bold">250g ₹</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={draft.price250g}
                        onChange={(e) => setDraft({ ...draft, pricingMode: "custom_packs", price250g: e.target.value })}
                        className="w-full min-h-[42px] rounded-lg bg-white px-2 font-mono font-bold ring-1 ring-slate-300"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold">500g ₹</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={draft.price500g}
                        onChange={(e) => setDraft({ ...draft, pricingMode: "custom_packs", price500g: e.target.value })}
                        className="w-full min-h-[42px] rounded-lg bg-white px-2 font-mono font-bold ring-1 ring-slate-300"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold">1kg ₹</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={draft.price1kg}
                        onChange={(e) => {
                          const v = Number(e.target.value || 0);
                          setDraft({
                            ...draft,
                            price1kg: e.target.value,
                            ...(draft.pricingMode === "per_kg"
                              ? { price500g: String(Math.round(v / 2)), price250g: String(Math.round(v / 4)) }
                              : {}),
                          });
                        }}
                        className="w-full min-h-[42px] rounded-lg bg-white px-2 font-mono font-bold ring-1 ring-slate-300"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="font-bold">Front Card Unit</span>
                      <select
                        value={draft.displayUnit}
                        onChange={(e) => setDraft({ ...draft, displayUnit: e.target.value as "250g" | "500g" | "1kg" })}
                        className="w-full min-h-[42px] rounded-lg bg-white px-2 font-bold ring-1 ring-slate-300"
                      >
                        <option value="250g">250 g</option>
                        <option value="500g">500 g</option>
                        <option value="1kg">1 kg</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold">Buy Cost ₹/kg (Private)</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder="Optional"
                        value={draft.costPricePerKg}
                        onChange={(e) => setDraft({ ...draft, costPricePerKg: e.target.value })}
                        className="w-full min-h-[42px] rounded-lg bg-white px-2 font-mono font-bold ring-1 ring-slate-300"
                      />
                    </label>
                  </div>
                  <div className="rounded-xl bg-[#031628] px-3 py-2 text-white flex items-center justify-between">
                    <span className="font-bold text-slate-300">Customer Card Preview:</span>
                    <span className="font-mono font-extrabold text-cyan-300">
                      ₹{frontPrice} / {draft.displayUnit}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void savePackEditor(p)}
                    className="w-full min-h-[44px] rounded-xl bg-[#0F2942] text-sm font-extrabold text-white cursor-pointer"
                  >
                    Save Custom Weights &amp; Cost
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface DeliveryZoneRow {
  id: string;
  zone_name: string;
  zone_type: string;
  min_km: number;
  max_km: number;
  delivery_fee: number;
  min_order_value: number;
  free_above_amount: number | null;
  peak_surcharge_enabled: boolean;
  peak_surcharge_amount: number;
}

export function OwnerDeliveryZonesManager({ shopId }: { shopId: string }) {
  const [zones, setZones] = useState<DeliveryZoneRow[]>([]);
  const [name, setName] = useState("");
  const [minKm, setMinKm] = useState("0");
  const [maxKm, setMaxKm] = useState("3");
  const [fee, setFee] = useState("25");
  const [freeAbove, setFreeAbove] = useState("799");

  const load = useCallback(async () => {
    const res = await fetch(`/api/commerce?mode=delivery_zones&shopId=${encodeURIComponent(shopId)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const d = await res.json();
      setZones(d.zones || []);
    }
  }, [shopId]);

  useEffect(() => {
    void load();
  }, [load]);

  const addZone = async () => {
    if (!name.trim()) return;
    const res = await fetch("/api/commerce", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_delivery_zone",
        shopId,
        zoneName: name.trim(),
        zoneType: "distance",
        minKm: Number(minKm),
        maxKm: Number(maxKm),
        deliveryFee: Number(fee),
        freeAboveAmount: freeAbove ? Number(freeAbove) : null,
      }),
    });
    if (res.ok) {
      setName("");
      await load();
      toast.success("Delivery zone saved!");
    }
  };

  return (
    <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-4">
      <h3 className="font-display text-lg font-extrabold text-[#0F2942] flex items-center gap-2">
        <MapPin className="h-5 w-5 text-[#FC8019]" /> Distance Delivery Zones &amp; Fees
      </h3>
      <div className="grid gap-2 sm:grid-cols-5">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Zone (e.g. 0-3 km)" className="min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-bold ring-1 ring-slate-300" />
        <input type="number" inputMode="numeric" value={minKm} onChange={(e) => setMinKm(e.target.value)} placeholder="Min km" className="min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-mono ring-1 ring-slate-300" />
        <input type="number" inputMode="numeric" value={maxKm} onChange={(e) => setMaxKm(e.target.value)} placeholder="Max km" className="min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-mono ring-1 ring-slate-300" />
        <input type="number" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="Fee ₹" className="min-h-[44px] rounded-xl bg-slate-50 px-3 text-sm font-mono ring-1 ring-slate-300" />
        <button type="button" onClick={() => void addZone()} className="min-h-[44px] rounded-xl bg-[#0F2942] px-4 text-sm font-extrabold text-white inline-flex items-center justify-center gap-1 cursor-pointer">
          <Plus className="h-4 w-4" /> Add Zone
        </button>
      </div>
      <div className="space-y-2">
        {zones.map((z) => (
          <div key={z.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 px-4 py-2.5 text-sm">
            <span className="font-extrabold text-[#0F2942]">
              {z.zone_name} ({z.min_km}–{z.max_km} km)
            </span>
            <div className="flex items-center gap-3">
              <span className="font-mono font-bold text-emerald-700">
                ₹{z.delivery_fee}{z.free_above_amount ? ` • Free > ₹${z.free_above_amount}` : ""}
              </span>
              <button
                type="button"
                aria-label="Delete zone"
                onClick={async () => {
                  await fetch("/api/commerce", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "delete_delivery_zone", shopId, id: z.id }),
                  });
                  await load();
                }}
                className="text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {zones.length === 0 && (
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Uses your shop&apos;s base delivery fee until you add custom tiers above.
          </p>
        )}
      </div>
      <input
        type="number"
        inputMode="numeric"
        value={freeAbove}
        onChange={(e) => setFreeAbove(e.target.value)}
        placeholder="Default Free Delivery Above ₹ (optional)"
        className="w-full sm:w-72 min-h-[42px] rounded-xl bg-slate-50 px-3 text-xs font-mono ring-1 ring-slate-300"
      />
      <p className="text-xs text-slate-500 flex items-center gap-1.5">
        <Package className="h-4 w-4 text-slate-400" /> Customers outside delivery radius are automatically offered Self-Pickup.
      </p>
    </div>
  );
}
