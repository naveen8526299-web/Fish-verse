import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DoubleBezelCard, Eyebrow, IslandButton } from "@/components/MotionPrimitives";
import { PRICING_PLANS } from "@/data/fishverse";
import { Check, Minus, ShieldCheck } from "lucide-react";
import { BackButton } from "@/components/BackButton";

const COMPARISON_ROWS = [
  { feature: "Unique QR Storefront (fisso.in/s/shop)", starter: true, pro: true, elite: true },
  { feature: "Weight-Based Ordering (250g / 500g / 1kg / Custom)", starter: true, pro: true, elite: true },
  { feature: "Inventory & Low-Stock Alerts", starter: false, pro: true, elite: true },
  { feature: "Order Management + Final Weigh Approval", starter: false, pro: true, elite: true },
  { feature: "Offline-Ready POS Billing", starter: false, pro: true, elite: true },
  { feature: "Connected Fisso TV Screens", starter: "0", pro: "1 Screen", elite: "Multi-Screen" },
  { feature: "AI Ad Studio Credits (Tamil / English)", starter: "Preview", pro: "Limited Credits", elite: "High Volume" },
  { feature: "Multi-Branch & Multi-Staff Accounts", starter: false, pro: false, elite: true },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#061526] text-white">
      <Navbar />
      <main className="flex-1 pt-32 pb-24">
        <section className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mb-6">
            <BackButton fallbackHref="/" label="Back" theme="dark" />
          </div>
          <div className="mx-auto max-w-3xl text-center space-y-5">
            <Eyebrow>Subscription Tiers</Eyebrow>
            <h1 className="font-display text-4xl font-bold tracking-tight sm:text-6xl">
              Pricing designed for coastal retail growth.
            </h1>
            <p className="text-base text-[#AAB8C5] sm:text-lg">
              Start with a branded QR storefront and expand to offline POS, AI advertising, and connected 4K TV signage.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-xs text-[#29D9F2] ring-1 ring-white/10">
              <ShieldCheck className="h-4 w-4 text-[#00C9B7]" />
              These are proposed launch prices and may change before launch. Payments are not switched on yet.
            </div>
          </div>

          {/* Plan Cards */}
          <div className="mt-14 grid gap-8 lg:grid-cols-3">
            {PRICING_PLANS.map((plan) => (
              <DoubleBezelCard
                key={plan.id}
                tone="dark"
                innerClassName={`p-8 h-full flex flex-col justify-between ${
                  plan.highlighted
                    ? "bg-gradient-to-b from-[#0E2F4C] to-[#061526] ring-1 ring-[#29D9F2]/40"
                    : "bg-[#0A2238]/90"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-2xl font-bold text-white">{plan.name}</h2>
                    {plan.badge && (
                      <span className="rounded-full bg-[#29D9F2]/18 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#29D9F2]">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="font-display text-4xl font-bold text-white">
                      ₹{plan.priceMonthlyINR.toLocaleString("en-IN")}
                    </span>
                    <span className="text-sm text-[#AAB8C5]">/month</span>
                  </div>
                  <p className="mt-3 text-sm text-[#AAB8C5]">{plan.tagline}</p>

                  <ul className="mt-6 space-y-3">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm text-white/90">
                        <Check className="h-4 w-4 shrink-0 mt-0.5 text-[#00C9B7]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 pt-6 border-t border-white/10">
                  <Link
                    href={`/register?plan=${plan.id}`}
                    className={`block w-full rounded-full py-3 text-center text-sm font-bold transition-transform hover:scale-[1.01] ${
                      plan.highlighted
                        ? "bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] text-[#061526]"
                        : "bg-white/10 text-white hover:bg-white/15"
                    }`}
                  >
                    Select {plan.name}
                  </Link>
                </div>
              </DoubleBezelCard>
            ))}
          </div>

          {/* Comparison Matrix */}
          <div className="mt-20">
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Platform Capability Matrix
            </h2>
            <div className="mt-6 overflow-x-auto rounded-3xl bg-[#0A2238]/70 ring-1 ring-white/10">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-[#AAB8C5]">
                    <th className="px-6 py-4">Capability</th>
                    <th className="px-6 py-4">Starter (₹499)</th>
                    <th className="px-6 py-4 text-[#29D9F2]">Professional (₹999)</th>
                    <th className="px-6 py-4">Elite (₹1,999)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-white/[0.02]">
                      <td className="px-6 py-4 font-medium text-white">{row.feature}</td>
                      {(["starter", "pro", "elite"] as const).map((tier) => {
                        const val = row[tier];
                        return (
                          <td key={tier} className="px-6 py-4 text-[#AAB8C5]">
                            {val === true ? (
                              <Check className="h-4 w-4 text-[#00C9B7]" />
                            ) : val === false ? (
                              <Minus className="h-4 w-4 text-white/25" />
                            ) : (
                              <span className="font-mono text-xs text-white">{val}</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-14 text-center">
            <IslandButton href="/contact" variant="primary">
              Talk to Onboarding Team
            </IslandButton>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
