"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  DEMO_ORDERS,
  DEMO_SHOPS,
  PRICING_PLANS,
  REVENUE_SERIES_DEMO,
  SEAFOOD_CATALOG,
  StockStatus,
} from "@/data/fishverse";
import type { LiveOrderRecord, LiveStoreState } from "@/lib/store";
import { DemoBadge, DoubleBezelCard } from "@/components/MotionPrimitives";
import { QrCode, Check, Eye, ShoppingBag, Users, Tag, Settings } from "lucide-react";

export function ProductsAndInventoryPanel({ mode }: { mode: "products" | "inventory" }) {
  const [items, setItems] = useState(SEAFOOD_CATALOG);

  const cycleStatus = (id: string) => {
    const order: StockStatus[] = ["in_stock", "low_stock", "out_of_stock"];
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = order[(order.indexOf(item.status) + 1) % order.length];
        return {
          ...item,
          status: next,
          stockKg: next === "out_of_stock" ? 0 : next === "low_stock" ? 4.5 : 28.0,
        };
      })
    );
  };

  return (
    <DoubleBezelCard tone="dark" innerClassName="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            {mode === "products" ? "Seafood Catalog & Daily Rates" : "Live Stock & Cold-Room Levels"}
          </h2>
          <p className="text-xs text-[#AAB8C5]">
            Click any availability pill to preview live storefront & POS stock synchronization.
          </p>
        </div>
        <DemoBadge label="Demo Catalog" />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-[#AAB8C5]">
              <th className="py-3 pr-4">Species</th>
              <th className="py-3 pr-4">Category</th>
              <th className="py-3 pr-4">Rate / kg</th>
              <th className="py-3 pr-4">Stock (kg)</th>
              <th className="py-3">Availability</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="py-3.5 pr-4">
                  <p className="font-semibold text-white">{item.nameEn}</p>
                  <p className="text-xs text-[#29D9F2]">{item.nameTa}</p>
                </td>
                <td className="py-3.5 pr-4 text-xs text-[#AAB8C5]">{item.category}</td>
                <td className="py-3.5 pr-4 font-mono font-semibold text-white">
                  ₹{item.pricePerKg}
                </td>
                <td className="py-3.5 pr-4 font-mono text-xs text-[#AAB8C5]">
                  {item.stockKg.toFixed(1)} kg
                </td>
                <td className="py-3.5">
                  <button
                    type="button"
                    onClick={() => cycleStatus(item.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                      item.status === "in_stock"
                        ? "bg-[#00C9B7]/15 text-[#00C9B7]"
                        : item.status === "low_stock"
                        ? "bg-amber-400/15 text-amber-300"
                        : "bg-rose-400/15 text-rose-300"
                    }`}
                  >
                    {item.status === "in_stock"
                      ? "In Stock"
                      : item.status === "low_stock"
                      ? "Low Stock"
                      : "Sold Out"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DoubleBezelCard>
  );
}

export function OrdersPanel() {
  const [orders, setOrders] = useState<LiveOrderRecord[]>(DEMO_ORDERS);

  useEffect(() => {
    fetch("/api/storefront", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: LiveStoreState) => {
        if (Array.isArray(data.orders)) setOrders(data.orders);
      })
      .catch(() => {});
  }, []);

  const approveWeigh = async (id: string) => {
    try {
      const res = await fetch("/api/storefront", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approveOrderId: id }),
      });
      const json = (await res.json()) as LiveStoreState;
      if (res.ok && Array.isArray(json.orders)) {
        setOrders(json.orders);
        toast.success(`Order ${id} weight approved and marked Ready.`);
      }
    } catch {
      toast.error("Could not update order status.");
    }
  };

  return (
    <DoubleBezelCard tone="dark" innerClassName="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            Customer Orders & Weight Approvals
          </h2>
          <p className="text-xs text-[#AAB8C5]">
            Final scaled weights differing from estimate prompt customer approval before completion.
          </p>
        </div>
        <DemoBadge label="Sample Orders" />
      </div>

      <div className="space-y-3">
        {orders.map((ord) => (
          <div
            key={ord.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-[#061526] p-4 ring-1 ring-white/10"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#29D9F2]">{ord.id}</span>
                <span className="text-sm font-bold text-white">{ord.customerName}</span>
                <span className="text-xs text-[#AAB8C5]">• {ord.placedAt}</span>
              </div>
              <p className="text-xs text-[#AAB8C5]">{ord.itemsSummary}</p>
              <p className="text-[11px] text-[#00C9B7]">
                {ord.fulfillment} • {ord.paymentMethod}
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-[11px] text-[#AAB8C5]">
                  Est ₹{ord.estimatedTotalINR.toLocaleString("en-IN")}
                </p>
                <p className="font-mono text-base font-bold text-white">
                  Final ₹
                  {(ord.finalWeightedTotalINR ?? ord.estimatedTotalINR).toLocaleString("en-IN")}
                </p>
              </div>
              {ord.weighingApprovalRequired && !ord.weighingApproved ? (
                <button
                  type="button"
                  onClick={() => approveWeigh(ord.id)}
                  className="rounded-full bg-[#29D9F2] px-3.5 py-2 text-[11px] font-bold text-[#061526] cursor-pointer"
                >
                  Simulate Customer Approval
                </button>
              ) : (
                <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white">
                  {ord.status}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </DoubleBezelCard>
  );
}

export function AnalyticsPanel() {
  const totalSales = REVENUE_SERIES_DEMO.reduce((s, d) => s + d.salesINR, 0);
  const totalViews = REVENUE_SERIES_DEMO.reduce((s, d) => s + d.enquiries, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#0A2238] p-5 ring-1 ring-white/10">
          <p className="text-xs text-[#AAB8C5] flex items-center gap-1.5">
            <ShoppingBag className="h-3.5 w-3.5 text-[#00C9B7]" /> Completed Sales (7d Demo)
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-white">
            ₹{totalSales.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-2xl bg-[#0A2238] p-5 ring-1 ring-white/10">
          <p className="text-xs text-[#AAB8C5] flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5 text-[#29D9F2]" /> Views & Enquiries (Separate)
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#29D9F2]">{totalViews}</p>
        </div>
        <div className="rounded-2xl bg-[#0A2238] p-5 ring-1 ring-white/10">
          <p className="text-xs text-[#AAB8C5]">QR Storefront Scans (Demo)</p>
          <p className="mt-2 font-mono text-2xl font-bold text-white">418</p>
        </div>
        <div className="rounded-2xl bg-[#0A2238] p-5 ring-1 ring-white/10">
          <p className="text-xs text-[#AAB8C5]">Repeat Customers (Demo)</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#00C9B7]">68%</p>
        </div>
      </div>

      <DoubleBezelCard tone="dark" innerClassName="p-6">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <h2 className="font-display text-lg font-bold text-white">
            Views & Enquiries vs Verified Completed Sales
          </h2>
          <DemoBadge label="Sample Analytics" />
        </div>
        <p className="mt-4 text-xs text-[#AAB8C5]">
          FISHVERSE strictly separates non-transactional interest (product views, QR scans, enquiries) from completed, receipt-backed sales.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-7">
          {REVENUE_SERIES_DEMO.map((d) => (
            <div key={d.day} className="rounded-xl bg-[#061526] p-3 text-center ring-1 ring-white/8">
              <p className="text-xs font-bold text-white">{d.day}</p>
              <p className="mt-2 font-mono text-xs text-[#00C9B7]">
                ₹{(d.salesINR / 1000).toFixed(1)}k
              </p>
              <p className="mt-1 text-[10px] text-[#29D9F2]">{d.enquiries} views</p>
            </div>
          ))}
        </div>
      </DoubleBezelCard>
    </div>
  );
}

export function SimpleModulePanel({
  tab,
  activeShopIndex,
}: {
  tab: string;
  activeShopIndex: number;
}) {
  const shop = DEMO_SHOPS[activeShopIndex] ?? DEMO_SHOPS[0];

  if (tab === "storefront") {
    return (
      <DoubleBezelCard tone="dark" innerClassName="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              QR Storefront Configuration
            </h2>
            <p className="font-mono text-xs text-[#29D9F2]">fishverse.com/s/{shop.slug}</p>
          </div>
          <Link
            href={`/s/${shop.slug}`}
            className="rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-5 py-2.5 text-xs font-bold text-[#061526]"
          >
            Open Customer Storefront
          </Link>
        </div>
        <div className="flex items-center gap-6 rounded-2xl bg-[#061526] p-5 ring-1 ring-white/10">
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white text-[#061526]">
            <QrCode className="h-14 w-14" />
          </div>
          <div className="text-xs text-[#AAB8C5] space-y-1">
            <p className="text-sm font-bold text-white">{shop.name}</p>
            <p>{shop.branch}</p>
            <p>Hours: {shop.hours}</p>
          </div>
        </div>
      </DoubleBezelCard>
    );
  }

  const metaMap: Record<
    string,
    { title: string; icon: typeof Users; rows: { k: string; v: string }[] }
  > = {
    "shop-profile": {
      title: "Shop Profile & Branches",
      icon: Settings,
      rows: [
        { k: "Primary Brand", v: shop.name },
        { k: "Branch Location", v: shop.branch },
        { k: "Operating Hours", v: shop.hours },
        { k: "Active Plan (Demo)", v: shop.plan },
      ],
    },
    customers: {
      title: "Customer Directory (Demo)",
      icon: Users,
      rows: [
        { k: "Aravind Subramanian", v: "14 orders • Favorite: Vanjaram" },
        { k: "Priya Narayanan", v: "9 orders • Favorite: Tiger Prawns" },
        { k: "Meenakshi Restaurant", v: "B2B Standing Catch • Weekly" },
      ],
    },
    offers: {
      title: "Offers & Festive Discounts",
      icon: Tag,
      rows: [
        { k: "FRESH10", v: "10% off on orders above ₹1,000 (Demo)" },
        { k: "SUNDAYCATCH", v: "₹110 off per kg on Seer Fish" },
      ],
    },
    team: {
      title: "Staff & Cashier Accounts",
      icon: Users,
      rows: [
        { k: "Karthikeyan M", v: "Owner • Full Studio Access" },
        { k: "Vignesh R", v: "Counter Cashier • POS Billing Role" },
        { k: "Divya S", v: "Storefront & TV Signage Manager" },
      ],
    },
    settings: {
      title: "Workspace & Subscription Settings",
      icon: Settings,
      rows: [
        { k: "Proposed Plan", v: `${shop.plan} (₹${PRICING_PLANS[1].priceMonthlyINR}/mo Demo)` },
        { k: "Tenant Isolation", v: "Stage 2 Supabase Row Level Security Planned" },
        { k: "Payment Gateway", v: "Razorpay Integration Planned in Stage 4" },
      ],
    },
  };

  const info = metaMap[tab] ?? metaMap.settings;
  const Icon = info.icon;

  return (
    <DoubleBezelCard tone="dark" innerClassName="p-6 space-y-5">
      <div className="flex items-center justify-between pb-4 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <Icon className="h-5 w-5 text-[#29D9F2]" />
          <h2 className="font-display text-lg font-bold text-white">{info.title}</h2>
        </div>
        <DemoBadge label="Demo Workspace" />
      </div>
      <div className="space-y-3">
        {info.rows.map((r) => (
          <div
            key={r.k}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#061526] px-4 py-3 text-sm"
          >
            <span className="font-semibold text-white">{r.k}</span>
            <span className="text-xs text-[#29D9F2] inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#00C9B7]" /> {r.v}
            </span>
          </div>
        ))}
      </div>
    </DoubleBezelCard>
  );
}
