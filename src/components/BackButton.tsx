"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export function BackButton({
  fallbackHref = "/",
  label = "Back",
  theme = "light",
  className = "",
}: {
  fallbackHref?: string;
  label?: string;
  theme?: "light" | "dark";
  className?: string;
}) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  const styles =
    theme === "dark"
      ? "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20"
      : "bg-white text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-50 shadow-xs";

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label={label}
      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold transition-colors cursor-pointer ${styles} ${className}`}
    >
      <ArrowLeft className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </button>
  );
}
