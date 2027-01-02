"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, ShieldCheck } from "lucide-react";
import { CorporateShell } from "@/components/corporate/CorporateShell";

interface InvestorData {
  asOf: string;
  actuals: {
    registeredShops: number;
    activeShops: number;
    liveProducts: number;
    totalOrdersRecorded: number;
    nonCancelledOrders: number;
    grossMarketplaceSalesInr: number;
    activeCities: string[];
    razorpayLiveMode: boolean;
    centralDeliveryNetworkLive: boolean;
    aiMonthlyInfraCostInr: number;
  };
  disclaimers: string[];
}

export default function InvestorInformationPage() {
  const [data, setData] = useState<InvestorData | null>(null);
  const [status, setStatus] = useState<"loading" | "locked" | "ready">("loading");

  useEffect(() => {
    fetch("/api/admin/corporate?type=investor", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          setStatus("locked");
          return;
        }
        if (res.ok) {
          setData((await res.json()) as InvestorData);
          setStatus("ready");
        } else {
          setStatus("locked");
        }
      })
      .catch(() => setStatus("locked"));
  }, []);

  return (
    <CorporateShell activePath="/business">
      <div className="space-y-6">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#205651]">
            <Lock className="h-3.5 w-3.5" /> Confidential • Access Controlled
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">Investor &amp; Business Information</h1>
        </div>

        {status === "loading" && (
          <div className="rounded-3xl bg-white p-8 ring-1 ring-[#DCE3DD] text-sm text-[#2E4649]">
            Checking authorised administrator session…
          </div>
        )}

        {status === "locked" && (
          <div className="rounded-3xl bg-white p-8 ring-1 ring-[#DCE3DD] space-y-4">
            <h2 className="font-display text-xl font-extrabold">Authorised Access Required</h2>
            <p className="text-sm text-[#2E4649] max-w-xl">
              Confidential business metrics and internal filings are restricted to signed-in FissoFish administrators holding AAL2 MFA and Finance view permission.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/admin/login" className="inline-flex min-h-[44px] items-center rounded-2xl bg-[#102B2E] px-5 text-xs font-extrabold text-white">
                Admin Sign In
              </Link>
              <Link href="/business" className="inline-flex min-h-[44px] items-center rounded-2xl bg-[#F8F7F2] px-5 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD]">
                Submit Partnership Enquiry
              </Link>
            </div>
          </div>
        )}

        {status === "ready" && data && (
          <>
            <div className="rounded-3xl bg-[#E7EFE9] p-4 ring-1 ring-[#DCE3DD] flex items-center gap-2 text-xs font-bold text-[#102B2E]">
              <ShieldCheck className="h-4 w-4 text-[#205651]" />
              Live DB Snapshot as of {new Date(data.asOf).toLocaleString("en-IN")} (Actuals only — zero forecasts mixed in).
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD]">
                <p className="text-xs font-bold text-[#2E4649]">Active / Registered Shops</p>
                <p className="font-mono text-2xl font-extrabold mt-1">
                  {data.actuals.activeShops} / {data.actuals.registeredShops}
                </p>
              </div>
              <div className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD]">
                <p className="text-xs font-bold text-[#2E4649]">Live Products</p>
                <p className="font-mono text-2xl font-extrabold mt-1">{data.actuals.liveProducts}</p>
              </div>
              <div className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD]">
                <p className="text-xs font-bold text-[#2E4649]">Non-Cancelled Orders</p>
                <p className="font-mono text-2xl font-extrabold mt-1">{data.actuals.nonCancelledOrders}</p>
              </div>
              <div className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE3DD]">
                <p className="text-xs font-bold text-[#2E4649]">Gross Marketplace Sales (GMV)</p>
                <p className="font-mono text-2xl font-extrabold mt-1">₹{data.actuals.grossMarketplaceSalesInr.toLocaleString("en-IN")}</p>
                <p className="text-[11px] text-[#205651] font-semibold mt-1">Not platform revenue or profit</p>
              </div>
            </div>

            <div className="rounded-3xl bg-white p-6 ring-1 ring-[#DCE3DD] space-y-2 text-xs text-[#2E4649]">
              <p className="font-extrabold text-sm text-[#102B2E]">Operational Disclaimers</p>
              <ul className="space-y-1.5 list-disc pl-4">
                {data.disclaimers.map((d) => (
                  <li key={d}>{d}</li>
                ))}
                <li>Active cities: {data.actuals.activeCities.join(", ")} | Razorpay live mode: {data.actuals.razorpayLiveMode ? "ON" : "OFF"} | Central delivery network: {data.actuals.centralDeliveryNetworkLive ? "ON" : "OFF"} | AI infra cost: ₹{data.actuals.aiMonthlyInfraCostInr}/mo.</li>
              </ul>
            </div>
          </>
        )}
      </div>
    </CorporateShell>
  );
}
