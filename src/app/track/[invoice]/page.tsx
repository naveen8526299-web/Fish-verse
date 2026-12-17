import type { Metadata } from "next";
import { LiveTrackingClient } from "@/components/marketplace/LiveTrackingClient";

export const metadata: Metadata = {
  title: "Track Fresh Catch Live | FISHVERSE",
  description:
    "Live 6-stage seafood cutting, cold-chain packing, and hyperlocal delivery tracking with 4-digit handover OTP.",
};

export default async function TrackOrderPage({
  params,
}: {
  params: Promise<{ invoice: string }>;
}) {
  const { invoice } = await params;
  return <LiveTrackingClient invoiceNumber={decodeURIComponent(invoice).toUpperCase()} />;
}
