"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

export function OceanVideoBackdrop({
  opacityClass = "opacity-75",
}: {
  opacityClass?: string;
}) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {reducedMotion ? (
        <Image
          src="/images/ocean-hero.jpg"
          alt="Deep ocean underwater light rays"
          fill
          priority
          className={`object-cover ${opacityClass}`}
        />
      ) : (
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/images/ocean-hero.jpg"
          className={`h-full w-full object-cover scale-[1.03] brightness-[0.95] contrast-[1.06] saturate-[1.08] ${opacityClass}`}
        >
          <source src="/videos/ocean-bg.mp4" type="video/mp4" />
        </video>
      )}
      {/* Realistic natural sunlight surface bloom & soft volumetric ocean haze */}
      <div className="absolute inset-0 bg-[radial-gradient(55%_45%_at_64%_6%,rgba(135,244,255,0.22),transparent_68%),radial-gradient(48%_52%_at_22%_82%,rgba(0,210,190,0.12),transparent_68%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#030E1C]/62 via-[#04182C]/22 to-[#030E1C]" />
    </div>
  );
}
