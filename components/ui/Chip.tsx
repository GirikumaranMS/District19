import React from "react";
import { cn } from "@/lib/utils";

export interface InfoChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  icon?: React.ReactNode;
}

/**
 * Non-interactive metadata pill (no border, subtle elevated surface fill, 12px sentence-case).
 */
export function InfoChip({ icon, children, className, ...props }: InfoChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[4px] bg-[#161616] px-2.5 py-1.5 text-xs font-sans font-normal text-[#F5F5F5] leading-none",
        className
      )}
      {...props}
    >
      {icon && <span className="inline-flex items-center justify-center text-amber-400 shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}

export interface FilterChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
}

/**
 * Interactive filter selection chip with hover, selected, active, and focus-visible states.
 */
export function FilterChip({
  selected = false,
  className,
  children,
  type = "button",
  ...props
}: FilterChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-[4px] border text-xs font-sans font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0A] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:opacity-40 disabled:pointer-events-none",
        selected
          ? "bg-amber-400 text-[#0A0A0A] border-amber-400"
          : "bg-[#161616] text-[#A3A3A3] border-white/10 hover:text-[#F5F5F5] hover:border-white/25 hover:bg-white/5",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
