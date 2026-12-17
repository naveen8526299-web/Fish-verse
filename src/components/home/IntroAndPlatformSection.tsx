import Link from "next/link";
import Image from "next/image";
import { Reveal, DoubleBezelCard, Eyebrow } from "@/components/MotionPrimitives";
import {
  Store,
  QrCode,
  Calculator,
  Sparkles,
  Tv,
  BrainCircuit,
  BarChart3,
  Check,
  ArrowRight,
} from "lucide-react";

const VALUE_POINTS = [
  "Made for shop owners, multi-branch retailers, and distributors",
  "Works in Tamil and English across counters and storefronts",
  "Weight-based pricing with post-weighing customer confirmation",
  "Starts in Tamil Nadu, architected for India and global markets",
];

const MODULES = [
  {
    title: "Shop Studio",
    description:
      "Shop profile, branches, staff accounts, product catalog, daily prices, inventory, offers, QR codes, and orders.",
    icon: Store,
    href: "/dashboard",
  },
  {
    title: "QR Storefront",
    description:
      "A unique storefront for every shop with live prices, availability, cart, weight selection, pickup, and delivery.",
    icon: QrCode,
    href: "/s/marina-fresh-catch",
  },
  {
    title: "POS Billing",
    description:
      "Product search, weight and quantity, discounts, configurable taxes, cash/UPI/card records, and offline billing queue.",
    icon: Calculator,
    href: "/dashboard?tab=pos",
  },
  {
    title: "AI Ad Studio",
    description:
      "Select a fish, pick a photo, set today's price and offer, and preview promotional creatives in Tamil or English.",
    icon: Sparkles,
    href: "/ai-advertising",
  },
  {
    title: "FISHVERSE TV",
    description:
      "Manage counter screens, schedule playlists, display QR overlays, and monitor device health across branches.",
    icon: Tv,
    href: "/dashboard?tab=tv",
  },
  {
    title: "Seafood Intelligence",
    description:
      "Species catalog with Tamil, English, and scientific names, cooking guidance, allergen notes, and nutrition calculator.",
    icon: BrainCircuit,
    href: "/seafood-intelligence",
  },
];

export function IntroAndPlatformSection() {
  return (
    <>
      {/* SECTION 2: Value Prop (Crisp White) */}
      <section id="about" className="bg-white text-[#061526] py-24 lg:py-28">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <Reveal className="lg:col-span-6 space-y-5">
              <Eyebrow tone="light">Trusted Seafood Technology</Eyebrow>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#061526] sm:text-5xl leading-[1.1]">
                Built for the way fish shops really work.
              </h2>
              <p className="text-base leading-relaxed text-[#0A2238]/75">
                Seafood retail runs on morning landings, weight adjustments on the cutting block, and loyal neighborhood customers. FISHVERSE brings digital storefronts, smart billing, and customer education together without forcing shops into rigid ecommerce templates.
              </p>
            </Reveal>

            <Reveal delay={0.08} className="lg:col-span-6 space-y-5">
              <div className="relative h-64 w-full overflow-hidden rounded-3xl ring-1 ring-[#061526]/10 shadow-md">
                <Image
                  src="/images/counter-display.webp"
                  alt="Modern coastal seafood counter with digital screen and QR stand"
                  fill
                  loading="eager"
                  className="object-cover"
                />
              </div>
              <div className="rounded-3xl bg-[#F4F8FB] p-6 ring-1 ring-[#061526]/8 grid gap-3 sm:grid-cols-2">
                {VALUE_POINTS.map((point) => (
                  <div key={point} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#00C9B7]/15 text-[#008E82]">
                      <Check className="h-3 w-3" strokeWidth={2.5} />
                    </span>
                    <p className="text-xs font-medium leading-relaxed text-[#061526]">{point}</p>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* SECTION 3: Platform Overview (Deep Ocean) */}
      <section id="platform" className="ocean-gradient-mesh py-24 lg:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-4">
              <Eyebrow>Platform Overview</Eyebrow>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl leading-[1.1]">
                Seven connected modules. One platform.
              </h2>
              <p className="text-base text-[#AAB8C5]">
                Every counter bill, QR storefront, TV screen, and analytics view shares the same live catalog and stock.
              </p>
            </div>
            <Link
              href="/platform"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#29D9F2] hover:text-white transition-colors"
            >
              See all seven modules <ArrowRight className="h-4 w-4" />
            </Link>
          </Reveal>

          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              return (
                <Reveal key={mod.title} delay={idx * 0.04}>
                  <Link href={mod.href} className="block h-full group">
                    <DoubleBezelCard
                      tone="dark"
                      className="h-full transition-colors duration-200 hover:ring-[#29D9F2]/40"
                      innerClassName="h-full p-7 flex flex-col justify-between"
                    >
                      <div>
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#00C9B7] to-[#29D9F2] text-[#061526]">
                          <Icon className="h-5 w-5" strokeWidth={1.8} />
                        </span>
                        <h3 className="mt-5 font-display text-xl font-bold text-white group-hover:text-[#29D9F2] transition-colors">
                          {mod.title}
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-[#AAB8C5]">
                          {mod.description}
                        </p>
                      </div>
                      <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#29D9F2]">
                        Explore <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </DoubleBezelCard>
                  </Link>
                </Reveal>
              );
            })}
          </div>

          <Reveal delay={0.12} className="mt-6">
            <Link href="/dashboard?tab=analytics" className="block group">
              <div className="rounded-3xl bg-[#0A2238]/80 p-7 ring-1 ring-white/10 transition-colors hover:ring-[#29D9F2]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#00C9B7] to-[#29D9F2] text-[#061526]">
                    <BarChart3 className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-bold text-white group-hover:text-[#29D9F2] transition-colors">
                      Business Analytics
                    </h3>
                    <p className="text-sm text-[#AAB8C5]">
                      Track daily revenue, QR scans, stock movement, and repeat buyers—without mixing views with completed sales.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#29D9F2] shrink-0">
                  Open Analytics <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
