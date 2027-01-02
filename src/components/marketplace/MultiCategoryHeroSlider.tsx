"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { AppLang } from "@/lib/i18n";
import { isApiMediaUrl } from "@/lib/marketplace-types";
import type { ShopAdRow } from "@/lib/categories-db";
import { buildAdDestinationUrl, isAdLive } from "@/lib/ads-templates";

interface HeroSlide {
  id: string;
  image: string;
  badgeEn: string;
  badgeTa: string;
  titleEn: string;
  titleTa: string;
  subEn: string;
  subTa: string;
  ctaEn: string;
  ctaTa: string;
  href: string;
  adId?: string;
}

const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    id: "seafood",
    image: "/images/hero-seer-editorial.webp",
    badgeEn: "Fish & Seafood",
    badgeTa: "மீன் & கடல் உணவு",
    titleEn: "Fresh Seafood. Straight to Your Kitchen.",
    titleTa: "புதிய கடல் & அணை மீன்கள். உங்கள் சமையலறைக்கு.",
    subEn: "Discover fresh fish from trusted local shops.",
    subTa: "நம்பகமான உள்ளூர் கடைகளில் இருந்து புதிய மீன்கள்.",
    ctaEn: "Shop Seafood",
    ctaTa: "மீன் வாங்க",
    href: "/category/fish",
  },
  {
    id: "mutton",
    image: "/images/cat-mutton.webp",
    badgeEn: "Goat & Mutton",
    badgeTa: "ஆட்டுக்கறி / மட்டன்",
    titleEn: "Premium Mutton for Every Special Meal.",
    titleTa: "ஒவ்வொரு சிறப்பு உணவிற்கும் தரமான மட்டன்.",
    subEn: "Choose your favourite cuts and order fresh.",
    subTa: "உங்களுக்கு விருப்பமான துண்டுகளைத் தேர்வு செய்யுங்கள்.",
    ctaEn: "Shop Mutton",
    ctaTa: "மட்டன் வாங்க",
    href: "/category/mutton",
  },
  {
    id: "chicken",
    image: "/images/cat-chicken.webp",
    badgeEn: "Chicken & Naatu Kozhi",
    badgeTa: "சிக்கன் & நாட்டுக்கோழி",
    titleEn: "Fresh Chicken. Perfectly Prepared.",
    titleTa: "புதிய சிக்கன். கச்சிதமாக வெட்டப்பட்டது.",
    subEn: "Your favourite chicken cuts, just a few clicks away.",
    subTa: "விரும்பிய சிக்கன் கட் வகைகள் உடனடி ஆர்டரில்.",
    ctaEn: "Shop Chicken",
    ctaTa: "சிக்கன் வாங்க",
    href: "/category/chicken",
  },
  {
    id: "local",
    image: "/images/counter-display.webp",
    badgeEn: "FissoFish Marketplace",
    badgeTa: "உள்ளூர் கடைகள்",
    titleEn: "Your Neighbourhood Shops, Now Online.",
    titleTa: "உங்கள் பகுதி கடைகள் இப்போது ஆன்லைனில்.",
    subEn: "Shop fresh. Shop local. Shop FissoFish.",
    subTa: "புதிதாக, நம்பிக்கையுடன் FissoFish-இல் வாங்குங்கள்.",
    ctaEn: "Explore Categories",
    ctaTa: "பிரிவுகளைப் பார்க்க",
    href: "#categories",
  },
];

function trackAdEvent(adId: string, metric: "impression" | "click") {
  fetch("/api/ads/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adId, metric }),
    keepalive: true,
  }).catch(() => {});
}

