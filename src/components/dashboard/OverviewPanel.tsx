"use client";

import { useEffect, useState } from "react";
import {
  DEMO_ORDERS,
  DEMO_TV_DEVICES,
  REVENUE_SERIES_DEMO,
  SEAFOOD_CATALOG,
} from "@/data/fishverse";
import type { LiveOrderRecord, LiveStoreState } from "@/lib/store";
import { AnimatedCounter, DemoBadge, DoubleBezelCard } from "@/components/MotionPrimitives";
import {
  IndianRupee,
  ShoppingCart,
  Clock,
  Fish,
  AlertTriangle,
  Tv,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";

export function OverviewPanel({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const [liveStore, setLiveStore] = useState<LiveStoreState | null>(null);

  useEffect(() => {
    fetch("/api/storefront", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: LiveStoreState) => setLiveStore(data))
      .catch(() => {});
  }, []);

  const availableCount = liveStore
    ? liveStore.products.filter((p) => p.available && p.stockGrams > 0).length
    : SEAFOOD_CATALOG.filter((p) => p.status !== "out_of_stock").length;
  const lowStockCount = liveStore
    ? liveStore.products.filter((p) => p.available && p.stockGrams > 0 && p.stockGrams <= 7000).length
    : SEAFOOD_CATALOG.filter((p) => p.status === "low_stock").length;
  const recentOrders: LiveOrderRecord[] = liveStore?.orders ?? DEMO_ORDERS;
  const devices = liveStore?.tvDevices ?? DEMO_TV_DEVICES;
  const maxSales = Math.max(...REVENUE_SERIES_DEMO.map((d) => d.salesINR));

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          {
            label: "Today's Sales (Demo)",
            value: 46820,
            prefix: "₹",
            icon: IndianRupee,
            tone: "text-[#00C9B7]",
          },
          {
            label: "Total Orders (Demo)",
            value: 64,
            prefix: "",
            icon: ShoppingCart,
            tone: "text-[#29D9F2]",
          },
          {
            label: "Pending Orders",
            value: 5,
            prefix: "",
            icon: Clock,
            tone: "text-amber-300",
          },
          {
            label: "Products Available",
            value: availableCount,
            prefix: "",
            icon: Fish,
            tone: "text-[#00C9B7]",
          },
          {
            label: "Low-Stock Products",
            value: lowStockCount,
            prefix: "",
            icon: AlertTriangle,
            tone: "text-rose-300",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl bg-[#0A2238]/90 p-5 ring-1 ring-white/10"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#AAB8C5]">
                  {card.label}
                </span>
                <Icon className={`h-4 w-4 ${card.tone}`} />
              </div>
              <p className="mt-3 font-mono text-2xl font-bold text-white">
                <AnimatedCounter value={card.value} prefix={card.prefix} />
              </p>
            </div>
          );
        })}
      </div>

      {/* Main Grid: Sales Graph + Recent Orders */}
      <div className="grid gap-6 lg:grid-cols-12">
        <DoubleBezelCard tone="dark" className="lg:col-span-7" innerClassName="p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                7-Day Sales Graph
              </h2>
              <p className="text-xs text-[#AAB8C5]">
                Completed sales (bars) vs customer enquiries (labels)
              </p>
            </div>
            <DemoBadge label="Sample Data" />
          </div>

          <div className="mt-6 grid grid-cols-7 gap-3 items-end h-52">
            {REVENUE_SERIES_DEMO.map((d) => {
              const h = Math.round((d.salesINR / maxSales) * 100);
              return (
                <div key={d.day} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="font-mono text-[10px] text-[#AAB8C5]">
                    ₹{(d.salesINR / 1000).toFixed(1)}k
                  </span>
                  <div className="w-full max-w-[38px] h-32 rounded-t-xl bg-white/8 p-0.5 flex items-end">
                    <div
                      style={{ height: `${h}%` }}
                      className="w-full rounded-t-lg bg-gradient-to-t from-[#00C9B7] to-[#29D9F2]"
                    />
                  </div>
                  <span className="text-xs font-semibold text-white">{d.day}</span>
                </div>
              );
            })}
          </div>
        </DoubleBezelCard>

        <DoubleBezelCard tone="dark" className="lg:col-span-5" innerClassName="p-6">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <h2 className="font-display text-lg font-bold text-white">Recent Transactions</h2>
            <button
              type="button"
              onClick={() => onNavigate("orders")}
              className="text-xs font-semibold text-[#29D9F2] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {recentOrders.slice(0, 4).map((ord) => (
              <div
                key={ord.id}
                className="flex items-center justify-between rounded-xl bg-[#061526]/75 p-3.5 ring-1 ring-white/8"
              >
                <div className="min-w-0 pr-3">
                  <p className="text-sm font-semibold text-white truncate">
                    {ord.customerName}
                  </p>
                  <p className="text-xs text-[#AAB8C5] truncate">{ord.itemsSummary}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-sm font-bold text-white">
                    ₹{(ord.finalWeightedTotalINR ?? ord.estimatedTotalINR).toLocaleString("en-IN")}
                  </p>
                  <span className="text-[10px] font-semibold text-[#29D9F2]">{ord.status}</span>
                </div>
              </div>
            ))}
          </div>
        </DoubleBezelCard>
      </div>

      {/* Bottom Row: Top Products, Ad Status, Connected TVs */}
      <div className="grid gap-6 lg:grid-cols-3">
        <DoubleBezelCard tone="dark" innerClassName="p-6">
          <h3 className="font-display text-base font-bold text-white">
            Top-Selling Products (Demo)
          </h3>
          <div className="mt-4 space-y-3">
            {SEAFOOD_CATALOG.slice(0, 3).map((item, idx) => (
              <div key={item.id} className="flex items-center justify-between text-sm">
                <span className="text-[#AAB8C5]">
                  0{idx + 1}. <strong className="text-white">{item.nameEn}</strong>
                </span>
                <span className="font-mono text-xs text-[#00C9B7]">₹{item.pricePerKg}/kg</span>
              </div>
            ))}
          </div>
        </DoubleBezelCard>

        <DoubleBezelCard tone="dark" innerClassName="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">
                AI Advertisement Status
              </h3>
              <Sparkles className="h-4 w-4 text-[#29D9F2]" />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#AAB8C5]">
              2 bilingual Tamil + English campaign previews awaiting owner approval before TV playlist sync.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("ai-ads")}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#29D9F2] hover:underline cursor-pointer"
          >
            Open AI Ad Studio <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </DoubleBezelCard>

        <DoubleBezelCard tone="dark" innerClassName="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">
                Connected TV Devices
              </h3>
              <Tv className="h-4 w-4 text-[#00C9B7]" />
            </div>
            <div className="mt-3 space-y-2">
              {devices.map((tv) => (
                <div key={tv.id} className="flex items-center justify-between text-xs">
                  <span className="text-[#AAB8C5] truncate pr-2">{tv.name}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      tv.status === "online"
                        ? "bg-[#00C9B7]/15 text-[#00C9B7]"
                        : "bg-amber-400/15 text-amber-300"
                    }`}
                  >
                    {tv.status === "online" ? "Online" : "Offline Cache"}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("tv")}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#29D9F2] hover:underline cursor-pointer"
          >
            Manage TV Fleet <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </DoubleBezelCard>
      </div>
    </div>
  );
}
