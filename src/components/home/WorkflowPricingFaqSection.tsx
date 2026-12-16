"use client";

import { useState } from "react";
import Link from "next/link";
import { Reveal, Eyebrow } from "@/components/MotionPrimitives";
import { PRICING_PLANS } from "@/data/fishverse";
import { Check, ChevronDown, ArrowRight } from "lucide-react";
import { OceanVideoBackdrop } from "@/components/OceanVideoBackdrop";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Register your shop",
    body: "Add your branches, staff roles, and daily fresh-catch catalog in Tamil and English.",
  },
  {
    step: "02",
    title: "Share your QR storefront",
    body: "Customers scan at the counter or order online with weight selection and stock visibility.",
  },
  {
    step: "03",
    title: "Run POS, AI ads & TV screens",
    body: "Bill walk-in shoppers even offline and keep counter TVs updated with today's catch.",
  },
  {
    step: "04",
    title: "Grow with insight",
    body: "Track verified completed sales separately from enquiries and keep repeat buyers coming back.",
  },
];

const FAQS = [
  {
    q: "How do weight-based orders work?",
    a: "Customers select an estimated weight such as 250 g, 500 g, or 1 kg. After cleaning and cutting on the counter scale, the shop enters the exact weight and customers confirm if the final amount differs from the estimate.",
  },
  {
    q: "Does POS billing work when the shop internet drops?",
    a: "Yes. Approved catalog items and prices stay cached locally. Offline bills receive unique transaction IDs, show a pending sync badge, and reconcile automatically without duplicate entries once connectivity returns.",
  },
  {
    q: "Are online payments and AI video rendering live right now?",
    a: "Not yet. This early preview showcases the complete platform experience using sample data. Payments, database persistence, and live AI rendering connect in upcoming rollout stages.",
  },
  {
    q: "Are the ₹499, ₹999, and ₹1,999 prices final?",
    a: "These are proposed launch prices and may change before launch. Plans remain configurable from the administration console.",
  },
];

export function WorkflowPricingFaqSection() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      {/* SECTION 11: How It Works (Deep Ocean) */}
      <section className="bg-[#0A2238] py-24 lg:py-32 border-t border-white/10">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <Reveal className="max-w-2xl space-y-4">
            <Eyebrow>How FISHVERSE Works</Eyebrow>
            <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl leading-[1.1]">
              From counter to connected in four steps.
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item, idx) => (
              <Reveal key={item.step} delay={idx * 0.05}>
                <div className="h-full rounded-3xl bg-[#061526] p-7 ring-1 ring-white/10">
                  <span className="font-mono text-xs font-bold text-[#29D9F2]">{item.step}</span>
                  <h3 className="mt-3 font-display text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#AAB8C5]">{item.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 12: Pricing Plans (Crisp White) */}
      <section className="bg-white text-[#061526] py-24 lg:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <Reveal className="mx-auto max-w-2xl text-center space-y-4">
            <Eyebrow tone="light">Pricing Plans</Eyebrow>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#061526] sm:text-5xl">
              Simple monthly plans for every shop.
            </h2>
            <p className="text-sm text-[#0A2238]/70">
              These are proposed launch prices and may change before launch. Payments are not switched on yet.
            </p>
          </Reveal>

          <div className="mt-14 grid gap-8 lg:grid-cols-3">
            {PRICING_PLANS.map((plan, idx) => (
              <Reveal key={plan.id} delay={idx * 0.05}>
                <div
                  className={`relative h-full rounded-3xl bg-white p-8 flex flex-col justify-between ${
                    plan.highlighted
                      ? "ring-2 ring-[#00C9B7] shadow-[0_20px_50px_-20px_rgba(0,201,183,0.3)]"
                      : "ring-1 ring-[#061526]/12"
                  }`}
                >
                  {plan.badge && (
                    <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-4 py-1 text-[11px] font-bold text-[#061526]">
                      Most popular
                    </span>
                  )}
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#061526]">{plan.name}</h3>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="font-display text-4xl font-bold text-[#061526]">
                        ₹{plan.priceMonthlyINR.toLocaleString("en-IN")}
                      </span>
                      <span className="text-sm text-[#0A2238]/65">/month</span>
                    </div>
                    <p className="mt-3 text-sm text-[#0A2238]/75">{plan.tagline}</p>
                    <ul className="mt-6 space-y-3">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 text-sm text-[#061526]">
                          <Check className="h-4 w-4 shrink-0 mt-0.5 text-[#008E82]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    href="/register"
                    className={`mt-8 block w-full rounded-full py-3 text-center text-sm font-semibold transition-transform hover:scale-[1.01] ${
                      plan.highlighted
                        ? "bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] text-[#061526]"
                        : "bg-[#061526] text-white"
                    }`}
                  >
                    Get Started
                  </Link>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 13: FAQ (Soft Ice-Blue Secondary Surface) */}
      <section className="bg-[#EEF4F7] text-[#061526] py-24 lg:py-28">
        <div className="mx-auto max-w-4xl px-6 lg:px-8">
          <Reveal className="text-center space-y-3">
            <Eyebrow tone="light">Questions</Eyebrow>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#061526] sm:text-4xl">
              Frequently asked questions
            </h2>
          </Reveal>

          <div className="mt-10 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl bg-white ring-1 ring-[#061526]/10 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left cursor-pointer"
                  >
                    <span className="font-display text-base font-semibold text-[#061526]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#008E82] transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm leading-relaxed text-[#0A2238]/75">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 14: Bottom CTA (Deep Ocean Video) */}
      <section className="relative overflow-hidden bg-[#030E1C] py-24 border-t border-white/10">
        <OceanVideoBackdrop opacityClass="opacity-45" />
        <div className="relative z-10 mx-auto max-w-4xl px-6 lg:px-8 text-center space-y-6">
          <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Ready to bring your shop into FISHVERSE?
          </h2>
          <p className="mx-auto max-w-2xl text-base text-[#AAB8C5]">
            Explore the interactive Shop Studio, scan through the customer storefront, or email{" "}
            <a
              href="mailto:vabnex.innovation@gmail.com"
              className="text-[#29D9F2] hover:underline"
            >
              vabnex.innovation@gmail.com
            </a>{" "}
            to speak with our team in Tamil Nadu.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/register"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-7 text-sm font-semibold text-[#061526]"
            >
              Get Started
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
    </>
  );
}
