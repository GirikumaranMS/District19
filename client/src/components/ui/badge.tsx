import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-widest border",
  {
    variants: {
      variant: {
        amber: "bg-amber-400/15 border-amber-400/40 text-amber-400",
        neutral: "bg-[#1A1A1A] border-white/15 text-[#A3A3A3]",
        success: "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
      },
    },
    defaultVariants: {
      variant: "amber",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
