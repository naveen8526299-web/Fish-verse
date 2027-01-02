import type { Metadata } from "next";
import Link from "next/link";
import { Bike, CheckCircle2, ShieldAlert, Store } from "lucide-react";
import { ensureCommerceV3Schema } from "@/lib/commerce-v3-db";
import { getAdminSql } from "@/lib/admin-db";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "FissoFish Delivery Partner Network",
  description: "Status of the FissoFish central delivery network and active fulfilment modes.",
  robots: { index: false, follow: false },
};

async function isCentralNetworkEnabled(): Promise<boolean> {
  try {
    await ensureCommerceV3Schema();
    const sql = getAdminSql();
    const rows = (await sql`
      SELECT enabled_global FROM app_feature_flags WHERE key = 'fissofish_delivery_network' LIMIT 1
    `) as Array<{ enabled_global: boolean }>;
    return Boolean(rows[0]?.enabled_global);
  } catch {
    return false;
  }
}

export default async function DeliveryNetworkPage() {
  const networkEnabled = await isCentralNetworkEnabled();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <StorefrontHeader activePath="/delivery" />
      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 space-y-6">
        <div className="rounded-3xl bg-white p-6 sm:p-8 ring-1 ring-[#DCE3DD] space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E7EFE9] text-[#205651]">
            <Bike className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#102B2E]">
            FissoFish Delivery Network
          </h1>

          {!networkEnabled ? (
            <>
              <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200 flex items-start gap-3">
                <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-amber-950 space-y-1">
                  <p className="font-extrabold">Central FissoFish Rider Network is Currently Disabled</p>
                  <p>
                    We do not display fictional delivery riders or simulated GPS locations. Until verified delivery partners, insurance, and dispatch SOPs are onboarded, all live orders are fulfilled via the two active modes below.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 pt-2">
                <div className="rounded-2xl bg-[#F8F7F2] p-5 ring-1 ring-[#DCE3DD] space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-[#205651]">
                    <CheckCircle2 className="h-4 w-4" /> Active Now
                  </p>
                  <h2 className="font-display text-lg font-extrabold">Shop-Managed Delivery</h2>
                  <p className="text-xs text-[#2E4649]">
                    Partner shops deliver directly using their own staff within their configured Coimbatore delivery areas and fees.
                  </p>
                </div>

                <div className="rounded-2xl bg-[#F8F7F2] p-5 ring-1 ring-[#DCE3DD] space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-[#205651]">
                    <Store className="h-4 w-4" /> Active Now
                  </p>
                  <h2 className="font-display text-lg font-extrabold">Customer Self-Pickup</h2>
                  <p className="text-xs text-[#2E4649]">
                    Order online and collect fresh cuts directly from the shop during its confirmed pickup slots.
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl bg-[#E7EFE9] p-5 ring-1 ring-[#DCE3DD] space-y-2 text-sm text-[#102B2E]">
              <p className="font-extrabold">Central Delivery Network Flag Enabled</p>
              <p className="text-xs text-[#2E4649]">
                Rider onboarding and verified assignment APIs must be linked to real driver KYC records before accepting live dispatches. Administrators manage zones and assignments at{" "}
                <Link href="/admin/delivery" className="font-bold underline text-[#205651]">/admin/delivery</Link>.
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/orders" className="inline-flex min-h-[44px] items-center rounded-2xl bg-[#205651] px-5 text-xs font-extrabold text-white">
              Track My Orders
            </Link>
            <Link href="/partner" className="inline-flex min-h-[44px] items-center rounded-2xl bg-white px-5 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD]">
              Shop Partner Portal
            </Link>
            <Link href="/help" className="inline-flex min-h-[44px] items-center rounded-2xl bg-white px-5 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD]">
              Help &amp; Support
            </Link>
          </div>
        </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
