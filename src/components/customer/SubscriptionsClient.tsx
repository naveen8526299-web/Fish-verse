"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarClock, Repeat } from "lucide-react";

interface ScheduledOrderRow {
  id: string;
  shop_id: string;
  product_name?: string;
  frequency?: string;
  next_run_date?: string;
  status: string;
  created_at: string;
}

export function SubscriptionsClient() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [rows, setRows] = useState<ScheduledOrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/loyalty", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) {
          setAuthenticated(false);
          return;
        }
        setAuthenticated(Boolean(d.authenticated));
        setRows(Array.isArray(d.scheduledOrders) ? d.scheduledOrders : []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-[#F8F7F2] text-[#102B2E] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white px-4 text-sm font-extrabold ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9]"
            >
              <ArrowLeft className="h-4 w-4" /> Home
            </Link>
            <div>
              <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
                <Repeat className="h-6 w-6 text-[#205651]" /> Scheduled Orders &amp; Subscriptions
              </h1>
              <p className="text-xs text-[#2E4649]">
                Manage recurring fresh catch and weekly family deliveries.
              </p>
            </div>
          </div>
          <Link
            href="/account"
            className="inline-flex min-h-[44px] items-center rounded-2xl bg-[#E7EFE9] px-4 text-xs font-extrabold text-[#102B2E]"
          >
            Account Hub
          </Link>
        </div>

        {loading ? (
          <div className="rounded-3xl bg-white p-8 text-center text-sm text-[#2E4649] ring-1 ring-[#DCE3DD]">
            Loading your scheduled orders...
          </div>
        ) : !authenticated ? (
          <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#DCE3DD] space-y-4">
            <p className="font-display text-lg font-extrabold">Sign in to manage subscriptions</p>
            <p className="text-sm text-[#2E4649]">
              Verify your mobile number to view your scheduled deliveries and Sunday fish plans.
            </p>
            <Link
              href="/login"
              className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#205651] px-6 text-sm font-extrabold text-white"
            >
              Sign In
            </Link>
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#DCE3DD] space-y-4">
            <CalendarClock className="mx-auto h-10 w-10 text-[#205651]" />
            <p className="font-display text-lg font-extrabold">No active subscriptions yet</p>
            <p className="text-sm text-[#2E4649] max-w-md mx-auto">
              You can set up recurring Sunday catch deliveries directly from supported items in the storefront or check your rewards wallet.
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              <Link
                href="/#categories"
                className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#205651] px-5 text-sm font-extrabold text-white"
              >
                Browse Fresh Items
              </Link>
              <Link
                href="/rewards"
                className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#E7EFE9] px-5 text-sm font-extrabold text-[#102B2E]"
              >
                Open Rewards Wallet
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-3">
            {rows.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl bg-white p-4 ring-1 ring-[#DCE3DD] flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="font-display text-base font-extrabold">
                    {r.product_name || "Scheduled Fresh Order"}
                  </p>
                  <p className="text-xs text-[#2E4649]">
                    Frequency: {r.frequency || "Weekly"}
                    {r.next_run_date ? ` • Next: ${r.next_run_date}` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-[#E7EFE9] px-3 py-1 text-xs font-extrabold uppercase text-[#205651]">
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
