import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, CheckCircle2, QrCode, Smartphone, Store, Tag } from "lucide-react";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { StorefrontHeader } from "@/components/layout/StorefrontHeader";
import { StorefrontFooter } from "@/components/layout/StorefrontFooter";

export const metadata: Metadata = {
  title: "Partner With FissoFish — Take Your Local Shop Online",
  description:
    "Create your own branded online storefront for fish, chicken, mutton & eggs in Coimbatore with QR codes, daily rates, delivery/pickup slots, and real analytics.",
  alternates: { canonical: `${LIVE_SITE_URL}/partner-with-us` },
};

const BENEFITS = [
  { icon: Store, title: "Branded Shop Website", body: "Your own shareable storefront URL (/shop/your-shop-name) with logo, hero banner, featured items & verified badge after approval." },
  { icon: QrCode, title: "Shop QR Code & Sharing", body: "Downloadable QR code and WhatsApp share links so regular customers can scan and browse today’s live prices." },
  { icon: Tag, title: "Daily Rates & Cut Options", body: "Set 250g / 500g / 1kg prices, cut styles, live stock status, and Morning/Evening or Tomorrow pre-order slots." },
  { icon: BarChart3, title: "Honest Business Analytics", body: "Track real orders, gross sales, category performance, and low-stock alerts — clearly separated from net profit." },
  { icon: Smartphone, title: "Mobile-First Partner Panel", body: "Manage Open/Closed status, accept orders, update rates, and run shop-funded offers from any phone browser." },
  { icon: CheckCircle2, title: "Multi-Category Ready", body: "Built for Fish & Seafood, Chicken / Naatu Kozhi, Mutton, Eggs & future fresh food categories." },
];

export default function PartnerWithUsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <StorefrontHeader activePath="/partner-with-us" />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 space-y-10">
        <section className="rounded-3xl bg-[#102B2E] p-7 sm:p-12 text-[#F8F7F2] space-y-5">
          <p className="inline-flex items-center rounded-full bg-[#205651] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider">
            Coimbatore • Expanding Across Tamil Nadu
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold leading-tight max-w-3xl">
            Take Your Local Shop Online with FissoFish.
          </h1>
          <p className="text-sm sm:text-base text-[#E7EFE9]/90 max-w-2xl leading-relaxed">
            Create your own branded online store, showcase fresh daily stock, and connect directly with nearby customers via Shop-Managed Delivery or Self-Pickup.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/partner" className="inline-flex min-h-[48px] items-center rounded-2xl bg-[#F2EAE0] px-6 text-sm font-extrabold text-[#102B2E] hover:bg-white">
              Register Your Shop
            </Link>
            <Link href="/pricing" className="inline-flex min-h-[48px] items-center rounded-2xl bg-white/10 px-6 text-sm font-extrabold text-white ring-1 ring-white/25 hover:bg-white/20">
              View Plans &amp; Terms
            </Link>
          </div>
          <p className="text-[11px] text-[#E7EFE9]/75">
            * Store publication requires admin approval and genuine business details. We do not guarantee specific order counts or earnings.
          </p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-3xl bg-white p-6 ring-1 ring-[#DCE3DD] space-y-2.5">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E7EFE9] text-[#205651]">
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="font-display text-lg font-extrabold text-[#102B2E]">{title}</h2>
              <p className="text-xs sm:text-sm text-[#2E4649] leading-relaxed">{body}</p>
            </div>
          ))}
        </section>

        <section className="rounded-3xl bg-white p-6 sm:p-8 ring-1 ring-[#DCE3DD] space-y-4">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold">Simple 6-Step Onboarding</h2>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs sm:text-sm text-[#2E4649]">
            {[
              "1. Sign up & verify your account",
              "2. Add shop name, area & contact details",
              "3. Choose Fish, Chicken, Mutton or Eggs",
              "4. Upload real photos & daily prices",
              "5. Set Delivery/Pickup slots & preview",
              "6. Go live after FissoFish review & approval",
            ].map((step) => (
              <li key={step} className="rounded-2xl bg-[#F8F7F2] px-4 py-3 font-bold text-[#102B2E] ring-1 ring-[#DCE3DD]">
                {step}
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/partner" className="inline-flex min-h-[44px] items-center rounded-2xl bg-[#205651] px-5 text-xs font-extrabold text-white">
              Start Partner Registration
            </Link>
            <Link href="/partner-terms" className="inline-flex min-h-[44px] items-center rounded-2xl bg-white px-5 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD]">
              Partner Terms
            </Link>
            <Link href="/contact" className="inline-flex min-h-[44px] items-center rounded-2xl bg-white px-5 text-xs font-extrabold text-[#102B2E] ring-1 ring-[#DCE3DD]">
              Contact Team
            </Link>
          </div>
        </section>
      </main>
      <StorefrontFooter />
    </div>
  );
}
