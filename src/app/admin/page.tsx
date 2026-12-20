"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FishverseLogo } from "@/components/FishverseLogo";
import { AppSplashScreen } from "@/components/AppSplashScreen";
import { DemoBadge, DoubleBezelCard } from "@/components/MotionPrimitives";
import { DEMO_TV_DEVICES, PRICING_PLANS, SEAFOOD_INTEL_SPECIES } from "@/data/fishverse";
import type { CapacityMetrics, FishLibraryItem } from "@/lib/marketplace-types";
import { ShieldAlert, Store, Tv, Database, FileText, SlidersHorizontal, CheckCircle2, XCircle, Users, Server, MessageSquare, PauseCircle } from "lucide-react";
import { OtpAuthWidget } from "@/components/auth/OtpAuthWidget";

interface AdminShopRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  pincode: string;
  phone: string;
  status: "pending" | "active" | "rejected";
  isDemo: boolean;
  isVerified: boolean;
}

export default function AdminPreviewPage() {
  const [plans, setPlans] = useState(PRICING_PLANS);
  const [fishLibrary, setFishLibrary] = useState<FishLibraryItem[]>([]);
  const [adminShops, setAdminShops] = useState<AdminShopRow[]>([]);
  const [shopBusyId, setShopBusyId] = useState<string | null>(null);
  const [capacity, setCapacity] = useState<CapacityMetrics | null>(null);
  const [otpProviders, setOtpProviders] = useState<{
    emailConfigured: boolean;
    emailProvider: string;
    smsConfigured: boolean;
    smsProvider: string;
    whatsappConfigured: boolean;
    whatsappProvider: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/library", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.fishLibrary) setFishLibrary(d.fishLibrary);
      })
      .catch(() => {});
    fetch("/api/system/capacity", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setCapacity(d);
      })
      .catch(() => {});
    fetch("/api/admin/shops", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.shops)) setAdminShops(d.shops);
      })
      .catch(() => {});
    fetch("/api/auth/otp", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.providers) setOtpProviders(d.providers);
      })
      .catch(() => {});
  }, []);

  const handleShopAction = async (
    shopId: string,
    action: "approve" | "reject" | "pause" | "mark_demo" | "mark_real"
  ) => {
    setShopBusyId(shopId);
    try {
      const res = await fetch("/api/admin/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopId, action }),
      });
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d?.shops)) setAdminShops(d.shops);
      }
    } finally {
      setShopBusyId(null);
    }
  };

  const handleLibraryAction = async (libraryItemId: string, action: "approve" | "reject") => {
    setBusyId(libraryItemId);
    try {
      const res = await fetch("/api/admin/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ libraryItemId, action }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d?.fishLibrary) setFishLibrary(d.fishLibrary);
      }
    } finally {
      setBusyId(null);
    }
  };

  const updatePlanPrice = (id: string, price: number) => {
    setPlans((prev) =>
      prev.map((p) => (p.id === id ? { ...p, priceMonthlyINR: Math.max(0, price) } : p))
    );
  };

  return (
    <div className="min-h-screen bg-[#040E1A] text-white">
      <AppSplashScreen variant="admin" />
      <header className="border-b border-white/10 bg-[#061526]/90 px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <FishverseLogo size="sm" href="/" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/30">
              <ShieldAlert className="h-3.5 w-3.5" /> Fisso Ops
            </span>
          </div>
          <Link
            href="/partner/"
            className="rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15"
          >
            Open Fisso Partner
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">
              Fisso Ops — Platform Administration
            </h1>
            <p className="text-sm text-[#AAB8C5]">
              Approve real partner fish shops, manage shared fish library submissions, pricing plans, and OTP gateways.
            </p>
          </div>
          <DemoBadge label="Live DB + Ops Controls" />
        </div>

        {/* Live Production Capacity & Scaling KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Registered Shops / Products",
              value: capacity ? `${capacity.shopsCount} / ${capacity.productsCount}` : "4 / —",
              icon: Store,
            },
            {
              label: "Active Owners + Staff Team",
              value: capacity
                ? `${capacity.ownersCount} + ${capacity.activeStaffCount}`
                : "2 + 0",
              icon: Users,
            },
            {
              label: "Indexed Customers / Orders",
              value: capacity
                ? `${capacity.customersCount.toLocaleString()} / ${capacity.ordersIndexedCount.toLocaleString()}`
                : "—",
              icon: Database,
            },
            {
              label: "Media & Concurrency Engine",
              value: capacity
                ? `${capacity.mediaAssetsCount} files (${(capacity.mediaTotalBytes / (1024 * 1024)).toFixed(2)} MB) • v${capacity.stateVersion}`
                : "Neon CAS + Edge CDN",
              icon: Server,
            },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="rounded-2xl bg-[#0A2238] p-5 ring-1 ring-white/10">
                <div className="flex items-center justify-between text-xs text-[#AAB8C5]">
                  <span>{k.label}</span>
                  <Icon className="h-4 w-4 text-[#29D9F2]" />
                </div>
                <p className="mt-2 font-mono text-xl font-bold text-white">{k.value}</p>
              </div>
            );
          })}
        </div>

        {/* Sample Overview Reference KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Paired TV Devices (Demo)", value: String(DEMO_TV_DEVICES.length), icon: Tv },
            { label: "Species Reference Entries", value: String(SEAFOOD_INTEL_SPECIES.length), icon: Database },
            { label: "Storage Backend", value: capacity?.storageBackend || "neon-postgres", icon: FileText },
            { label: "Write Concurrency Mode", value: capacity?.concurrencyMode || "pg-optimistic-cas", icon: ShieldAlert },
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
          {/* Custom Fish Library Approval Queue (Live Neon Postgres Sync) */}
          <DoubleBezelCard tone="dark" className="lg:col-span-12" innerClassName="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Shared Fish Library — Owner Custom Fish Approvals
                </h2>
                <p className="text-xs text-[#AAB8C5]">
                  New custom fish added by shop owners appear immediately in their own shop and await your approval here before joining the shared Fisso library.
                </p>
              </div>
              <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300">
                {fishLibrary.filter((f) => f.status === "PENDING").length} Pending Approval
              </span>
            </div>

            {fishLibrary.filter((f) => f.submittedByShopId).length === 0 ? (
              <p className="text-xs text-[#AAB8C5] py-4">
                No custom fish submissions pending right now ({fishLibrary.length} approved fish in shared library).
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {fishLibrary
                  .filter((f) => f.submittedByShopId)
                  .map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-[#061526] p-4 ring-1 ring-white/10 space-y-3"
                    >
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-14 w-14 rounded-xl object-cover ring-1 ring-white/15 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-white text-sm truncate">{item.name}</p>
                          <p className="text-xs text-[#29D9F2] truncate">{item.tamilName}</p>
                          <p className="text-[11px] text-[#AAB8C5] truncate">
                            By {item.submittedByShopName || "Shop Owner"} • ₹{item.suggestedPricePerKg}/kg
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            item.status === "APPROVED"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : item.status === "REJECTED"
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-amber-400/20 text-amber-300"
                          }`}
                        >
                          {item.status}
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === item.id || item.status === "APPROVED"}
                            onClick={() => handleLibraryAction(item.id, "approve")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-45 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === item.id || item.status === "REJECTED"}
                            onClick={() => handleLibraryAction(item.id, "reject")}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600/80 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-45 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </DoubleBezelCard>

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

          {/* Partner Shop Approvals (Live DB) */}
          <DoubleBezelCard tone="dark" className="lg:col-span-6" innerClassName="p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
              <h2 className="font-display text-lg font-bold text-white">
                Fisso Partner Shop Approvals
              </h2>
              <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                {adminShops.filter((s) => s.status === "pending" && !s.isDemo).length} Pending
              </span>
            </div>
            <p className="text-xs text-[#AAB8C5]">
              Only shops marked <strong className="text-emerald-300">ACTIVE</strong> and <strong className="text-white">REAL</strong> appear on the customer Fisso storefront.
            </p>
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {adminShops.length === 0 ? (
                <p className="text-xs text-[#AAB8C5] py-4">No shops loaded yet.</p>
              ) : (
                adminShops.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl bg-[#061526] p-4 ring-1 ring-white/10 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{s.name}</p>
                        <p className="text-xs text-[#AAB8C5] truncate">
                          {s.city} {s.pincode ? `• ${s.pincode}` : ""} • {s.phone || "No phone"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            s.isDemo
                              ? "bg-slate-600/40 text-slate-300"
                              : "bg-sky-500/20 text-sky-300"
                          }`}
                        >
                          {s.isDemo ? "DEMO" : "REAL"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            s.status === "active"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : s.status === "rejected"
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-amber-400/20 text-amber-300"
                          }`}
                        >
                          {s.status}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={shopBusyId === s.id || s.status === "active"}
                        onClick={() => void handleShopAction(s.id, "approve")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve (Go Live)
                      </button>
                      <button
                        type="button"
                        disabled={shopBusyId === s.id || s.status === "pending"}
                        onClick={() => void handleShopAction(s.id, "pause")}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40 cursor-pointer"
                      >
                        <PauseCircle className="h-3.5 w-3.5" /> Pause
                      </button>
                      <button
                        type="button"
                        disabled={shopBusyId === s.id || s.status === "rejected"}
                        onClick={() => void handleShopAction(s.id, "reject")}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600/80 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                      <button
                        type="button"
                        disabled={shopBusyId === s.id}
                        onClick={() =>
                          void handleShopAction(s.id, s.isDemo ? "mark_real" : "mark_demo")
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/20 disabled:opacity-40 cursor-pointer"
                      >
                        {s.isDemo ? "Mark Real" : "Mark Demo"}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </DoubleBezelCard>

          {/* SMS, Email & Message OTP Gateways + Live Tester */}
          <DoubleBezelCard tone="dark" className="lg:col-span-12" innerClassName="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-[#29D9F2]" />
                  SMS, Email &amp; WhatsApp OTP Gateways
                </h2>
                <p className="text-xs text-[#AAB8C5]">
                  Supports Resend (Email) and Fast2SMS / MSG91 / Twilio / Meta WhatsApp Cloud / SMS Webhook (Mobile OTP).
                </p>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-6 space-y-3">
                {[
                  {
                    label: "Email OTP Gateway",
                    ok: Boolean(otpProviders?.emailConfigured),
                    provider: otpProviders?.emailProvider || "checking...",
                    envNote: "RESEND_API_KEY + RESEND_FROM_EMAIL",
                  },
                  {
                    label: "Mobile SMS OTP Gateway (+91)",
                    ok: Boolean(otpProviders?.smsConfigured),
                    provider: otpProviders?.smsProvider || "checking...",
                    envNote: "FAST2SMS_API_KEY or MSG91_AUTH_KEY + MSG91_TEMPLATE_ID or TWILIO_* or SMS_WEBHOOK_URL",
                  },
                  {
                    label: "WhatsApp Cloud OTP Gateway",
                    ok: Boolean(otpProviders?.whatsappConfigured),
                    provider: otpProviders?.whatsappProvider || "checking...",
                    envNote: "WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID",
                  },
                ].map((gw) => (
                  <div
                    key={gw.label}
                    className="rounded-xl bg-[#061526] p-4 ring-1 ring-white/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white text-sm">{gw.label}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          gw.ok
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-amber-400/20 text-amber-300"
                        }`}
                      >
                        {gw.ok ? `LIVE (${gw.provider})` : `SANDBOX PREVIEW (${gw.provider})`}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-[#AAB8C5]">{gw.envNote}</p>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-6 rounded-2xl bg-[#061526] p-5 ring-1 ring-white/10">
                <h3 className="font-display text-sm font-bold text-white mb-3">
                  Test Live Email or SMS OTP Sender
                </h3>
                <OtpAuthWidget
                  purpose="customer_login"
                  defaultChannel="sms"
                  tone="dark"
                  submitLabel="Verify Test OTP"
                  onSuccess={() => {}}
                />
              </div>
            </div>
          </DoubleBezelCard>
        </div>
      </main>
    </div>
  );
}
