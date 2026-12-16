"use client";

import { useState } from "react";
import Link from "next/link";
import { FishverseLogo } from "@/components/FishverseLogo";
import { DemoBadge, DoubleBezelCard } from "@/components/MotionPrimitives";
import { DEMO_SHOPS, DEMO_TV_DEVICES, PRICING_PLANS, SEAFOOD_INTEL_SPECIES } from "@/data/fishverse";
import { ShieldAlert, Store, Tv, Database, FileText, SlidersHorizontal } from "lucide-react";

export default function AdminPreviewPage() {
  const [plans, setPlans] = useState(PRICING_PLANS);

  const updatePlanPrice = (id: string, price: number) => {
    setPlans((prev) =>
      prev.map((p) => (p.id === id ? { ...p, priceMonthlyINR: Math.max(0, price) } : p))
    );
  };

  return (
    <div className="min-h-screen bg-[#040E1A] text-white">
      <header className="border-b border-white/10 bg-[#061526]/90 px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <FishverseLogo size="sm" href="/" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/30">
              <ShieldAlert className="h-3.5 w-3.5" /> Super Admin UI Preview (Role-Gated in Stage 2)
            </span>
          </div>
          <Link
            href="/dashboard"
            className="rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15"
          >
            Back to Shop Studio
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">
              FISHVERSE Platform Administration
            </h1>
            <p className="text-sm text-[#AAB8C5]">
              Central governance for tenants, configurable pricing tiers, seafood intelligence datasets, TV fleet & audit logs.
            </p>
          </div>
          <DemoBadge label="Admin Sample Data" />
        </div>

        {/* Overview KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Registered Shops (Demo)", value: "2", icon: Store },
            { label: "Paired TV Devices", value: String(DEMO_TV_DEVICES.length), icon: Tv },
            { label: "Species Reference Entries", value: String(SEAFOOD_INTEL_SPECIES.length), icon: Database },
            { label: "Audit Log Events (24h)", value: "18", icon: FileText },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="rounded-2xl bg-[#0A2238] p-5 ring-1 ring-white/10">
                <div className="flex items-center justify-between text-xs text-[#AAB8C5]">
                  <span>{k.label}</span>
                  <Icon className="h-4 w-4 text-[#29D9F2]" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-white">{k.value}</p>
              </div>
            );
          })}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Configurable Pricing Plans */}
          <DoubleBezelCard tone="dark" className="lg:col-span-6" innerClassName="p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-white/10">
              <SlidersHorizontal className="h-4 w-4 text-[#29D9F2]" />
              <h2 className="font-display text-lg font-bold text-white">
                Configurable Subscription Plans
              </h2>
            </div>
            <p className="text-xs text-[#AAB8C5]">
              Proposed launch pricing can be adjusted directly by authorized platform administrators.
            </p>
            <div className="space-y-3">
              {plans.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-4 rounded-xl bg-[#061526] p-4 ring-1 ring-white/10"
                >
                  <div>
                    <p className="font-bold text-white">{p.name}</p>
                    <p className="text-xs text-[#AAB8C5]">{p.features.length} features included</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#AAB8C5]">₹</span>
                    <input
                      type="number"
                      value={p.priceMonthlyINR}
                      onChange={(e) => updatePlanPrice(p.id, Number(e.target.value) || 0)}
                      aria-label={`${p.name} monthly price INR`}
                      className="w-24 rounded-lg bg-[#0A2238] px-3 py-1.5 font-mono text-sm text-white ring-1 ring-white/15"
                    />
                    <span className="text-xs text-[#AAB8C5]">/mo</span>
                  </div>
                </div>
              ))}
            </div>
          </DoubleBezelCard>

          {/* Shop Management & Audit Log */}
          <DoubleBezelCard tone="dark" className="lg:col-span-6" innerClassName="p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white pb-3 border-b border-white/10">
              Registered Tenant Shops & Audit Trail
            </h2>
            <div className="space-y-3">
              {DEMO_SHOPS.map((s) => (
                <div
                  key={s.slug}
                  className="flex items-center justify-between rounded-xl bg-[#061526] p-4 ring-1 ring-white/10"
                >
                  <div>
                    <p className="font-semibold text-white">{s.name}</p>
                    <p className="text-xs text-[#AAB8C5]">{s.branch}</p>
                  </div>
                  <span className="rounded-full bg-[#29D9F2]/15 px-3 py-1 text-xs font-semibold text-[#29D9F2]">
                    {s.plan}
                  </span>
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-[#061526] p-4 ring-1 ring-white/10 space-y-1.5 text-xs font-mono text-[#AAB8C5]">
              <p className="text-[#00C9B7]">[AUDIT] 10:15 IST • Price list updated by Owner (marina-fresh-catch)</p>
              <p>[AUDIT] 09:42 IST • TV-CHN-01 playlist synced (Morning Specials)</p>
              <p>[AUDIT] 08:10 IST • IFCT-2017 nutrition table verified</p>
            </div>
          </DoubleBezelCard>
        </div>
      </main>
    </div>
  );
}
