import { cn } from "@/lib/utils";

const VARIANTS = {
  default: "bg-[#0F2942] text-white hover:bg-[#1a3b5c]",
  secondary: "bg-slate-100 text-slate-900 hover:bg-slate-200",
  outline: "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50",
  destructive: "bg-rose-600 text-white hover:bg-rose-500",
  success: "bg-emerald-600 text-white hover:bg-emerald-500",
  ghost: "bg-transparent text-slate-700 hover:bg-slate-100",
} as const;

const SIZES = {
  sm: "min-h-[38px] px-3 text-xs",
  default: "min-h-[42px] px-4 text-sm",
  lg: "min-h-[48px] px-5 text-base",
  icon: "min-h-[40px] min-w-[40px] p-0",
} as const;

export function Button({
  className,
  variant = "default",
  size = "default",
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-colors disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    />
  );
}
