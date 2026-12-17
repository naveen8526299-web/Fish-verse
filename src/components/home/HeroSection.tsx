"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { FishverseLogo } from "@/components/FishverseLogo";
import { OceanCanvas } from "@/components/OceanCanvas";
import { OceanVideoBackdrop } from "@/components/OceanVideoBackdrop";
import { ArrowRight, Sparkles } from "lucide-react";

export function HeroSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const cardsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from(".hero-stagger", {
        y: 22,
        opacity: 0,
        duration: 0.8,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });

      gsap.to(".hero-float-card-a", {
        y: -8,
        duration: 3.4,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      gsap.to(".hero-float-card-b", {
        y: 8,
        duration: 3.9,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="top"
      className="relative min-h-[90dvh] overflow-hidden bg-[#030E1C] pt-14 pb-24 lg:pt-20 lg:pb-32 flex items-center"
    >
      {/* Real HD Underwater Ocean Video + Realistic Sunlight Bloom */}
      <OceanVideoBackdrop opacityClass="opacity-85" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#030E1C]/82 via-[#030E1C]/38 to-transparent" />

      {/* Subtle natural caustic shimmer & suspended plankton motes */}
      <OceanCanvas />

      <div className="relative z-10 mx-auto max-w-7xl px-6 lg:px-8 w-full">
        <div className="grid items-center gap-14 lg:grid-cols-12">
          {/* Left Headline & CTAs */}
          <div className="lg:col-span-7 space-y-7">
            <div className="hero-stagger inline-flex items-center gap-3 rounded-full bg-white/[0.06] px-4 py-1.5 ring-1 ring-[#22E4F5]/30 backdrop-blur-xl">
              <FishverseLogo animated size="sm" href="" />
              <span className="h-4 w-px bg-white/15" />
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#22E4F5]">
                <Sparkles className="h-3 w-3 text-[#00E5B8]" />
                Ocean Commerce OS
              </span>
            </div>

            <h1 className="hero-stagger font-display text-5xl font-extrabold tracking-tight text-white sm:text-6xl lg:text-[4.55rem] lg:leading-[1.03]">
              Transform Your{" "}
              <span className="block bg-gradient-to-r from-[#00E5B8] via-[#22E4F5] to-[#7CF7FF] bg-clip-text text-transparent">
                Seafood Business.
              </span>
            </h1>

            <p className="hero-stagger max-w-xl text-lg leading-relaxed text-[#C2D4E3]">
              One intelligent platform for seafood shopping, smart billing, digital storefronts, AI advertising and business growth.
            </p>

            <div className="hero-stagger flex flex-wrap items-center gap-4 pt-1">
              <Link
                href="/platform"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#00E5B8] via-[#22E4F5] to-[#38BDF8] px-7 text-sm font-bold text-[#030E1C] shadow-[0_0_38px_rgba(34,228,245,0.45)] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
              >
                Explore Platform
                <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
              </Link>
              <Link
                href="/shop-admin"
                className="inline-flex h-12 items-center rounded-full bg-white/10 px-7 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur-xl transition-colors hover:bg-white/16"
              >
                Live Shop Admin
              </Link>
              <Link
                href="/s/marina-fresh-catch"
                className="inline-flex h-12 items-center rounded-full px-5 text-sm font-semibold text-[#22E4F5] hover:text-white transition-colors"
              >
                Customer Shop →
              </Link>
            </div>

            <p className="hero-stagger pt-2 text-xs font-medium tracking-[0.22em] uppercase text-[#AAB8C5]">
              The Ocean. The Knowledge. The Experience.
            </p>
          </div>

          {/* Right: Two Staggered Frosted Reef Cards */}
          <div ref={cardsRef} className="lg:col-span-5 space-y-5">
            <div className="hero-stagger hero-float-card-a rounded-3xl bg-gradient-to-br from-[#0A2945]/85 to-[#06182C]/90 p-3.5 ring-1 ring-[#22E4F5]/30 backdrop-blur-2xl shadow-[0_24px_60px_-15px_rgba(0,0,0,0.7)] sm:mr-6">
              <div className="flex items-center gap-4">
                <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-2xl ring-1 ring-white/15">
                  <Image
                    src="/images/seer-fish.webp"
                    alt="Seer Fish steaks on crushed ice"
                    fill
                    priority
                    className="object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#22E4F5]">வஞ்சிரம் · Coastal</span>
                    <span className="rounded-full bg-[#00E5B8]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#00E5B8] ring-1 ring-[#00E5B8]/30">
                      Available
                    </span>
                  </div>
                  <h2 className="mt-1 font-display text-lg font-bold text-white">
                    Seer Fish
                  </h2>
                  <p className="mt-1 font-mono text-sm font-bold text-white">
                    ₹1,200/kg{" "}
                    <span className="font-sans text-[11px] font-normal text-[#AAB8C5]">
                      · live rate
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="hero-stagger hero-float-card-b rounded-3xl bg-gradient-to-br from-[#0A2945]/85 to-[#06182C]/90 p-3.5 ring-1 ring-[#00E5B8]/30 backdrop-blur-2xl shadow-[0_24px_60px_-15px_rgba(0,0,0,0.7)] sm:ml-6">
              <div className="flex items-center gap-4">
                <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-2xl ring-1 ring-white/15">
                  <Image
                    src="/images/prawns-snapper.webp"
                    alt="Fresh wild Tiger Prawns on crushed ice"
                    fill
                    priority
                    className="object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#FF9F6E]">இறால் · Harbour</span>
                    <span className="rounded-full bg-[#00E5B8]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#00E5B8] ring-1 ring-[#00E5B8]/30">
                      Available
                    </span>
                  </div>
                  <h2 className="mt-1 font-display text-lg font-bold text-white">
                    Tiger Prawns
                  </h2>
                  <p className="mt-1 font-mono text-sm font-bold text-white">
                    ₹650/kg{" "}
                    <span className="font-sans text-[11px] font-normal text-[#AAB8C5]">
                      · live rate
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
