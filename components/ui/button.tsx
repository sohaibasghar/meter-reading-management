import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "destructive";

const variants: Record<Variant, string> = {
  primary:
    "bg-emerald-400 text-emerald-950 font-semibold hover:bg-emerald-300 shadow-[0_8px_30px_-8px_rgba(52,211,153,0.6)]",
  secondary:
    "border border-white/12 bg-white/[0.03] text-neutral-200 hover:bg-white/[0.07] hover:border-white/20",
  ghost: "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.05]",
  destructive:
    "border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20",
};

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
};

export function Button({ className, variant = "primary", ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
