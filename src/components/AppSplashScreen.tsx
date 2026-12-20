"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";

export function AppSplashScreen({
  variant = "customer",
  ready = true,
}: {
  variant?: "customer" | "partner" | "admin";
  ready?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    // Hide any static first-paint boot splash once hydrated
    const boot = document.getElementById("boot-splash");
    if (boot) boot.remove();

    // Show full-screen splash ONLY when launched as an installed standalone PWA
    // so regular web & Google/Lighthouse visitors paint the real storefront immediately!
    const isStandalone =
      typeof window !== "undefined" &&
      (window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true);
    if (!isStandalone) return;

    setVisible(true);
    if (!ready) return;
    const minTimer = setTimeout(() => {
      setFading(true);
      const hideTimer = setTimeout(() => setVisible(false), 260);
      return () => clearTimeout(hideTimer);
    }, 550);

    // Hard cap so splash never hangs longer than ~1.1s
    const capTimer = setTimeout(() => {
      setFading(true);
      setTimeout(() => setVisible(false), 260);
    }, 1100);

    return () => {
      clearTimeout(minTimer);
      clearTimeout(capTimer);
    };
  }, [ready]);

  if (!visible) return null;

  const isPartner = variant === "partner";
  const isAdmin = variant === "admin";
  const accentColor = isPartner ? "#10B981" : isAdmin ? "#38BDF8" : "#0EA5E9";
  const title = isPartner ? "Fisso Partner" : isAdmin ? "Fisso Ops" : "Fisso";
  const tagline = isPartner
    ? "Shop Manager & Orders"
    : isAdmin
    ? "Operations & Governance"
    : "Fresh Dam & Sea Fish";
  const iconSrc = isPartner ? "/icons/partner-logo.webp" : "/icons/customer-logo.webp";

  return (
    <div
      aria-hidden={fading}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#031628] text-white transition-opacity duration-300 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center gap-5 px-6 text-center">
        {isAdmin ? (
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-800/80 ring-2 ring-sky-400/50 shadow-2xl animate-pulse">
            <ShieldCheck className="h-10 w-10 text-sky-400" />
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={iconSrc}
            alt={title}
            width={112}
            height={112}
            className="h-28 w-28 rounded-3xl object-cover shadow-2xl ring-2 ring-white/15 animate-pulse"
          />
        )}

        <div className="space-y-1">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-white">
            {title}
          </h1>
          <p className="text-sm font-medium text-slate-300">{tagline}</p>
        </div>

        <div className="mt-2 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              backgroundColor: accentColor,
              width: fading ? "100%" : "72%",
            }}
          />
        </div>
      </div>
    </div>
  );
}
