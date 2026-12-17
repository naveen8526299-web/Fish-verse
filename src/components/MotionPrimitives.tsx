"use client";

import { motion, useInView, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ReactNode, useEffect, useRef, useState } from "react";

const OCEAN_EASE = [0.22, 1, 0.36, 1] as const;

function useSkipHeavyMotion() {
  const prefersReduced = useReducedMotion();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return Boolean(prefersReduced || isMobile);
}

export function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const skipMotion = useSkipHeavyMotion();

  if (skipMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.65, delay, ease: OCEAN_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Clean architectural card with subtle 1px hairline and soft depth.
 */
export function DoubleBezelCard({
  children,
  className = "",
  innerClassName = "",
  tone = "dark",
}: {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  tone?: "dark" | "light";
}) {
  const shell =
    tone === "dark"
      ? "rounded-3xl bg-[#0A2238]/80 ring-1 ring-white/10"
      : "rounded-3xl bg-white ring-1 ring-[#061526]/10 shadow-[0_12px_36px_-18px_rgba(6,21,38,0.14)]";

  return (
    <div className={`${shell} ${className}`}>
      <div className={`rounded-3xl ${innerClassName}`}>{children}</div>
    </div>
  );
}

export function IslandButton({
  href,
  onClick,
  children,
  variant = "primary",
  className = "",
}: {
  href?: string;
  onClick?: () => void;
  children: ReactNode;
  variant?: "primary" | "secondary" | "light";
  className?: string;
}) {
  const styles = {
    primary:
      "bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] text-[#061526] font-semibold shadow-[0_0_28px_rgba(41,217,242,0.35)]",
    secondary:
      "bg-white/8 text-white ring-1 ring-white/15 hover:bg-white/14 font-medium",
    light:
      "bg-[#061526] text-white hover:bg-[#0A2238] font-semibold",
  };

  const inner = (
    <span
      className={`inline-flex h-12 items-center gap-2 rounded-full px-6 text-sm transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] ${styles[variant]} ${className}`}
    >
      <span>{children}</span>
      <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
    </span>
  );

  if (href) {
    return (
      <Link href={href} className="inline-block">
        {inner}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className="inline-block cursor-pointer">
      {inner}
    </button>
  );
}

export function Eyebrow({
  children,
  tone = "dark",
}: {
  children: ReactNode;
  tone?: "dark" | "light";
}) {
  return (
    <p
      className={`text-xs font-semibold uppercase tracking-[0.2em] ${
        tone === "dark" ? "text-[#29D9F2]" : "text-[#008E82]"
      }`}
    >
      {children}
    </p>
  );
}

export function AnimatedCounter({
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: "some" });
  const skipMotion = useSkipHeavyMotion();
  const [display, setDisplay] = useState(value);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!inView || skipMotion || started) return;
    const duration = 650;
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setStarted(true);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, skipMotion, started, value]);

  const shown = skipMotion ? value : display;

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {shown.toLocaleString("en-IN", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
}

export function DemoBadge({ label = "Sample Data" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-300 ring-1 ring-amber-400/25">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
      {label}
    </span>
  );
}
