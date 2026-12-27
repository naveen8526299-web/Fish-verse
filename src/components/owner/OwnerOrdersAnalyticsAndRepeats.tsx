"use client";

import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Calendar,
  Download,
  Gift,
  Phone,
  Repeat,
  Share2,
  X,
  MessageCircle,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import type { MarketplaceOrder, MarketplaceShop } from "@/lib/marketplace-types";
import { extractIndian10Digits, LIVE_SITE_URL, toWaMeDigits } from "@/lib/marketplace-types";
import { downloadCsv } from "@/lib/admin-types";

function toDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toMonthKey(iso: string): string {
  return toDateKey(iso).slice(0, 7);
}

export function OwnerDailyMonthlyView({
  orders,
  shop,
}: {
  orders: MarketplaceOrder[];
  shop: MarketplaceShop | undefined;
}) {
  const todayKey = toDateKey(new Date().toISOString());
  const thisMonthKey = todayKey.slice(0, 7);
  const [mode, setMode] = useState<"daily" | "weekly" | "monthly">("daily");
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [selectedMonth, setSelectedMonth] = useState(thisMonthKey);

  const weeklyBreakdown = useMemo(() => {
    const out: Array<{ date: string; label: string; orders: number; revenue: number; completed: number }> = [];
    const anchor = new Date(`${selectedDate}T12:00:00`);
    const safeAnchor = Number.isNaN(anchor.getTime()) ? new Date() : anchor;
    for (let i = 6; i >= 0; i--) {
      const d = new Date(safeAnchor);
      d.setDate(d.getDate() - i);
      const key = toDateKey(d.toISOString());
      const matching = orders.filter((o) => toDateKey(o.createdAt) === key);
      out.push({
        date: key,
        label: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" }),
        orders: matching.length,
        revenue: matching.reduce((s, o) => s + Number(o.grandTotal || 0), 0),
        completed: matching.filter((o) => o.orderStatus === "Delivered").length,
      });
    }
    return out;
  }, [orders, selectedDate]);

  const weekStats = useMemo(() => {
    const total = weeklyBreakdown.reduce((s, d) => s + d.orders, 0);
    const revenue = weeklyBreakdown.reduce((s, d) => s + d.revenue, 0);
    const completed = weeklyBreakdown.reduce((s, d) => s + d.completed, 0);
    return { total, revenue, completed, avgPerDay: (total / 7).toFixed(1) };
  }, [weeklyBreakdown]);

  const dayOrders = useMemo(
    () => orders.filter((o) => toDateKey(o.createdAt) === selectedDate),
    [orders, selectedDate]
  );

  const monthOrders = useMemo(
    () => orders.filter((o) => toMonthKey(o.createdAt) === selectedMonth),
    [orders, selectedMonth]
  );

  const dailyBreakdown = useMemo(() => {
    const map = new Map<string, { date: string; day: string; orders: number; revenue: number; completed: number }>();
    for (const o of monthOrders) {
      const key = toDateKey(o.createdAt);
      if (!key) continue;
      const cur = map.get(key) || { date: key, day: key.slice(8), orders: 0, revenue: 0, completed: 0 };
      cur.orders += 1;
      cur.revenue += Number(o.grandTotal || 0);
      if (o.orderStatus === "Delivered") cur.completed += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [monthOrders]);

  const dayStats = useMemo(() => {
    const newCount = dayOrders.filter((o) => o.orderStatus === "Order Received").length;
    const liveCount = dayOrders.filter((o) =>
      ["Cleaning & Cutting", "Sealed & Ready", "Out for Delivery"].includes(o.orderStatus)
    ).length;
    const completedCount = dayOrders.filter((o) => o.orderStatus === "Delivered").length;
    const revenue = dayOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    return { total: dayOrders.length, newCount, liveCount, completedCount, revenue };
  }, [dayOrders]);

  const monthStats = useMemo(() => {
    const revenue = monthOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    const activeDays = Math.max(1, dailyBreakdown.length);
    return {
      total: monthOrders.length,
      revenue,
      completed: monthOrders.filter((o) => o.orderStatus === "Delivered").length,
      avgPerDay: (monthOrders.length / activeDays).toFixed(1),
    };
  }, [monthOrders, dailyBreakdown]);

  const shareDailySummary = () => {
    const msg = `*${shop?.name || "Fisso Partner"} — Daily Summary (${selectedDate})*\nTotal Orders: ${dayStats.total}\n• New: ${dayStats.newCount}\n• Live: ${dayStats.liveCount}\n• Completed: ${dayStats.completedCount}\nTotal Sales: ₹${dayStats.revenue.toLocaleString("en-IN")}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-5">
      {/* Mode Toggle + Picker */}
      <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode("daily")}
            className={`min-h-[48px] rounded-2xl px-5 text-base font-extrabold cursor-pointer ${
              mode === "daily" ? "bg-[#0F2942] text-white" : "bg-slate-100 text-[#0F2942]"
            }`}
          >
            Daily View
          </button>
          <button
            type="button"
            onClick={() => setMode("weekly")}
            className={`min-h-[48px] rounded-2xl px-5 text-base font-extrabold cursor-pointer ${
              mode === "weekly" ? "bg-[#0F2942] text-white" : "bg-slate-100 text-[#0F2942]"
            }`}
          >
            Weekly View
          </button>
          <button
            type="button"
            onClick={() => setMode("monthly")}
            className={`min-h-[48px] rounded-2xl px-5 text-base font-extrabold cursor-pointer ${
              mode === "monthly" ? "bg-[#0F2942] text-white" : "bg-slate-100 text-[#0F2942]"
            }`}
          >
            Monthly View
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode !== "monthly" ? (
            <label className="inline-flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2 ring-1 ring-slate-300">
              <Calendar className="h-5 w-5 text-[#C2410C]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Select date"
                className="bg-transparent font-mono text-base font-bold text-[#0F2942] focus:outline-none"
              />
            </label>
          ) : (
            <label className="inline-flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2 ring-1 ring-slate-300">
              <Calendar className="h-5 w-5 text-[#C2410C]" />
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Select month"
                className="bg-transparent font-mono text-base font-bold text-[#0F2942] focus:outline-none"
              />
            </label>
          )}
          <button
            type="button"
            onClick={shareDailySummary}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#16A34A] px-4 text-sm font-extrabold text-white cursor-pointer"
          >
            <Share2 className="h-4 w-4" /> WhatsApp Report
          </button>
          <button
            type="button"
            onClick={() =>
              mode === "daily"
                ? downloadCsv(
                    `fisso-daily-${selectedDate}.csv`,
                    ["Invoice", "Customer", "Type", "Status", "Payment", "Total INR", "Time"],
                    dayOrders.map((o) => [
                      o.invoiceNumber,
                      o.customerName,
                      o.orderType,
                      o.orderStatus,
                      o.paymentStatus,
                      o.grandTotal,
                      new Date(o.createdAt).toLocaleString("en-IN"),
                    ])
                  )
                : mode === "weekly"
                ? downloadCsv(
                    `fisso-weekly-ending-${selectedDate}.csv`,
                    ["Date", "Total Orders", "Completed", "Revenue INR"],
                    weeklyBreakdown.map((d) => [d.date, d.orders, d.completed, d.revenue])
                  )
                : downloadCsv(
                    `fisso-monthly-${selectedMonth}.csv`,
                    ["Date", "Total Orders", "Completed", "Revenue INR"],
                    dailyBreakdown.map((d) => [d.date, d.orders, d.completed, d.revenue])
                  )
            }
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-slate-100 px-4 text-sm font-extrabold text-[#0F2942] ring-1 ring-slate-300 cursor-pointer"
          >
            <Download className="h-4 w-4" /> CSV
          </button>
        </div>
      </div>

      {mode === "daily" ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: "Total Orders", val: String(dayStats.total), cls: "text-[#0F2942]" },
              { label: "New Orders", val: String(dayStats.newCount), cls: "text-amber-600" },
              { label: "Live Orders", val: String(dayStats.liveCount), cls: "text-sky-700" },
              { label: "Completed", val: String(dayStats.completedCount), cls: "text-[#16A34A]" },
              { label: "Day Sales", val: `₹${dayStats.revenue.toLocaleString("en-IN")}`, cls: "text-[#C2410C]" },
            ].map((k) => (
              <div key={k.label} className="rounded-3xl bg-white p-4 ring-2 ring-slate-200">
                <p className="text-sm font-bold text-slate-600">{k.label}</p>
                <p className={`mt-1 font-mono text-2xl sm:text-3xl font-extrabold ${k.cls}`}>{k.val}</p>
              </div>
            ))}
          </div>

          <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-3">
            <h3 className="font-display text-xl font-extrabold text-[#0F2942]">
              Orders on {selectedDate} ({dayOrders.length})
            </h3>
            {dayOrders.length === 0 ? (
              <p className="text-base text-slate-500 py-6 text-center">No orders recorded on this date.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {dayOrders.map((o) => (
                  <div key={o.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-sm font-extrabold text-[#C25400]">
                        {o.invoiceNumber} • {new Date(o.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                      <p className="text-base font-bold text-[#0F2942]">{o.customerName} • {o.orderType}</p>
                      <p className="text-sm text-slate-600">
                        {o.items.map((i) => `${i.name} (${i.weightGrams}g)`).join(", ")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-lg font-extrabold text-[#0F2942]">₹{o.grandTotal}</p>
                      <span className="inline-block rounded-full bg-slate-100 px-3 py-0.5 text-xs font-extrabold text-[#0F2942]">
                        {o.orderStatus}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : mode === "weekly" ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "7-Day Orders", val: String(weekStats.total), cls: "text-[#0F2942]" },
              { label: "7-Day Sales", val: `₹${weekStats.revenue.toLocaleString("en-IN")}`, cls: "text-[#16A34A]" },
              { label: "Completed", val: String(weekStats.completed), cls: "text-sky-700" },
              { label: "Avg Orders / Day", val: weekStats.avgPerDay, cls: "text-[#C2410C]" },
            ].map((k) => (
              <div key={k.label} className="rounded-3xl bg-white p-4 ring-2 ring-slate-200">
                <p className="text-sm font-bold text-slate-600">{k.label}</p>
                <p className={`mt-1 font-mono text-2xl sm:text-3xl font-extrabold ${k.cls}`}>{k.val}</p>
              </div>
            ))}
          </div>

          <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-4">
            <h3 className="font-display text-xl font-extrabold text-[#0F2942] flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#C2410C]" />
              Weekly Sales Trend (7 days ending {selectedDate})
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" stroke="#475569" fontSize={12} />
                  <YAxis stroke="#475569" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="revenue" name="Sales (₹)" fill="#16A34A" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-base">
                <thead className="border-b-2 border-slate-200 text-sm uppercase text-slate-600">
                  <tr>
                    <th className="py-2 pr-4">Day</th>
                    <th className="py-2 pr-4">Orders</th>
                    <th className="py-2 pr-4">Completed</th>
                    <th className="py-2">Sales (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {weeklyBreakdown.map((d) => (
                    <tr key={d.date}>
                      <td className="py-2.5 pr-4 font-mono font-bold text-[#0F2942]">{d.label}</td>
                      <td className="py-2.5 pr-4 font-mono font-extrabold text-[#C2410C]">{d.orders}</td>
                      <td className="py-2.5 pr-4 font-mono text-[#16A34A]">{d.completed}</td>
                      <td className="py-2.5 font-mono font-extrabold text-[#0F2942]">₹{d.revenue.toLocaleString("en-IN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Month Orders", val: String(monthStats.total), cls: "text-[#0F2942]" },
              { label: "Month Sales", val: `₹${monthStats.revenue.toLocaleString("en-IN")}`, cls: "text-[#16A34A]" },
              { label: "Completed", val: String(monthStats.completed), cls: "text-sky-700" },
              { label: "Avg / Active Day", val: monthStats.avgPerDay, cls: "text-[#C2410C]" },
            ].map((k) => (
              <div key={k.label} className="rounded-3xl bg-white p-4 ring-2 ring-slate-200">
                <p className="text-sm font-bold text-slate-600">{k.label}</p>
                <p className={`mt-1 font-mono text-2xl sm:text-3xl font-extrabold ${k.cls}`}>{k.val}</p>
              </div>
            ))}
          </div>

          <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200 space-y-4">
            <h3 className="font-display text-xl font-extrabold text-[#0F2942] flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#C2410C]" />
              Every Day Orders — {selectedMonth}
            </h3>
            {dailyBreakdown.length === 0 ? (
              <p className="text-base text-slate-500 py-8 text-center">No orders recorded in {selectedMonth}.</p>
            ) : (
              <>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="day" stroke="#475569" fontSize={12} />
                      <YAxis stroke="#475569" fontSize={12} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="orders" name="Orders" fill="#0F2942" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-base">
                    <thead className="border-b-2 border-slate-200 text-sm uppercase text-slate-600">
                      <tr>
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Orders</th>
                        <th className="py-2 pr-4">Completed</th>
                        <th className="py-2">Sales (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dailyBreakdown.map((d) => (
                        <tr key={d.date}>
                          <td className="py-2.5 pr-4 font-mono font-bold text-[#0F2942]">{d.date}</td>
                          <td className="py-2.5 pr-4 font-mono font-extrabold text-[#C2410C]">{d.orders}</td>
                          <td className="py-2.5 pr-4 font-mono text-[#16A34A]">{d.completed}</td>
                          <td className="py-2.5 font-mono font-extrabold text-[#0F2942]">₹{d.revenue.toLocaleString("en-IN")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

interface RepeatCustomerRow {
  phone10: string;
  fullPhone: string;
  name: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string;
  favoriteFish: string;
}

export function OwnerRepeatCustomersTab({
  orders,
  shop,
  onPublishOffer,
}: {
  orders: MarketplaceOrder[];
  shop: MarketplaceShop | undefined;
  onPublishOffer?: (payload: {
    title: string;
    subtitle: string;
    couponCode: string;
    discountType: "flat" | "percent" | "free_delivery";
    discountValue: number;
    minBillAmount: number;
  }) => Promise<void>;
}) {
  const [selected, setSelected] = useState<RepeatCustomerRow | null>(null);
  const [offerPreset, setOfferPreset] = useState<"flat50" | "pct10" | "free_del">("flat50");
  const [customNote, setCustomNote] = useState("");
  const [alsoSaveCoupon, setAlsoSaveCoupon] = useState(false);

  const customers = useMemo<RepeatCustomerRow[]>(() => {
    const map = new Map<
      string,
      {
        phone10: string;
        fullPhone: string;
        name: string;
        count: number;
        spent: number;
        lastAt: string;
        fishCounts: Record<string, number>;
      }
    >();
    for (const o of orders) {
      const p10 = extractIndian10Digits(o.customerPhone);
      if (!p10 || p10.length !== 10) continue;
      const cur = map.get(p10) || {
        phone10: p10,
        fullPhone: o.customerPhone,
        name: o.customerName,
        count: 0,
        spent: 0,
        lastAt: o.createdAt,
        fishCounts: {} as Record<string, number>,
      };
      cur.count += 1;
      cur.spent += Number(o.grandTotal || 0);
      if (new Date(o.createdAt).getTime() > new Date(cur.lastAt).getTime()) {
        cur.lastAt = o.createdAt;
        cur.name = o.customerName;
      }
      for (const it of o.items || []) {
        cur.fishCounts[it.name] = (cur.fishCounts[it.name] || 0) + 1;
      }
      map.set(p10, cur);
    }

    return Array.from(map.values())
      .map((c) => {
        const fav = Object.entries(c.fishCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "Fresh Fish";
        return {
          phone10: c.phone10,
          fullPhone: c.fullPhone,
          name: c.name,
          orderCount: c.count,
          totalSpent: c.spent,
          lastOrderAt: c.lastAt,
          favoriteFish: fav,
        };
      })
      .sort((a, b) => b.orderCount - a.orderCount || b.totalSpent - a.totalSpent);
  }, [orders]);

  const repeatCount = customers.filter((c) => c.orderCount >= 2).length;

  const sendExtraOffer = async () => {
    if (!selected) return;
    const offerLabel =
      offerPreset === "flat50"
        ? "FLAT ₹50 OFF on your next order above ₹499"
        : offerPreset === "pct10"
        ? "EXTRA 10% OFF on your next fresh catch"
        : "FREE EXPRESS DELIVERY on your next order";
    const code =
      offerPreset === "flat50" ? "VIP50" : offerPreset === "pct10" ? "LOYAL10" : "FREEDEL";

    if (alsoSaveCoupon && onPublishOffer) {
      await onPublishOffer({
        title: `Repeat Customer Special: ${offerLabel}`,
        subtitle: `Exclusive thank-you offer from ${shop?.name || "Fisso Partner"}`,
        couponCode: code,
        discountType:
          offerPreset === "flat50" ? "flat" : offerPreset === "pct10" ? "percent" : "free_delivery",
        discountValue: offerPreset === "flat50" ? 50 : offerPreset === "pct10" ? 10 : 0,
        minBillAmount: offerPreset === "flat50" ? 499 : 299,
      });
    }

    const shopUrl = shop ? `${LIVE_SITE_URL}/s/${shop.slug}` : LIVE_SITE_URL;
    const waDigits = toWaMeDigits(selected.phone10);
    const msg = `வணக்கம் ${selected.name}! 🙏\nThank you for ordering ${selected.orderCount} times from *${shop?.name || "our shop"}*!\n\n🎁 *Special Repeat Customer Offer:*\n${offerLabel}\nUse Code: *${code}*\n${customNote ? `Note: ${customNote}\n` : ""}\nOrder today's fresh ${selected.favoriteFish} here: ${shopUrl}`;
    window.open(`https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
    toast.success(`Extra offer WhatsApp ready for ${selected.name}!`);
    setSelected(null);
    setCustomNote("");
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl bg-white p-5 ring-2 ring-slate-200">
          <p className="text-base font-bold text-slate-600">Total Customers</p>
          <p className="mt-1 font-mono text-3xl font-extrabold text-[#0F2942]">{customers.length}</p>
        </div>
        <div className="rounded-3xl bg-white p-5 ring-2 ring-emerald-200 bg-emerald-50/40">
          <p className="text-base font-bold text-emerald-900 flex items-center gap-1.5">
            <Repeat className="h-5 w-5" /> Repeat Customers (2+)
          </p>
          <p className="mt-1 font-mono text-3xl font-extrabold text-[#16A34A]">{repeatCount}</p>
        </div>
      </div>

      {customers.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center ring-2 ring-slate-200">
          <p className="text-xl font-extrabold text-[#0F2942]">No customer history yet.</p>
          <p className="text-base text-slate-600 mt-1">
            Repeat customers appear here automatically after placing orders at your shop.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {customers.map((c) => {
            const isVip = c.orderCount >= 5;
            const isRepeat = c.orderCount >= 2;
            return (
              <div
                key={c.phone10}
                className={`rounded-3xl bg-white p-5 ring-2 shadow-xs space-y-3 ${
                  isVip ? "ring-amber-400" : isRepeat ? "ring-emerald-300" : "ring-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-extrabold text-[#0F2942]">{c.name}</h3>
                      {isVip ? (
                        <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-extrabold text-amber-900">
                          VIP • {c.orderCount} Orders
                        </span>
                      ) : isRepeat ? (
                        <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-extrabold text-emerald-900">
                          REPEAT • {c.orderCount} Orders
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold text-slate-600">
                          1 Order
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-base font-bold text-slate-700 mt-0.5">+91 {c.phone10}</p>
                    <p className="text-sm text-slate-600">
                      Fav: <strong>{c.favoriteFish}</strong> • Last:{" "}
                      {new Date(c.lastOrderAt).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-500">Total Spent</p>
                    <p className="font-mono text-2xl font-extrabold text-[#16A34A]">
                      ₹{c.totalSpent.toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setSelected(c)}
                    className="flex-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#C2410C] px-4 text-base font-extrabold text-white cursor-pointer"
                  >
                    <Gift className="h-5 w-5" /> Send Extra Offer
                  </button>
                  <a
                    href={`tel:+91${c.phone10}`}
                    className="inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl bg-sky-50 px-4 text-base font-extrabold text-sky-900 ring-1 ring-sky-200"
                  >
                    <Phone className="h-4 w-4" /> Call
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/70 p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-3xl bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold text-[#0F2942]">
                Send Extra Offer to {selected.name}
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSelected(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              {selected.orderCount} orders • Total ₹{selected.totalSpent.toLocaleString("en-IN")} • Fav: {selected.favoriteFish}
            </p>
            <div className="space-y-2">
              {(
                [
                  { id: "flat50", label: "FLAT ₹50 OFF (Code: VIP50, min ₹499)" },
                  { id: "pct10", label: "EXTRA 10% OFF (Code: LOYAL10)" },
                  { id: "free_del", label: "FREE EXPRESS DELIVERY (Code: FREEDEL)" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setOfferPreset(opt.id)}
                  className={`w-full min-h-[48px] rounded-2xl px-4 text-left text-sm font-extrabold ring-2 cursor-pointer ${
                    offerPreset === opt.id
                      ? "bg-orange-50 text-[#C25400] ring-[#FC8019]"
                      : "bg-slate-50 text-[#0F2942] ring-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <input
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Optional personal note (Tamil or English)..."
              className="w-full min-h-[48px] rounded-2xl bg-slate-50 px-3.5 text-base ring-1 ring-slate-300"
            />
            <label className="flex items-center gap-2 text-sm font-bold text-[#0F2942] cursor-pointer">
              <input
                type="checkbox"
                checked={alsoSaveCoupon}
                onChange={(e) => setAlsoSaveCoupon(e.target.checked)}
                className="h-4 w-4 accent-[#FC8019]"
              />
              Also publish this coupon live on my storefront
            </label>
            <button
              type="button"
              onClick={() => void sendExtraOffer()}
              className="w-full inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#16A34A] text-base font-extrabold text-white cursor-pointer"
            >
              <MessageCircle className="h-5 w-5" /> Send Offer on WhatsApp
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
