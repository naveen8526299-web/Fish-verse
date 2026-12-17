import Link from "next/link";
import { Lock } from "lucide-react";
import { readMarketplace, verifyBillAccessToken } from "@/lib/marketplace";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { doesOrderBelongToCustomer, getCustomerSession } from "@/lib/customer-session";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { SecureBillClient } from "@/components/marketplace/SecureBillClient";

export const dynamic = "force-dynamic";

export default async function SecureBillPage({
  params,
  searchParams,
}: {
  params: Promise<{ invoice: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ invoice }, { t = "" }, state, customerSession] = await Promise.all([
    params,
    searchParams,
    readMarketplace(),
    getCustomerSession(),
  ]);

  const cleanInv = decodeURIComponent(invoice).trim().toUpperCase();
  const order = state.orders.find((o) => o.invoiceNumber.toUpperCase() === cleanInv);

  if (!order) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white p-8 text-center ring-1 ring-slate-200 shadow-lg space-y-4">
          <h1 className="font-display text-2xl font-extrabold text-[#0F2942]">
            Bill Not Found
          </h1>
          <p className="text-lg text-slate-600">
            Check your invoice number ({cleanInv}) or ask the shop owner to send the link again.
          </p>
          <Link
            href="/"
            className="inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-[#0F2942] px-6 py-3 text-base font-extrabold text-white"
          >
            Back to FISHVERSE
          </Link>
        </div>
      </div>
    );
  }

  const owner = await getAuthenticatedOwner(state);
  const authorized =
    verifyBillAccessToken(order.id, order.invoiceNumber, t) ||
    doesOrderBelongToCustomer(order, customerSession) ||
    owner?.shopId === order.shopId;

  if (!authorized) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white p-8 text-center ring-1 ring-slate-200 shadow-lg space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-[#C2410C] ring-1 ring-amber-200">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F2942]">
            Private Customer Bill
          </h1>
          <p className="text-lg text-slate-600">
            For customer privacy, open the full secure link sent to your WhatsApp, or unlock your bill in &ldquo;My Bills&rdquo; with your Invoice No. and 10-digit mobile number.
          </p>
          <Link
            href="/"
            className="inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-[#0F2942] px-6 py-3 text-base font-extrabold text-white"
          >
            Go to FISHVERSE
          </Link>
        </div>
      </div>
    );
  }

  const shop = state.shops.find((s) => s.id === order.shopId);
  const token = order.billToken || t;
  const billUrl = `${LIVE_SITE_URL}/bill/${encodeURIComponent(order.invoiceNumber)}?t=${encodeURIComponent(
    token
  )}`;

  return <SecureBillClient order={order} shop={shop} billUrl={billUrl} />;
}
