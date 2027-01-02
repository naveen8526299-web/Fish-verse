"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { hasPerm } from "@/lib/admin-types";
import { Activity, AlertTriangle, CheckCircle2, Database, HardDrive, RefreshCw, Shield, Sparkles } from "lucide-react";
import { toast } from "sonner";

interface HealthPayload {
  checkedAt: string;
  overallStatus: "healthy" | "degraded" | "down";
  database: {
    healthy: boolean;
    latencyMs: number;
    provider: string;
    error: string | null;
    stateVersion: number | null;
    tablesPresent: Record<string, boolean>;
  };
  storage: {
    backend: string;
    mediaAssetsCount: number;
    mediaTotalBytes: number;
  };
  operations: {
    activeShops: number;
    liveProducts: number;
    pendingOrdersCount: number;
    openAlertsCount: number;
    failedWebhooksCount: number;
    maintenanceMode: boolean;
    deliveryNetworkEnabled: boolean;
  };
  integrations: Record<string, boolean>;
  ai: {
    mode: string;
    externalLlmConfigured: boolean;
    monthlyCostEstimateInr: number;
    piiEgress: string;
  };
  crons: {
    planLimit: number;
    configured: string[];
  };
}

const INTEGRATION_LABELS: Record<string, string> = {
  razorpayConfigured: "Razorpay API Keys",
  razorpayWebhookConfigured: "Razorpay Webhook Secret",
  emailResendConfigured: "Resend Email API",
  emailSmtpConfigured: "SMTP Relay",
  smsOtpConfigured: "SMS OTP Provider",
  whatsappConfigured: "WhatsApp Business API",
  webPushVapidConfigured: "Web Push VAPID Keys",
  googleMapsClientConfigured: "Google Maps Client Key",
  googleMapsServerConfigured: "Google Maps Server Key",
  porterConfigured: "Porter Delivery API",
  ga4Configured: "GA4 Measurement ID",
};

