"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Reveal, Eyebrow, AnimatedCounter } from "@/components/MotionPrimitives";
import { ArrowRight, QrCode, Tv } from "lucide-react";

type AdLang = "ta" | "en" | "bilingual";

const AD_COPY: Record<AdLang, { headline: string; sub: string }> = {
  ta: {
    headline: "இன்று புதியது · வஞ்சிரம்",
    sub: "5% தள்ளுபடி 1 கிலோவிற்கு மேல் • ₹1,200/kg",
  },
  en: {
    headline: "FRESH TODAY · Seer Fish",
    sub: "5% off above 1 kg • ₹1,200/kg",
  },
  bilingual: {
    headline: "இன்று புதியது · FRESH TODAY",
    sub: "வஞ்சிரம் / Seer Fish · 5% off above 1 kg · ₹1,200",
  },
};

export function DashboardAndAdsSection() {
  const [adLang, setAdLang] = useState<AdLang>("bilingual");
  const currentAd = AD_COPY[adLang];

  return (
    <>
      {/* SECTION 6: Shop-Owner Dashboard (Crisp White) */}
      <section className="bg-white text-[#061526] py-24 lg:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <Reveal className="lg:col-span-5 space-y-6">
              <Eyebrow tone="light">Shop-Owner Dashboard</Eyebrow>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#061526] sm:text-5xl leading-[1.1]">
                Run the whole shop from one screen.
              </h2>
              <p className="text-base leading-relaxed text-[#0A2238]/75">
                Update daily catch prices once, track orders awaiting weighing, monitor low-stock alerts, bill walk-in buyers even offline, and oversee every connected TV screen.
              </p>
              <div className="pt-1">
                <Link
                  href="/dashboard"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#061526] px-7 text-sm font-semibold text-white transition-transform hover:scale-[1.02]"
                >
                  Open dashboard demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>

            <Reveal delay={0.08} className="lg:col-span-7">
              <div className="rounded-3xl bg-[#061526] p-6 sm:p-8 text-white shadow-2xl ring-1 ring-[#061526]/10">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-white/10">
                  <span className="font-display text-sm font-bold text-white">
                    Marina Fresh Catch — Shop Studio
                  </span>
                  <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    • Sample Data
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-3 gap-4">
                  <div className="rounded-2xl bg-white/[0.05] p-4 ring-1 ring-white/10">
                    <p className="text-xs text-[#AAB8C5]">Today&apos;s sales</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-white">
                      <AnimatedCounter value={46820} prefix="₹" />
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/[0.05] p-4 ring-1 ring-white/10">
                    <p className="text-xs text-[#AAB8C5]">Orders</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-white">
                      <AnimatedCounter value={64} />
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/[0.05] p-4 ring-1 ring-white/10">
                    <p className="text-xs text-[#AAB8C5]">Low stock</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-amber-300">
                      <AnimatedCounter value={2} />
                    </p>
                  </div>
                </div>

                <div className="mt-5 rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#AAB8C5]">
                  <span>POS billing offline queue: ready</span>
                  <span className="text-[#00C9B7] font-semibold">3 TV displays linked</span>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* SECTION 7: AI Advertisement Studio (Deep Ocean) */}
      <section id="ai-studio" className="bg-[#0A2238] py-24 lg:py-32 border-t border-white/10">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <Reveal className="lg:col-span-6 order-2 lg:order-1">
              <div className="rounded-3xl bg-[#061526] p-6 ring-1 ring-white/12 space-y-5">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: "ta", label: "Tamil" },
                      { id: "en", label: "English" },
                      { id: "bilingual", label: "Tamil + English" },
                    ] as const
                  ).map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setAdLang(lang.id)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        adLang === lang.id
                          ? "bg-[#29D9F2] text-[#061526]"
                          : "bg-white/8 text-[#AAB8C5] hover:text-white"
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>

                <div className="relative overflow-hidden rounded-2xl bg-[#030E1C] p-5 ring-1 ring-[#22E4F5]/30 min-h-[260px] flex flex-col justify-between">
                  <video
                    autoPlay
                    muted
                    loop
                    playsInline
                    poster="/images/ocean-hero.webp"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
                  >
                    <source src="/videos/ocean-bg.mp4" type="video/mp4" />
                  </video>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#030E1C]/92 via-[#030E1C]/65 to-[#030E1C]/40" />

                  <div className="relative z-10 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="relative h-7 w-7 overflow-hidden rounded-lg ring-1 ring-white/25">
                        <Image
                          src="/images/fishverse-logo.webp"
                          alt="FISHVERSE emblem"
                          fill
                          loading="eager"
                          className="object-cover"
                        />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-white">
                        Marina Fresh Catch
                      </span>
                    </div>
                    <span className="rounded-full bg-[#00E5B8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#030E1C]">
                      FRESH OFFER
                    </span>
                  </div>

                  <div className="relative z-10 my-4 grid grid-cols-12 items-center gap-3">
                    <div className="col-span-7">
                      <p className="text-xs font-semibold text-[#22E4F5]">{currentAd.headline}</p>
                      <h3 className="mt-1 font-display text-lg font-bold text-white leading-snug">
                        {currentAd.sub}
                      </h3>
                    </div>
                    <div className="col-span-5">
                      <div className="relative h-24 w-full overflow-hidden rounded-xl ring-1 ring-white/25 shadow-lg">
                        <Image
                          src="/images/seer-fish.webp"
                          alt="Promotional seafood creative preview"
                          fill
                          loading="eager"
                          className="object-cover"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-3">
                    <span className="font-mono text-[11px] text-[#22E4F5]">
                      fishverse.com/s/marina-fresh-catch
                    </span>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[#030E1C]">
                      <QrCode className="h-7 w-7" />
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-[#AAB8C5]">
                  Exportable PNG Offer Poster &amp; WebM Offer Video available inside the studio.
                </p>
              </div>
            </Reveal>

            <Reveal delay={0.08} className="lg:col-span-6 order-1 lg:order-2 space-y-6">
              <Eyebrow>AI Advertisement Studio</Eyebrow>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl leading-[1.1]">
                Advertisements in Tamil and English, in minutes.
              </h2>
              <p className="text-base leading-relaxed text-[#AAB8C5]">
                Pick a seafood product, set today’s rate and offer, and preview promotional posters, social creatives, voice-over scripts, and QR cards before you approve and publish.
              </p>
              <div className="pt-1">
                <Link
                  href="/ai-advertising"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-7 text-sm font-semibold text-[#061526] transition-transform hover:scale-[1.02]"
                >
                  Try the ad studio demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* SECTION 8: Digital TV Advertising (Crisp White) */}
      <section className="bg-white text-[#061526] py-24 lg:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <Reveal className="mx-auto max-w-3xl text-center space-y-4">
            <Eyebrow tone="light">FISHVERSE TV Network</Eyebrow>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#061526] sm:text-5xl leading-[1.1]">
              Turn the screens in your shop into salespeople.
            </h2>
            <p className="text-base text-[#0A2238]/75">
              Pair store TVs, schedule morning and evening catch reels, and add a scannable QR overlay so counter shoppers can browse without waiting.
            </p>
          </Reveal>

          <Reveal delay={0.1} className="mt-12">
            <div className="relative overflow-hidden rounded-3xl bg-[#061526] ring-1 ring-[#061526]/15 aspect-[16/9] max-h-[440px] w-full flex flex-col justify-between p-6 sm:p-10 text-white shadow-2xl">
              <Image
                src="/images/pomfret-crab.webp"
                alt="In-store digital TV display preview"
                fill
                loading="eager"
                className="object-cover opacity-50"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#061526]/95 via-[#061526]/60 to-transparent" />

              <div className="relative z-10 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-medium text-[#29D9F2] backdrop-blur-md">
                  <Tv className="h-3.5 w-3.5" /> Counter Screen 01
                </span>
                <span className="text-xs text-[#AAB8C5]">
                  TV advertisement preview · sample QR overlay
                </span>
              </div>

              <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00C9B7]">
                    வாவல் & நண்டு · Fresh Landing
                  </p>
                  <h3 className="font-display text-2xl sm:text-4xl font-bold text-white">
                    Silver Pomfret & Blue Swimmer Crab
                  </h3>
                  <p className="text-sm text-[#AAB8C5]">
                    Scan QR at the counter to reserve your cut before evening rush
                  </p>
                </div>
                <div className="flex items-center gap-3 rounded-2xl bg-[#061526]/90 p-3 ring-1 ring-white/15">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#061526]">
                    <QrCode className="h-9 w-9" />
                  </div>
                  <div className="text-xs">
                    <p className="font-semibold text-white">Scan to order</p>
                    <p className="font-mono text-[#29D9F2]">/s/marina-fresh-catch</p>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
