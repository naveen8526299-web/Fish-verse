"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Megaphone, Sparkles, Tag } from "lucide-react";
import type { ShopAdRow } from "@/lib/categories-db";
import { isApiMediaUrl } from "@/lib/marketplace-types";
import { buildAdDestinationUrl, isAdLive } from "@/lib/ads-templates";

function sendTrack(adId: string, metric: "impression" | "click") {
  fetch("/api/ads/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adId, metric }),
    keepalive: true,
  }).catch(() => {});
}

function AdCardItem({
  ad,
  variant,
}: {
  ad: ShopAdRow;
  variant: "category" | "shop" | "strip" | "featured";
}) {
  const ref = useRef<HTMLAnchorElement | null>(null);
  const trackedRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || trackedRef.current) return;
    if (typeof IntersectionObserver === "undefined") {
      trackedRef.current = true;
      sendTrack(ad.id, "impression");
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !trackedRef.current) {
          trackedRef.current = true;
          sendTrack(ad.id, "impression");
          obs.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [ad.id]);

  const isPlatform = ad.funding_source === "platform_funded";
  const href = buildAdDestinationUrl(ad);
  const fallbackImg =
    ad.target_category === "chicken"
      ? "/images/cat-chicken.webp"
      : ad.target_category === "mutton"
      ? "/images/cat-mutton.webp"
      : ad.target_category === "eggs"
      ? "/images/cat-eggs.webp"
      : "/images/hero-seer-editorial.webp";
  const imageSrc = ad.banner_image || fallbackImg;

  return (
    <Link
      ref={ref}
      href={href}
      onClick={() => sendTrack(ad.id, "click")}
      className={`group relative overflow-hidden rounded-3xl ring-1 transition hover:shadow-md flex flex-col justify-between ${
        isPlatform
          ? "bg-[#102B2E] text-white ring-[#205651]/40"
          : "bg-white text-[#102B2E] ring-amber-300/80"
      } ${variant === "strip" ? "min-h-[120px]" : "min-h-[175px]"}`}
    >
      {ad.banner_image && (variant === "category" || variant === "shop" || variant === "featured") && (
        <div className="relative h-32 sm:h-36 w-full overflow-hidden">
          <Image
            src={imageSrc}
            alt={ad.title}
            fill
            sizes="(max-width: 640px) 100vw, 480px"
            unoptimized={isApiMediaUrl(imageSrc)}
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                isPlatform
                  ? "bg-emerald-400 text-[#06201D]"
                  : "bg-amber-100 text-amber-950"
              }`}
            >
              {isPlatform ? <Sparkles className="h-3 w-3" /> : <Megaphone className="h-3 w-3" />}
              {isPlatform ? "Platform Offer" : `Sponsored • ${ad.shop_name}`}
            </span>
          </div>
          {ad.discount_text && (
            <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-[#102B2E]">
              <Tag className="h-3 w-3 text-[#205651]" /> {ad.discount_text}
            </span>
          )}
        </div>
      )}

      <div className="p-4 flex flex-1 flex-col justify-between gap-3">
        <div className="space-y-1">
          {(!ad.banner_image || variant === "strip") && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                isPlatform
                  ? "bg-emerald-500/20 text-emerald-200"
                  : "bg-amber-100 text-amber-950"
              }`}
            >
              {isPlatform ? <Sparkles className="h-3 w-3" /> : <Megaphone className="h-3 w-3" />}
              {isPlatform ? "Platform Offer" : `Sponsored • ${ad.shop_name}`}
            </span>
          )}
          <h3 className="font-display text-base sm:text-lg font-extrabold leading-snug line-clamp-2">
            {ad.title}
          </h3>
          {ad.subtitle && (
            <p className={`text-xs leading-relaxed line-clamp-2 ${isPlatform ? "text-[#E7EFE9]/85" : "text-[#475569]"}`}>
              {ad.subtitle}
            </p>
          )}
          {ad.coupon_code && (
            <p className="pt-0.5 text-[11px] font-mono font-bold opacity-90">
              Code: {ad.coupon_code}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-current/10">
          <span className="text-[11px] opacity-75">
            Valid till {new Date(ad.ends_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
              isPlatform
                ? "bg-[#F8F7F2] text-[#102B2E]"
                : "bg-[#205651] text-white"
            }`}
          >
            {ad.cta_label || "Shop Now"}
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function PromotionalBannerGrid({
  ads,
  title,
  subtitle,
  variant = "category",
  maxItems = 4,
}: {
  ads: ShopAdRow[];
  title?: string;
  subtitle?: string;
  variant?: "category" | "shop" | "strip" | "featured";
  maxItems?: number;
}) {
  const live = ads.filter((a) => isAdLive(a)).slice(0, maxItems);
  if (live.length === 0) return null;

  return (
    <section aria-label={title || "Promotional Campaigns"} className="space-y-3">
      {(title || subtitle) && (
        <div>
          {title && (
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#102B2E]">
              {title}
            </h2>
          )}
          {subtitle && <p className="text-xs sm:text-sm text-[#475569]">{subtitle}</p>}
        </div>
      )}
      <div
        className={`grid gap-4 ${
          live.length === 1
            ? "grid-cols-1"
            : variant === "featured"
            ? "sm:grid-cols-2 lg:grid-cols-3"
            : "sm:grid-cols-2"
        }`}
      >
        {live.map((ad) => (
          <AdCardItem key={ad.id} ad={ad} variant={variant} />
        ))}
      </div>
    </section>
  );
}
