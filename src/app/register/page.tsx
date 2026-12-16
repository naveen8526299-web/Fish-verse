"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { FishverseLogo } from "@/components/FishverseLogo";
import { DoubleBezelCard, DemoBadge } from "@/components/MotionPrimitives";
import { PRICING_PLANS } from "@/data/fishverse";
import { CheckCircle2 } from "lucide-react";

export default function RegisterPage() {
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [city, setCity] = useState("Chennai");
  const [plan, setPlan] = useState<"starter" | "professional" | "elite">("professional");
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const slug = (shopName || "marina-fresh-catch")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    setCreatedSlug(slug || "marina-fresh-catch");
  };

  return (
    <div className="min-h-screen ocean-gradient-mesh flex flex-col justify-center px-6 py-12">
      <div className="mx-auto w-full max-w-5xl grid gap-10 lg:grid-cols-12 items-center">
        <div className="lg:col-span-5 space-y-6">
          <FishverseLogo size="lg" href="/" />
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Register your seafood business on FISHVERSE.
          </h1>
          <p className="text-sm leading-relaxed text-[#AAB8C5]">
            Preview how a seafood retailer claims their unique <code className="text-[#29D9F2]">fishverse.com/s/shop-name</code> link and configures their workspace.
          </p>
        </div>

        <div className="lg:col-span-7">
          <DoubleBezelCard tone="dark" innerClassName="p-6 sm:p-10 bg-[#061526]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-white/10">
              <h2 className="font-display text-xl font-bold text-white">
                Create your shop account
              </h2>
              <DemoBadge label="Preview" />
            </div>

            {createdSlug ? (
              <div className="mt-6 rounded-2xl bg-[#00C9B7]/10 p-6 ring-1 ring-[#00C9B7]/35 space-y-4">
                <div className="flex items-center gap-2 text-[#00C9B7]">
                  <CheckCircle2 className="h-5 w-5" />
                  <h3 className="font-display text-lg font-bold text-white">
                    Preview Storefront Route Generated
                  </h3>
                </div>
                <p className="text-sm text-[#AAB8C5]">
                  In Stage 2+, this creates your isolated tenant workspace in Supabase. Right now, you can inspect the interactive Storefront & Dashboard previews:
                </p>
                <div className="rounded-xl bg-[#061526] p-3 font-mono text-xs text-[#29D9F2]">
                  fishverse.com/s/{createdSlug}
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href={`/s/${createdSlug}`}
                    className="rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-5 py-2.5 text-xs font-bold text-[#061526]"
                  >
                    Preview Storefront
                  </Link>
                  <Link
                    href="/dashboard"
                    className="rounded-full bg-white/10 px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    Open Owner Dashboard
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                      Shop / Brand Name *
                    </label>
                    <input
                      required
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="Marina Fresh Catch"
                      className="w-full rounded-xl bg-[#0A2238] px-4 py-3 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                      Owner Full Name *
                    </label>
                    <input
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="Karthikeyan M"
                      className="w-full rounded-xl bg-[#0A2238] px-4 py-3 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                    Primary City / Market
                  </label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-xl bg-[#0A2238] px-4 py-3 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-2">
                    Proposed Launch Plan
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {PRICING_PLANS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPlan(p.id)}
                        className={`rounded-xl p-3 text-left ring-1 transition-all cursor-pointer ${
                          plan === p.id
                            ? "bg-[#29D9F2]/15 ring-[#29D9F2] text-white"
                            : "bg-[#0A2238] ring-white/10 text-[#AAB8C5]"
                        }`}
                      >
                        <p className="text-xs font-bold">{p.name}</p>
                        <p className="font-mono text-sm font-semibold text-[#29D9F2]">
                          ₹{p.priceMonthlyINR}/mo
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] py-3.5 text-sm font-bold text-[#061526] cursor-pointer"
                >
                  Create Shop Account
                </button>

                <p className="text-center text-xs text-[#AAB8C5]">
                  Already exploring?{" "}
                  <Link href="/login" className="text-[#29D9F2] hover:underline">
                    Back to Login
                  </Link>
                </p>
              </form>
            )}
          </DoubleBezelCard>
        </div>
      </div>
    </div>
  );
}
