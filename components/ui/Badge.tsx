import React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | "default"
    | "outline"
    | "discount"
    | "soldout"
    | "new"
    | "limited"
    | "bestseller"
    | "low-stock"
    | "sale"
    | "success"
    | "warning";
}

export function Badge({ className, variant = "default", children, ...props }: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps["variant"]>, string> = {
    discount: "bg-amber-400 text-[#0A0A0A] border-amber-400 font-semibold",
    sale: "bg-amber-400 text-[#0A0A0A] border-amber-400 font-semibold",
    soldout: "bg-neutral-800/95 text-[#D4D4D4] border-white/15 font-medium",
    outline: "bg-[#0A0A0A]/80 backdrop-blur-sm text-[#F5F5F5] border-white/40 font-medium",
    new: "bg-[#0A0A0A]/80 backdrop-blur-sm text-[#F5F5F5] border-white/40 font-medium",
    limited: "bg-[#0A0A0A]/80 backdrop-blur-sm text-[#F5F5F5] border-white/40 font-medium",
    bestseller: "bg-[#0A0A0A]/80 backdrop-blur-sm text-[#F5F5F5] border-white/40 font-medium",
    "low-stock": "bg-[#0A0A0A]/80 backdrop-blur-sm text-[#F5F5F5] border-white/40 font-medium",
    default: "bg-[#161616] text-[#F5F5F5] border-white/15 font-medium",
    success: "bg-[#161616] text-[#F5F5F5] border-white/25 font-medium",
    warning: "bg-[#161616] text-amber-400 border-amber-400/50 font-medium",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-mono uppercase tracking-[0.06em] border leading-none",
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
