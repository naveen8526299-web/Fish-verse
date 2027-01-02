import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Eyebrow } from "@/components/MotionPrimitives";
import { OceanCanvas } from "@/components/OceanCanvas";
import { OceanVideoBackdrop } from "@/components/OceanVideoBackdrop";
import {
  Store,
  QrCode,
  Calculator,
  Sparkles,
  Tv,
  BrainCircuit,
  BarChart3,
  ArrowRight,
} from "lucide-react";
import { BackButton } from "@/components/BackButton";

const MODULES = [
  {
    title: "Shop Studio",
    body: "Shop profile, branding, branches, staff accounts, product catalog, daily prices, inventory, offers, QR codes, orders and subscriptions.",
    icon: Store,
    href: "/dashboard",
  },
  {
    title: "QR Storefront",
    body: "A unique storefront for every shop with live prices, availability, cart, weight selection, pickup and delivery, order tracking and reorder.",
    icon: QrCode,
    href: "/shop/ar-fish-house",
  },
  {
    title: "POS Billing",
    body: "Product search, weight and quantity, discounts, configurable taxes, cash, UPI and card records, receipts, refunds and offline billing queue.",
    icon: Calculator,
    href: "/dashboard?tab=pos",
  },
  {
    title: "AI Ad Studio",
    body: "Pick a seafood item, set today's price and offer, choose Tamil or English, and preview promotional creatives ready for owner approval.",
    icon: Sparkles,
    href: "/ai-advertising",
  },
  {
    title: "Fisso TV",
    body: "Register and pair counter displays, schedule fresh catch playlists, show scannable QR overlays, and monitor screen health remotely.",
    icon: Tv,
    href: "/dashboard?tab=tv",
  },
  {
    title: "Seafood Intelligence",
    body: "Species catalog with Tamil, English, and scientific names, habitat biology, recipes, allergen notices, 3D exploration, and nutrition calculator.",
    icon: BrainCircuit,
    href: "/seafood-intelligence",
  },
  {
    title: "Business Analytics",
    body: "Daily and monthly revenue, best-selling cuts, stock changes, QR scans, and repeat buyers—separating views from completed sales.",
    icon: BarChart3,
    href: "/dashboard?tab=analytics",
  },
];

export default function PlatformPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#061526]">
      <Navbar />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-[#030E1C] py-24 lg:py-32 text-center text-white">
          <OceanVideoBackdrop opacityClass="opacity-50" />
          <OceanCanvas />
          <div className="relative z-10 mx-auto max-w-4xl px-6 space-y-5">
            <div className="flex justify-center"><BackButton fallbackHref="/" label="Back" theme="dark" /></div>
            <Eyebrow>Platform</Eyebrow>
            <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl leading-[1.08]">
              One platform for the whole seafood shop.
            </h1>
            <p className="mx-auto max-w-2xl text-base text-[#AAB8C5] sm:text-lg">
              Seven connected modules that share the same products, prices and stock.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
              <Link
                href="/dashboard"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-7 text-sm font-semibold text-[#061526]"
              >
                Open Shop Studio
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-12 items-center rounded-full bg-white/8 px-7 text-sm font-semibold text-white ring-1 ring-white/15 hover:bg-white/14"
              >
                Contact us
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((m) => {
              const Icon = m.icon;
              return (
                <Link
                  key={m.title}
                  href={m.href}
                  className="group rounded-3xl bg-white p-8 ring-1 ring-[#061526]/10 shadow-sm transition-all hover:ring-[#00C9B7] hover:shadow-md flex flex-col justify-between"
                >
                  <div>
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00C9B7]/12 text-[#008E82]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h2 className="mt-5 font-display text-xl font-bold text-[#061526] group-hover:text-[#008E82] transition-colors">
                      {m.title}
                    </h2>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#0A2238]/75">{m.body}</p>
                  </div>
                  <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#008E82]">
                    Preview module <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
