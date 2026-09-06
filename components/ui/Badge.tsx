import React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "outline" | "new" | "limited" | "bestseller" | "sale" | "success" | "warning";
}

export function Badge({ className, variant = "default", children, ...props }: BadgeProps) {
  const variants = {
    default: "bg-neutral-800 text-white border-neutral-700",
    outline: "bg-transparent text-neutral-300 border-neutral-700",
    new: "bg-white text-black font-extrabold border-white",
    limited: "bg-red-600 text-white font-extrabold border-red-500",
    bestseller: "bg-amber-400 text-black font-extrabold border-amber-300",
    sale: "bg-red-950 text-red-400 border-red-800",
    success: "bg-emerald-950 text-emerald-400 border-emerald-800",
    warning: "bg-amber-950 text-amber-400 border-amber-800",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider border",
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