export default function AdminSystemHealthPage() {
  const [data, setData] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/system-health", { cache: "no-store" });
      if (res.ok) {
        setData((await res.json()) as HealthPayload);
      } else {
        toast.error("Could not load system health.");
      }
    } catch {
      toast.error("Network error checking system health.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleFlag = async (flagKey: "maintenance_mode" | "fissofish_delivery_network", nextVal: boolean) => {
    setToggling(flagKey);
    try {
      const res = await fetch("/api/admin/system-health", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flagKey, enabled: nextVal }),
      });
      if (res.ok) {
        toast.success(`${flagKey === "maintenance_mode" ? "Maintenance mode" : "Central delivery network"} updated.`);
        await load();
      } else {
        const e = (await res.json()) as { error?: string };
        toast.error(e.error || "Update failed.");
      }
    } finally {
      setToggling(null);
    }
  };

  return (
    <AdminShell
      resource="settings"
      title="System Health & Maintenance"
      subtitle="Live connectivity, readiness checks, webhook errors & operational switches (no secrets displayed)"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "settings", "update") && !user.readOnlySupport;
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
                    data?.overallStatus === "healthy"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : data?.overallStatus === "degraded"
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  <Activity className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-white uppercase tracking-wide">
                    Status: {loading && !data ? "Checking…" : data?.overallStatus || "Unknown"}
                  </p>
                  <p className="text-xs text-slate-400">
                    {data ? `Last checked: ${new Date(data.checkedAt).toLocaleString("en-IN")}` : "Running live probes"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => void load()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-500 px-4 text-xs font-extrabold text-[#061526] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh Checks
              </button>
            </div>

            {data && (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-1">
                    <div className="flex items-center gap-2 text-cyan-300 text-xs font-bold">
                      <Database className="h-4 w-4" /> Database
                    </div>
                    <p className="text-lg font-extrabold text-white">
                      {data.database.healthy ? "Connected" : "Down"} ({data.database.latencyMs}ms)
                    </p>
                    <p className="text-[11px] text-slate-400">{data.database.provider} • v{data.database.stateVersion ?? "—"}</p>
                  </div>

                  <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-1">
                    <div className="flex items-center gap-2 text-cyan-300 text-xs font-bold">
                      <HardDrive className="h-4 w-4" /> Storage
                    </div>
                    <p className="text-lg font-extrabold text-white">{data.storage.backend}</p>
                    <p className="text-[11px] text-slate-400">
                      {data.storage.mediaAssetsCount} assets • {(data.storage.mediaTotalBytes / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-1">
                    <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
                      <AlertTriangle className="h-4 w-4" /> Operational Queue
                    </div>
                    <p className="text-lg font-extrabold text-white">
                      {data.operations.failedWebhooksCount} failed webhooks
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {data.operations.pendingOrdersCount} pending orders • {data.operations.openAlertsCount} open alerts
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-1">
                    <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold">
                      <Sparkles className="h-4 w-4" /> AI / Intelligence
                    </div>
                    <p className="text-lg font-extrabold text-white">{data.ai.mode}</p>
                    <p className="text-[11px] text-slate-400">
                      ₹{data.ai.monthlyCostEstimateInr}/mo • PII egress: {data.ai.piiEgress}
                    </p>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                    <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                      <Shield className="h-4 w-4 text-cyan-300" /> External Integrations (Presence Only)
                    </h2>
                    <div className="grid gap-2 sm:grid-cols-2 text-xs">
                      {Object.entries(data.integrations).map(([k, ok]) => (
                        <div key={k} className="flex items-center justify-between rounded-xl bg-[#061526] px-3 py-2 ring-1 ring-white/5">
                          <span className="text-slate-300">{INTEGRATION_LABELS[k] || k}</span>
                          <span className={`font-bold ${ok ? "text-emerald-300" : "text-amber-300"}`}>
                            {ok ? "SET" : "MISSING"}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Daily Crons: {data.crons.configured.join(", ")} ({data.crons.configured.length}/{data.crons.planLimit} Hobby slots used).
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-4">
                    <h2 className="text-sm font-extrabold text-white">Operational Controls &amp; Schema Probes</h2>
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-3 rounded-xl bg-[#061526] p-3 ring-1 ring-white/10">
                        <div>
                          <p className="text-xs font-bold text-white">Maintenance Mode Flag</p>
                          <p className="text-[11px] text-slate-400">Keeps /admin access available during planned maintenance.</p>
                        </div>
                        <button
                          type="button"
                          disabled={!canWrite || toggling === "maintenance_mode"}
                          onClick={() => void toggleFlag("maintenance_mode", !data.operations.maintenanceMode)}
                          className={`min-h-[38px] rounded-xl px-3 text-xs font-extrabold cursor-pointer disabled:opacity-50 ${
                            data.operations.maintenanceMode
                              ? "bg-amber-500 text-[#061526]"
                              : "bg-white/10 text-slate-200"
                          }`}
                        >
                          {data.operations.maintenanceMode ? "ON" : "OFF"}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3 rounded-xl bg-[#061526] p-3 ring-1 ring-white/10">
                        <div>
                          <p className="text-xs font-bold text-white">FissoFish Central Delivery Network (/delivery)</p>
                          <p className="text-[11px] text-slate-400">Keep OFF until verified riders &amp; dispatch SOPs are onboarded.</p>
                        </div>
                        <button
                          type="button"
                          disabled={!canWrite || toggling === "fissofish_delivery_network"}
                          onClick={() => void toggleFlag("fissofish_delivery_network", !data.operations.deliveryNetworkEnabled)}
                          className={`min-h-[38px] rounded-xl px-3 text-xs font-extrabold cursor-pointer disabled:opacity-50 ${
                            data.operations.deliveryNetworkEnabled
                              ? "bg-emerald-500 text-[#061526]"
                              : "bg-white/10 text-slate-200"
                          }`}
                        >
                          {data.operations.deliveryNetworkEnabled ? "ON" : "OFF"}
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-1.5 sm:grid-cols-2 text-[11px]">
                      {Object.entries(data.database.tablesPresent).map(([tbl, ok]) => (
                        <div key={tbl} className="flex items-center gap-1.5 text-slate-300">
                          <CheckCircle2 className={`h-3.5 w-3.5 ${ok ? "text-emerald-400" : "text-slate-600"}`} />
                          <span className="font-mono truncate">{tbl}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        );
      }}
    </AdminShell>
  );
}
