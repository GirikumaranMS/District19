"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackStoreEvent } from "@/lib/analytics/client";

export function StorefrontAnalyticsTracker() {
  const pathname = usePathname();
  const lastTrackedPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    if (lastTrackedPathRef.current === pathname) return;
    lastTrackedPathRef.current = pathname;

    trackStoreEvent({
      eventType: "PAGE_VIEW",
      path: pathname,
    });

    if (pathname.startsWith("/customize")) {
      trackStoreEvent({
        eventType: "STUDIO_ENGAGE",
        path: pathname,
      });
    }
  }, [pathname]);

  return null;
}
