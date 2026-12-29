"use client";

import Link from "next/link";
import { ArrowLeft, Home } from "lucide-react";
import type { AppLang } from "@/lib/i18n";

export function AppBackBar({
  title,
  subtitle,
  onBack,
  backLabel,
  showHome = false,
  homeHref = "/",
  rightSlot,
  lang = "en",
  theme = "light",
  className = "",
}: {
  title?: string;
  subtitle?: string;
  onBack: () => void;
  backLabel?: string;
  showHome?: boolean;
  homeHref?: string;
  rightSlot?: React.ReactNode;
  lang?: AppLang;
  theme?: "light" | "dark";
  className?: string;
}) {
  const isDark = theme === "dark";
  const resolvedBackLabel =
    backLabel || (lang === "ta" ? "பின்செல்" : "Back");
  const resolvedHomeLabel = lang === "ta" ? "முகப்பு" : "Home";

  return (
    <div
      className={`sticky top-0 z-40 border-b px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 ${
        isDark
          ? "bg-[#061526] border-white/10 text-white"
          : "bg-white border-slate-200 text-[#0F2942]"
      } ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={onBack}
          aria-label={resolvedBackLabel}
          className={`shrink-0 inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-2xl px-3.5 text-sm font-extrabold transition cursor-pointer leading-[1.55] ${
            isDark
              ? "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20"
              : "bg-slate-100 text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-200"
          }`}
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">{resolvedBackLabel}</span>
        </button>

        {(title || subtitle) && (
          <div className="hidden sm:block min-w-0 flex-1">
            {title && (
              <p
                className={`truncate font-display text-sm sm:text-base font-extrabold leading-[1.45] ${
                  isDark ? "text-white" : "text-[#0F2942]"
                }`}
              >
                {title}
              </p>
            )}
            {subtitle && (
              <p
                className={`truncate text-xs font-semibold leading-[1.4] ${
                  isDark ? "text-slate-300" : "text-slate-600"
                }`}
              >
                {subtitle}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        {showHome && (
          <Link
            href={homeHref}
            aria-label={resolvedHomeLabel}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs sm:text-sm font-extrabold leading-[1.5] ${
              isDark
                ? "bg-white/10 text-cyan-200 ring-1 ring-white/15 hover:bg-white/15"
                : "bg-orange-50 text-[#C2410C] ring-1 ring-orange-200 hover:bg-orange-100"
            }`}
          >
            <Home className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{resolvedHomeLabel}</span>
          </Link>
        )}
      </div>
    </div>
  );
}
