import type { Metadata } from "next";
import Link from "next/link";
import { HelpCircle, MessageSquare, Package, ShieldCheck, Truck } from "lucide-react";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";

export const metadata: Metadata = {
  title: "Help Centre & FAQs — FissoFish",
  description:
    "Frequently asked questions about ordering fresh fish, chicken, mutton & eggs, gross-to-net weights, multi-shop carts, delivery, pickup, and refunds on FissoFish.",
  alternates: { canonical: `${LIVE_SITE_URL}/help` },
};

const FAQS = [
  {
    q: "How does multi-shop cart checkout work?",
    a: "You can save items from multiple local shops inside your basket. Each shop prepares, packs, charges delivery, and delivers or offers self-pickup separately — check out one shop group at a time from /cart.",
  },
  {
    q: "Why does cleaned weight differ from gross weight?",
    a: "When you choose cleaned or curry cuts, inedible parts (scales, gills, gut, skin, or bone trim) are removed after weighing. Every product shows typical yield estimates before ordering and server-verified pricing.",
  },
  {
    q: "How do I track my order or find my bill?",
    a: "Open /orders with your verified mobile/email login or visit /track/<your-invoice-number> for live status updates. Completed and active orders include downloadable bills.",
  },
  {
    q: "How do cancellations and refunds work?",
    a: "Eligible cancellations and refunds follow the shop's status and actual payment-provider confirmation. Refunds are never shown as completed until confirmed server-side.",
  },
  {
    q: "How do FissoFish Rewards and referrals work?",
    a: "Points are earned only on eligible delivered & paid orders. Share your personal fissofish.in/ref/<code> link from /rewards; rewards unlock after your friend's first delivered order meeting the minimum bill.",
  },
];

export default function HelpCenterPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <StorefrontHeader />
      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
            <HelpCircle className="h-6 w-6 text-[#205651]" /> FissoFish Help Centre
          </h1>
          <p className="text-sm text-[#2E4649] mt-1">
            Answers for customers &amp; local shop owners.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Link href="/orders" className="rounded-2xl bg-white p-4 ring-1 ring-[#DCE3DD] hover:ring-[#205651] space-y-1">
            <Package className="h-5 w-5 text-[#205651]" />
            <p className="font-display font-extrabold text-sm">Track My Order</p>
            <p className="text-xs text-[#2E4649]">View live status &amp; bills</p>
          </Link>
          <Link href="/grievance" className="rounded-2xl bg-white p-4 ring-1 ring-[#DCE3DD] hover:ring-[#205651] space-y-1">
            <ShieldCheck className="h-5 w-5 text-[#205651]" />
            <p className="font-display font-extrabold text-sm">Raise a Complaint</p>
            <p className="text-xs text-[#2E4649]">Quality, order or refund support</p>
          </Link>
          <Link href="/contact" className="rounded-2xl bg-white p-4 ring-1 ring-[#DCE3DD] hover:ring-[#205651] space-y-1">
            <MessageSquare className="h-5 w-5 text-[#205651]" />
            <p className="font-display font-extrabold text-sm">Contact Support</p>
            <p className="text-xs text-[#2E4649]">Direct marketplace help</p>
          </Link>
        </div>

        <div className="space-y-3">
          {FAQS.map((f) => (
            <div key={f.q} className="rounded-2xl bg-white p-5 ring-1 ring-[#DCE3DD] space-y-1.5">
              <h2 className="font-display text-base font-extrabold">{f.q}</h2>
              <p className="text-sm text-[#2E4649] leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <Link href="/shipping-delivery" className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-2 ring-1 ring-[#DCE3DD]">
            <Truck className="h-3.5 w-3.5 text-[#205651]" /> Delivery Policy
          </Link>
          <Link href="/refund-policy" className="rounded-full bg-white px-3.5 py-2 ring-1 ring-[#DCE3DD]">Refund Policy</Link>
          <Link href="/privacy" className="rounded-full bg-white px-3.5 py-2 ring-1 ring-[#DCE3DD]">Privacy Policy</Link>
          <Link href="/terms" className="rounded-full bg-white px-3.5 py-2 ring-1 ring-[#DCE3DD]">Terms</Link>
        </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