export function MultiCategoryHeroSlider({
  lang,
  ads = [],
}: {
  lang: AppLang;
  ads?: ShopAdRow[];
}) {
  const sponsoredSlides: HeroSlide[] = ads
    .filter((a) => a.placement === "homepage_banner" && isAdLive(a) && Boolean(a.banner_image))
    .slice(0, 3)
    .map((a) => {
      const isPlatform = a.funding_source === "platform_funded";
      return {
        id: `ad-${a.id}`,
        adId: a.id,
        image: a.banner_image || "/images/hero-seer-editorial.webp",
        badgeEn: isPlatform ? "Platform Offer • FissoFish" : `Sponsored • ${a.shop_name}`,
        badgeTa: isPlatform ? "சிறப்பு சலுகை • FissoFish" : `விளம்பரம் • ${a.shop_name}`,
        titleEn: a.title,
        titleTa: a.title,
        subEn: a.subtitle || `Fresh picks from ${a.shop_name}`,
        subTa: a.subtitle || `${a.shop_name} கடை சிறப்பு`,
        ctaEn: a.cta_label || "Shop Now",
        ctaTa: a.cta_label || "வாங்குக",
        href: buildAdDestinationUrl(a),
      };
    });

  const slides = [...sponsoredSlides, ...DEFAULT_HERO_SLIDES];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIdx = index % slides.length;
  const active = slides[safeIdx];

  useEffect(() => {
    if (paused) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  useEffect(() => {
    if (active?.adId) {
      trackAdEvent(active.adId, "impression");
    }
  }, [active?.adId]);

  return (
    <section
      aria-label="Featured Fresh Food Banners"
      className="relative overflow-hidden rounded-3xl bg-[#102B2E] shadow-[0_14px_38px_rgba(16,43,46,0.16)] ring-1 ring-[#102B2E]/10"
    >
      <div className="relative h-[280px] sm:h-[330px] md:h-[370px] w-full">
        <Image
          src={active.image}
          alt={lang === "ta" ? active.titleTa : active.titleEn}
          fill
          priority={safeIdx === 0}
          sizes="(max-width: 768px) 100vw, 1200px"
          unoptimized={isApiMediaUrl(active.image)}
          className="object-cover object-center transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#102B2E]/92 via-[#102B2E]/70 to-[#102B2E]/20" />

        <div className="relative z-10 h-full flex flex-col justify-between p-5 sm:p-8 md:p-10 max-w-2xl">
          <div className="space-y-3 my-auto">
            <span className="inline-flex items-center rounded-full bg-[#F2EAE0] px-3 py-1 text-xs font-extrabold text-[#102B2E]">
              {lang === "ta" ? active.badgeTa : active.badgeEn}
            </span>
            <h1 className="font-display text-2xl sm:text-4xl md:text-[2.65rem] font-extrabold leading-[1.12] tracking-tight text-[#F8F7F2]">
              {lang === "ta" ? active.titleTa : active.titleEn}
            </h1>
            <p className="text-sm sm:text-base text-[#E7EFE9]/95 max-w-lg leading-relaxed">
              {lang === "ta" ? active.subTa : active.subEn}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={active.href}
                onClick={() => {
                  if (active.adId) trackAdEvent(active.adId, "click");
                }}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#F8F7F2] px-5 text-sm font-extrabold text-[#102B2E] shadow hover:bg-[#E7EFE9] transition"
              >
                {lang === "ta" ? active.ctaTa : active.ctaEn}
                <ArrowRight className="h-4 w-4 text-[#205651]" />
              </Link>
              <Link
                href="#shops"
                className="inline-flex min-h-[48px] items-center rounded-2xl px-4 text-sm font-bold text-[#F8F7F2] ring-1 ring-[#F8F7F2]/40 hover:bg-white/10 transition"
              >
                {lang === "ta" ? "கடைகளைப் பார்க்க" : "Find local shops"}
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Hero Banner Slides">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIdx}
                  aria-label={`Show banner ${idx + 1}: ${s.titleEn}`}
                  onClick={() => setIndex(idx)}
                  className="min-h-[44px] min-w-[28px] inline-flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`h-2 rounded-full transition-all ${
                      idx === safeIdx ? "w-7 bg-[#F2EAE0]" : "w-2 bg-white/45"
                    }`}
                  />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={paused ? "Resume banner rotation" : "Pause banner rotation"}
                onClick={() => setPaused((p) => !p)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/55 cursor-pointer"
              >
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
              <button
                type="button"
                aria-label="Previous banner"
                onClick={() => setIndex((i) => (i - 1 + slides.length) % slides.length)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/55 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next banner"
                onClick={() => setIndex((i) => (i + 1) % slides.length)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/55 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
