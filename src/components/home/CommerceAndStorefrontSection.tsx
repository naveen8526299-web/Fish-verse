"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Reveal, DoubleBezelCard, Eyebrow } from "@/components/MotionPrimitives";
import { SEAFOOD_CATALOG } from "@/data/fishverse";
import { QrCode, ArrowRight, Scale } from "lucide-react";

const WEIGHT_OPTIONS = [
  { label: "250 g", grams: 250 },
  { label: "500 g", grams: 500 },
  { label: "1 kg", grams: 1000 },
  { label: "1.5 kg", grams: 1500 },
];

export function CommerceAndStorefrontSection() {
  const [selectedGrams, setSelectedGrams] = useState(500);
  const [finalWeighedGrams, setFinalWeighedGrams] = useState(535);
  const basePricePerKg = 1200;
  const estimatedPrice = Math.round((basePricePerKg * selectedGrams) / 1000);
  const finalPrice = Math.round((basePricePerKg * finalWeighedGrams) / 1000);

  return (
    <>
      {/* SECTION 4: Smart Seafood Commerce (Crisp White) */}
      <section id="solutions" className="bg-white text-[#061526] py-24 lg:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <Reveal className="lg:col-span-6 space-y-6">
              <Eyebrow tone="light">Smart Seafood Commerce</Eyebrow>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#061526] sm:text-5xl leading-[1.1]">
                Live prices and availability, always visible.
              </h2>
              <p className="text-base leading-relaxed text-[#0A2238]/75">
                Customers see what is available before ordering, choose 250 g, 500 g, 1 kg or custom weights, and confirm the final price if the scaled weight differs slightly from the estimate.
              </p>

              <div className="space-y-3 pt-2">
                {SEAFOOD_CATALOG.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-2xl bg-[#F4F8FB] px-4 py-3 ring-1 ring-[#061526]/8"
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-[#061526]">
                        {item.nameEn}{" "}
                        <span className="font-normal text-[#008E82]">· {item.nameTa.split(" ")[0]}</span>
                      </p>
                      <p className="text-xs text-[#0A2238]/65">{item.catchOrigin}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold text-[#061526]">
                        ₹{item.pricePerKg}/kg
                      </p>
                      <span className="text-[11px] font-semibold text-[#008E82]">
                        {item.status === "low_stock" ? "Limited catch" : "Available"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>

            {/* Interactive Weight Confirmation Card */}
            <Reveal delay={0.08} className="lg:col-span-6">
              <DoubleBezelCard tone="light" innerClassName="p-7 sm:p-8">
                <div className="flex items-center justify-between pb-5 border-b border-[#061526]/10">
                  <div className="flex items-center gap-2.5">
                    <Scale className="h-5 w-5 text-[#008E82]" />
                    <h3 className="font-display text-lg font-bold text-[#061526]">
                      Weight-Based Order Confirmation
                    </h3>
                  </div>
                  <span className="text-xs font-mono text-[#0A2238]/60">₹{basePricePerKg}/kg</span>
                </div>

                <div className="mt-6 space-y-6">
                  <div>
                    <p className="text-xs font-semibold text-[#0A2238]/75">
                      Requested pack weight
                    </p>
                    <div className="mt-3 grid grid-cols-4 gap-2">
                      {WEIGHT_OPTIONS.map((w) => (
                        <button
                          key={w.grams}
                          type="button"
                          onClick={() => {
                            setSelectedGrams(w.grams);
                            setFinalWeighedGrams(w.grams + 35);
                          }}
                          className={`rounded-xl py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                            selectedGrams === w.grams
                              ? "bg-[#061526] text-white"
                              : "bg-[#F4F8FB] text-[#061526] hover:bg-[#061526]/10"
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-[#0A2238]/75">
                      <span>Actual weight after cleaning & cutting</span>
                      <span className="font-mono text-[#061526]">{finalWeighedGrams} g</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Actual weight in grams"
                      min={Math.max(150, selectedGrams - 120)}
                      max={selectedGrams + 180}
                      step={5}
                      value={finalWeighedGrams}
                      onChange={(e) => setFinalWeighedGrams(Number(e.target.value))}
                      className="mt-3 w-full accent-[#00C9B7] cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4 rounded-2xl bg-[#F4F8FB] p-4 ring-1 ring-[#061526]/8">
                    <div>
                      <p className="text-xs text-[#0A2238]/65">Estimate</p>
                      <p className="mt-1 font-mono text-xl font-bold text-[#061526]">
                        ₹{estimatedPrice}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#008E82]">Final price for approval</p>
                      <p className="mt-1 font-mono text-xl font-bold text-[#061526]">
                        ₹{finalPrice}
                      </p>
                    </div>
                  </div>
                </div>
              </DoubleBezelCard>
            </Reveal>
          </div>
        </div>
      </section>

      {/* SECTION 5: Customer QR Storefront (Deep Ocean) */}
      <section className="bg-[#061526] py-24 lg:py-32 border-t border-white/10">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <Reveal className="lg:col-span-6 space-y-6">
              <Eyebrow>Customer QR Storefront</Eyebrow>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl leading-[1.1]">
                Every shop gets its own online storefront.
              </h2>
              <p className="text-base leading-relaxed text-[#AAB8C5]">
                Share a direct link like <span className="font-mono text-[#29D9F2]">fishverse.com/s/marina-fresh-catch</span> or print your shop QR code for the counter. Regular buyers browse today’s catch, pick weights, choose pickup or delivery, and reorder favourites effortlessly.
              </p>
              <div className="pt-2">
                <Link
                  href="/s/marina-fresh-catch"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-7 text-sm font-semibold text-[#061526] shadow-[0_0_28px_rgba(41,217,242,0.35)] transition-transform hover:scale-[1.02]"
                >
                  Open storefront demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>

            <Reveal delay={0.08} className="lg:col-span-6">
              <div className="mx-auto max-w-md rounded-[2.2rem] bg-[#0A2238] p-5 ring-1 ring-white/15 shadow-2xl">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div>
                    <p className="font-display text-base font-bold text-white">
                      Marina Fresh Catch
                    </p>
                    <p className="text-xs text-[#AAB8C5]">Besant Nagar, Chennai • Open today</p>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#061526]">
                    <QrCode className="h-7 w-7" />
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {[
                    {
                      name: "Silver Pomfret",
                      tamil: "வெள்ளை வாவல்",
                      price: "₹1,340/kg",
                      img: "/images/pomfret-crab.webp",
                    },
                    {
                      name: "Tiger Prawns",
                      tamil: "இறால்",
                      price: "₹890/kg",
                      img: "/images/prawns-snapper.webp",
                    },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center gap-3.5 rounded-2xl bg-[#061526] p-3 ring-1 ring-white/10"
                    >
                      <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl">
                        <Image
                          src={item.img}
                          alt={item.name}
                          fill
                          loading="eager"
                          className="object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-[#29D9F2]">{item.tamil}</p>
                        <p className="font-display text-sm font-bold text-white">{item.name}</p>
                        <p className="font-mono text-xs text-[#AAB8C5]">{item.price}</p>
                      </div>
                      <span className="rounded-full bg-[#00C9B7]/15 px-2.5 py-1 text-[10px] font-semibold text-[#00C9B7]">
                        Available
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
