"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

export function OceanVideoBackdrop({
  opacityClass = "opacity-75",
}: {
  opacityClass?: string;
}) {
  const [disableHeavyMotion, setDisableHeavyMotion] = useState(true);

  useEffect(() => {
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const phoneMq = window.matchMedia("(max-width: 767px)");
    const saveData = Boolean(
      (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData
    );
    const sync = () => setDisableHeavyMotion(motionMq.matches || phoneMq.matches || saveData);
    sync();
    motionMq.addEventListener("change", sync);
    phoneMq.addEventListener("change", sync);
    return () => {
      motionMq.removeEventListener("change", sync);
      phoneMq.removeEventListener("change", sync);
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {disableHeavyMotion ? (
        <Image
          src="/images/ocean-hero.webp"
          alt="Deep ocean underwater light rays"
          fill
          priority
          sizes="100vw"
          className={`object-cover ${opacityClass}`}
        />
      ) : (
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/images/ocean-hero.webp"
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
