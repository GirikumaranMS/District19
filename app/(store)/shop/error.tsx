"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function ShopError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[shop/error]", error);
  }, [error]);

  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <div className="bg-[#111111] border border-red-900/50 rounded-[8px] p-8 space-y-5">
        <div className="w-14 h-14 rounded-full bg-red-950/60 border border-red-800/60 flex items-center justify-center mx-auto text-red-400">
          <AlertTriangle className="w-6 h-6" strokeWidth={1.75} />
        </div>
        <div className="space-y-2">
          <h1 className="text-lg font-bold uppercase text-white">
            Could not load catalog
          </h1>
          <p className="text-sm text-[#A3A3A3]">
            Something went wrong while loading products. Please try again.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button type="button" variant="primary" size="md" onClick={() => reset()}>
            <RotateCcw className="w-4 h-4 mr-2" aria-hidden="true" />
            <span>Try Again</span>
          </Button>
          <Link href="/" className="inline-block">
            <Button variant="secondary" size="md">
              Back to Home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
