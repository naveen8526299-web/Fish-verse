import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Eyebrow } from "@/components/MotionPrimitives";
import { OceanCanvas } from "@/components/OceanCanvas";
import { OceanVideoBackdrop } from "@/components/OceanVideoBackdrop";
import { ArrowRight } from "lucide-react";
import { BackButton } from "@/components/BackButton";

const SEGMENTS = [
  {
    title: "Independent Fish Shops",
    audience: "Primary Customer",
    body: "Replace manual price boards and paper registers with a QR storefront, weight-aware checkout, and offline-ready counter billing.",
  },
  {
    title: "Multi-Branch Seafood Retailers",
    audience: "Primary Customer",
    body: "Manage separate branch stock, staff cashier accounts, unified festive offers, and in-store TV screens from one Shop Studio.",
  },
  {
    title: "Seafood Distributors",
    audience: "Primary Customer",
    body: "Coordinate morning harbour allocations, track B2B standing orders, and maintain accurate species & batch availability.",
  },
  {
    title: "Restaurants & Hotels",
    audience: "Secondary Customer",
    body: "Order bulk centre-cut steaks or cleaned prawns with transparent final-weight confirmation and digital receipts.",
  },
  {
    title: "Home Seafood Shoppers",
    audience: "Secondary Customer",
    body: "Verify what is fresh and available before ordering, select exact weights and cuts, and reorder favourites in seconds.",
  },
  {
    title: "Seafood Enthusiasts",
    audience: "Secondary Customer",
    body: "Explore Tamil & scientific species names, regional cooking methods, storage guidance, and verified nutritional profiles.",
  },
];

export default function SolutionsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#061526]">
      <Navbar />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-[#030E1C] py-24 lg:py-32 text-center text-white">
          <OceanVideoBackdrop opacityClass="opacity-50" />
          <OceanCanvas />
          <div className="relative z-10 mx-auto max-w-4xl px-6 space-y-5">
            <div className="flex justify-center"><BackButton fallbackHref="/" label="Back" theme="dark" /></div>
            <Eyebrow>Solutions</Eyebrow>
            <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl leading-[1.08]">
              Built for every layer of the seafood ecosystem.
            </h1>
            <p className="mx-auto max-w-2xl text-base text-[#AAB8C5] sm:text-lg">
              From neighborhood coastal counters in Tamil Nadu to multi-branch retail chains and culinary buyers.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
              <Link
                href="/shop/ar-fish-house"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-7 text-sm font-semibold text-[#061526]"
              >
                Open QR Storefront
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex h-12 items-center rounded-full bg-white/8 px-7 text-sm font-semibold text-white ring-1 ring-white/15 hover:bg-white/14"
              >
                Owner Dashboard
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {SEGMENTS.map((seg) => (
              <div
                key={seg.title}
                className="rounded-3xl bg-white p-8 ring-1 ring-[#061526]/10 shadow-sm"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#008E82]">
                  {seg.audience}
                </p>
                <h2 className="mt-2 font-display text-xl font-bold text-[#061526]">{seg.title}</h2>
                <p className="mt-3 text-sm leading-relaxed text-[#0A2238]/75">{seg.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
