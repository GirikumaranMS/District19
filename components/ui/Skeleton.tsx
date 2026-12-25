import React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("d19-shimmer rounded-[4px] border border-white/5", className)}
      aria-hidden="true"
      {...props}
    />
  );
}

export function ProductCardSkeleton({ variant = "default" }: { variant?: "default" | "compact" }) {
  if (variant === "compact") {
    return (
      <div className="flex items-center gap-3 p-2.5 rounded-[8px] bg-[#111111] border border-white/10">
        <Skeleton className="w-16 h-20 rounded-[4px] shrink-0" />
        <div className="flex-1 space-y-2 min-w-0">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-20" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full rounded-[8px] bg-[#111111] border border-white/10 overflow-hidden">
      <Skeleton className="w-full aspect-[4/5] rounded-none border-0 border-b border-white/5" />
      <div className="flex flex-col flex-1 p-3.5 sm:p-4 space-y-2.5">
        <Skeleton className="h-3 w-20" />
        <div className="space-y-1.5 min-h-[2.75rem]">
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="flex items-center gap-1.5 pt-1">
          <Skeleton className="w-3.5 h-3.5 rounded-full" />
          <Skeleton className="w-3.5 h-3.5 rounded-full" />
          <Skeleton className="w-3.5 h-3.5 rounded-full" />
          <Skeleton className="h-3 w-24 ml-1" />
        </div>
        <div className="pt-2 mt-auto border-t border-white/10 flex items-center justify-between">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-3 w-10" />
        </div>
      </div>
    </div>
  );
}
