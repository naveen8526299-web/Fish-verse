import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BrainCircuit, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { CorporateShell } from "@/components/corporate/CorporateShell";

export const metadata: Metadata = {
  title: "FissoFish Platform — Local Fresh Food Commerce Technology",
  description: "Explore the customer marketplace, partner storefront tools, admin operations console, and honest intelligence modules powering FissoFish.",
  alternates: { canonical: `${LIVE_SITE_URL}/our-platform` },
};

const PILLARS = [
  {
    icon: ShoppingBag,
    title: "Customer Marketplace",
    badge: "Live",
    points: [
      "Multi-category pages: Fish & Seafood, Chicken, Mutton & Eggs",
      "Weight packs (250g / 500g / 1kg), cut options & English/Tamil/Tanglish search",
      "Multi-shop cart grouped per shop with separate checkout & live order tracking",
    ],
  },
  {
    icon: Store,
    title: "Partner Technology",
    badge: "Live",
    points: [
      "Branded shop storefront URL (/shop/slug) with theme presets & QR codes",
      "Live stock status, daily rate sync, Delivery/Pickup slots & tomorrow pre-orders",
      "Real order breakdown, CSV export, shop-funded coupons & collections",
    ],
  },
  {
    icon: ShieldCheck,
    title: "Platform Administration",
    badge: "Live",
    points: [
      "Role-based access control (6 roles) with AAL2 MFA & immutable audit logs",
      "Shop approvals, feature flags, locations, growth CRM & system health monitor",
      "Strict separation of GMV vs platform revenue & partner vs platform funding",
    ],
  },
  {
    icon: BrainCircuit,
    title: "Intelligence & Automation",
    badge: "Deterministic (Lv 1–2)",
    points: [
      "Live: bilingual search aliases, inventory alerts, demand heuristics & EN/TA ad drafts",
      "Live: category-diverse recommendations & human-review risk flags (₹0/mo, zero PII egress)",
      "Planned (Lv 3): trained ML models deferred until multi-month clean order history exists",
    ],
  },
];

export default function OurPlatformPage() {
  return (
    <CorporateShell activePath="/our-platform">
      <section className="rounded-3xl bg-[#102B2E] p-7 sm:p-12 text-[#F8F7F2] space-y-5">
        <p className="inline-flex rounded-full bg-[#205651] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider">
          Your Trusted Local Fresh Food Marketplace
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold max-w-3xl leading-tight">
          Building the Future of Local Fresh Food Commerce.
        </h1>
        <p className="text-sm sm:text-base text-[#E7EFE9]/90 max-w-2xl leading-relaxed">
          Connecting local food businesses with customers through digital storefronts, smarter shopping and technology-driven commerce.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/" className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#F2EAE0] px-6 text-sm font-extrabold text-[#102B2E]">
            Explore Marketplace <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/partner-with-us" className="inline-flex min-h-[48px] items-center rounded-2xl bg-white/10 px-6 text-sm font-extrabold text-white ring-1 ring-white/25">
            Partner With FissoFish
          </Link>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        {PILLARS.map(({ icon: Icon, title, badge, points }) => (
          <div key={title} className="rounded-3xl bg-white p-7 ring-1 ring-[#DCE3DD] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E7EFE9] text-[#205651]">
                <Icon className="h-5 w-5" />
              </span>
              <span className="rounded-full bg-[#F2EAE0] px-3 py-1 text-[11px] font-extrabold text-[#4E3D28]">
                {badge}
              </span>
            </div>
            <h2 className="font-display text-xl font-extrabold">{title}</h2>
            <ul className="space-y-2 text-xs sm:text-sm text-[#2E4649]">
              {points.map((pt) => (
                <li key={pt} className="flex gap-2">
                  <span className="text-[#205651] font-extrabold">•</span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </CorporateShell>
  );
}
