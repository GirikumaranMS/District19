import React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("d19-shimmer rounded-xl border border-white/5", className)}
      aria-hidden="true"
      {...props}
    />
  );
}

export function ProductCardSkeleton({ variant = "default" }: { variant?: "default" | "compact" }) {
  if (variant === "compact") {
    return (
      <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#111111] border border-white/10">
        <Skeleton className="w-16 h-20 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2 min-w-0">
          <Skeleton className="h-3 w-16 rounded-full" />
          <Skeleton className="h-4 w-3/4 rounded-full" />
          <Skeleton className="h-4 w-20 rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full rounded-2xl bg-[#111111] border border-white/10 overflow-hidden">
      <div className="p-2 pb-0">
        <Skeleton className="w-full aspect-[3/4] rounded-xl border-0" />
      </div>
      <div className="flex flex-col flex-1 p-3 pt-2.5 space-y-2">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="h-5 w-32 rounded-full" />
        <Skeleton className="h-4 w-4/5 rounded-full" />
        <div className="pt-2 mt-auto">
          <Skeleton className="h-10 w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}
