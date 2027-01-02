"use client";

import { ArrowLeft } from "lucide-react";
import { useSmartBack } from "@/components/navigation/NavigationHistoryProvider";

export function BackButton({
  fallbackHref = "/",
  label = "Back",
  theme = "light",
  compact = false,
  className = "",
}: {
  fallbackHref?: string;
  label?: string;
  theme?: "light" | "dark";
  compact?: boolean;
  className?: string;
}) {
  const handleBack = useSmartBack(fallbackHref);

  const styles =
    theme === "dark"
      ? "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20"
      : "bg-white text-[#102B2E] ring-1 ring-[#DCE3DD] hover:bg-[#E7EFE9] shadow-xs";

  const sizing = compact
    ? "min-h-[40px] min-w-[40px] rounded-full px-2.5 sm:px-3 text-xs"
    : "min-h-[44px] min-w-[44px] rounded-2xl px-4 text-sm";

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label={label}
      className={`inline-flex items-center justify-center gap-1.5 font-extrabold leading-tight transition-colors cursor-pointer shrink-0 ${sizing} ${styles} ${className}`}
    >
      <ArrowLeft className="h-4 w-4 shrink-0" />
      <span className={compact ? "hidden sm:inline" : undefined}>{label}</span>
    </button>
  );
}
