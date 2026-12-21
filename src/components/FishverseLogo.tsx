"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";

interface FishverseLogoProps {
  animated?: boolean;
  size?: "sm" | "md" | "lg";
  href?: string;
  showByline?: boolean;
}

export function FishverseLogo({
  animated = false,
  size = "md",
  href = "/",
  showByline = false,
}: FishverseLogoProps) {
  const prefersReduced = useReducedMotion();
  const shouldAnimate = animated && !prefersReduced;

  const iconSizes = {
    sm: "h-9 w-9",
    md: "h-10 w-10",
    lg: "h-14 w-14",
  };

  const textSizes = {
    sm: "text-base tracking-[0.22em]",
    md: "text-lg tracking-[0.24em]",
    lg: "text-2xl tracking-[0.26em]",
  };

  const content = (
    <span className="inline-flex items-center gap-3 select-none group">
      <motion.span
        initial={shouldAnimate ? { opacity: 0, scale: 0.88 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.75, ease: [0.32, 0.72, 0, 1] }}
        className={`relative overflow-hidden rounded-2xl bg-[#041222] ring-1 ring-amber-400/50 shadow-[0_0_24px_rgba(251,191,36,0.22)] shrink-0 ${iconSizes[size]}`}
      >
        <Image
          src="/icons/customer-logo.webp"
          alt="Fisso logo"
          fill
          priority
          sizes="56px"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </motion.span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-display font-bold text-white transition-colors duration-300 group-hover:text-[#22E4F5] ${textSizes[size]}`}
        >
          Fisso
        </span>
        {showByline && (
          <span className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#AAB8C5]">
            Fresh Dam &amp; Sea Fish
          </span>
        )}
        {size === "lg" && !showByline && (
          <span className="mt-1 text-[11px] font-medium uppercase tracking-[0.22em] text-[#AAB8C5]">
            Fresh Dam &amp; Sea Fish
          </span>
        )}
      </span>
    </span>
  );

  if (!href) return content;
  return (
    <Link
      href={href}
      aria-label="Fisso Home"
      className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22E4F5] rounded-xl"
    >
      {content}
    </Link>
  );
}
