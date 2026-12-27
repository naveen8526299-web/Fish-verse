import { cn } from "@/lib/utils";

const BADGE_VARIANTS = {
  default: "bg-slate-100 text-slate-800 ring-slate-200",
  success: "bg-emerald-100 text-emerald-900 ring-emerald-200",
  warning: "bg-amber-100 text-amber-900 ring-amber-200",
  danger: "bg-rose-100 text-rose-900 ring-rose-200",
  info: "bg-sky-100 text-sky-900 ring-sky-200",
} as const;

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: keyof typeof BADGE_VARIANTS;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1",
        BADGE_VARIANTS[variant],
        className
      )}
      {...props}
    />
  );
}
