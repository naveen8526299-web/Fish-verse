"use client";

import { Moon, Sun } from "lucide-react";
import { useDashboardTheme } from "./dashboard-theme";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useDashboardTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className={cn(
        "inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors cursor-pointer ring-1",
        isDark
          ? "bg-white/5 text-amber-200 ring-white/15 hover:bg-white/10"
          : "bg-slate-100 text-slate-800 ring-slate-200 hover:bg-slate-200",
        className
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 shrink-0 text-amber-300" />
      ) : (
        <Moon className="h-4 w-4 shrink-0 text-slate-700" />
      )}
      <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
    </button>
  );
}
