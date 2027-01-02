import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About FissoFish & VABNEX Innovations",
  description:
    "Built in Tamil Nadu for coastal and local seafood shops. Transparent Gross vs Net weights, bilingual UI, and digital storefront tools.",
  alternates: { canonical: "/about" },
};
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Eyebrow } from "@/components/MotionPrimitives";
import { OceanCanvas } from "@/components/OceanCanvas";
import { OceanVideoBackdrop } from "@/components/OceanVideoBackdrop";
import { ArrowRight } from "lucide-react";
import { BackButton } from "@/components/BackButton";

const PILLARS = [
  {
    title: "Built in Tamil Nadu first",
    body: "Designed around coastal retail workflows in Chennai, Tuticorin, Rameswaram, and Nagapattinam—with bilingual Tamil and English naming throughout.",
  },
  {
    title: "Honest about weights and data",
    body: "Seafood weights shift on the cutting block, and views are not sales. Every module models final weighing approval and separates enquiries from revenue.",
  },
  {
    title: "Resilient at the counter",
    body: "Harbour and market internet can drop mid-rush. POS billing caches approved prices locally and queues transactions safely until sync returns.",
  },
  {
    title: "Education as part of commerce",
    body: "When shoppers understand species names, edible yields, storage care, and verified nutrition, trust grows for every local shop.",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#061526]">
      <Navbar />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-[#030E1C] py-24 lg:py-32 text-center text-white">
          <OceanVideoBackdrop opacityClass="opacity-50" />
          <OceanCanvas />
          <div className="relative z-10 mx-auto max-w-4xl px-6 space-y-5">
            <div className="flex justify-center"><BackButton fallbackHref="/" label="Back" theme="dark" /></div>
            <Eyebrow>About Fisso</Eyebrow>
            <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl leading-[1.08]">
              Technology built for coastal seafood businesses.
            </h1>
            <p className="mx-auto max-w-2xl text-base text-[#AAB8C5] sm:text-lg">
              Our mission is to transform traditional seafood shops into connected, digitally managed businesses—without losing the craft of the morning market.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
              <Link
                href="/platform"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-7 text-sm font-semibold text-[#061526]"
              >
                Explore Platform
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

        <section className="mx-auto max-w-5xl px-6 py-20 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            {PILLARS.map((p) => (
              <div
                key={p.title}
                className="rounded-3xl bg-white p-8 ring-1 ring-[#061526]/10 shadow-sm"
              >
                <h2 className="font-display text-xl font-bold text-[#061526]">{p.title}</h2>
                <p className="mt-3 text-sm leading-relaxed text-[#0A2238]/75">{p.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
