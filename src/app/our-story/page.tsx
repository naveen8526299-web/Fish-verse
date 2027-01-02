import type { Metadata } from "next";
import Link from "next/link";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { CorporateShell } from "@/components/corporate/CorporateShell";

export const metadata: Metadata = {
  title: "Our Story, Mission & Values | FissoFish",
  description: "Why FissoFish builds accessible digital storefronts for local fresh fish, chicken, mutton, and egg shops starting in Coimbatore.",
  alternates: { canonical: `${LIVE_SITE_URL}/our-story` },
};

const VALUES = [
  { title: "Trust", body: "Real shop profiles, real prices, genuine reviews, and honest product availability." },
  { title: "Transparency", body: "Gross vs cleaned net weight notes, separated funding sources, and clear fee rules." },
  { title: "Local Empowerment", body: "Every partner keeps their own branded online shop URL and direct customer relationship." },
  { title: "Customer Convenience", body: "Bilingual English/Tamil shopping, custom cuts, 250g/500g/1kg packs & pickup/delivery slots." },
  { title: "Responsible Innovation", body: "Zero-cost deterministic analytics first; never exaggerating AI capabilities." },
  { title: "Continuous Improvement", body: "Stabilising Coimbatore operations before expanding city by city across Tamil Nadu." },
];

export default function OurStoryPage() {
  return (
    <CorporateShell activePath="/our-story">
      <section className="rounded-3xl bg-[#102B2E] p-7 sm:p-12 text-[#F8F7F2] space-y-4">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#F2EAE0]">Our Story</p>
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold max-w-3xl leading-tight">
          Empowering neighbourhood fresh food shops with modern commerce.
        </h1>
        <p className="text-sm sm:text-base text-[#E7EFE9]/90 max-w-2xl leading-relaxed">
          Local fish, chicken, mutton, and egg shops already serve families with skill and daily care—yet building an online storefront, managing cut/weight pricing, and reaching nearby households digitally remains difficult. FissoFish bridges that gap without erasing each shop&apos;s identity.
        </p>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-3xl bg-white p-7 ring-1 ring-[#DCE3DD] space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#205651]">Mission</p>
          <p className="font-display text-xl font-extrabold">
            Empower local fresh food businesses with accessible digital commerce.
          </p>
        </div>
        <div className="rounded-3xl bg-white p-7 ring-1 ring-[#DCE3DD] space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#205651]">Vision</p>
          <p className="font-display text-xl font-extrabold">
            Build a trusted technology platform connecting fresh food businesses and customers across India.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-extrabold">What We Stand For</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {VALUES.map((v) => (
            <div key={v.title} className="rounded-3xl bg-white p-6 ring-1 ring-[#DCE3DD] space-y-1.5">
              <h3 className="font-display text-lg font-extrabold text-[#102B2E]">{v.title}</h3>
              <p className="text-xs sm:text-sm text-[#2E4649] leading-relaxed">{v.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl bg-[#E7EFE9] p-6 sm:p-8 ring-1 ring-[#DCE3DD] flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-xl space-y-1">
          <h2 className="font-display text-lg font-extrabold">Where We Are Today</h2>
          <p className="text-xs sm:text-sm text-[#2E4649]">
            Live pilot operations in <strong>Coimbatore, Tamil Nadu</strong>. Multi-city expansion, live online payment gateways, and a central delivery rider network remain controlled milestones until verified operational readiness is met.
          </p>
        </div>
        <Link href="/our-platform" className="inline-flex min-h-[44px] items-center rounded-2xl bg-[#102B2E] px-5 text-xs font-extrabold text-white">
          Explore Our Platform
        </Link>
      </section>
    </CorporateShell>
  );
}
