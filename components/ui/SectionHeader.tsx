import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  titleId?: string;
  subtitle?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
  rightSlot?: React.ReactNode;
  headingAs?: "h1" | "h2" | "h3";
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  titleId,
  subtitle,
  viewAllHref,
  viewAllLabel = "View all",
  rightSlot,
  headingAs = "h2",
  className,
}: SectionHeaderProps) {
  const Heading = headingAs;

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 border-b border-white/10 pb-5",
        className
      )}
    >
      <div className="space-y-2 min-w-0">
        {eyebrow && (
          <p className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.08em] text-amber-400">
            {eyebrow}
          </p>
        )}
        <Heading
          id={titleId}
          className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-[#F5F5F5] leading-[1.05]"
        >
          {title}
        </Heading>
        {subtitle && (
          <p className="text-base font-sans text-[#A3A3A3] max-w-[60ch] leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>

      {rightSlot ? (
        <div className="shrink-0">{rightSlot}</div>
      ) : viewAllHref ? (
        <Link
          href={viewAllHref}
          className="self-start sm:self-baseline shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px]"
        >
          <Button variant="link" className="text-[13px] tracking-[0.06em]">
            <span>{viewAllLabel}</span>
            <ArrowRight className="w-4 h-4 btn-arrow" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </Link>
      ) : null}
    </div>
  );
}
