"use client";

export type StoreAnalyticsEventType =
  | "PAGE_VIEW"
  | "PRODUCT_VIEW"
  | "SEARCH"
  | "ADD_TO_CART"
  | "WISHLIST_ADD"
  | "BEGIN_CHECKOUT"
  | "STUDIO_ENGAGE"
  | "ORDER_COMPLETED";

export interface TrackStoreEventInput {
  eventType: StoreAnalyticsEventType;
  path?: string;
  productId?: string;
  productSlug?: string;
  productName?: string;
  searchQuery?: string;
  resultCount?: number;
  metadata?: Record<string, unknown>;
}

const VISITOR_STORAGE_KEY = "d19_vid";
const recentEventCache = new Map<string, number>();

function getVisitorSessionId(): string {
  if (typeof window === "undefined") return "server";
  try {
    let existing = window.sessionStorage.getItem(VISITOR_STORAGE_KEY);
    if (!existing) {
      existing =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(VISITOR_STORAGE_KEY, existing);
    }
    return existing;
  } catch {
    return "anon-session";
  }
}

function getDeviceType(): "mobile" | "tablet" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  if (w < 768) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

function getReferrerHost(): string | undefined {
  if (typeof document === "undefined" || !document.referrer) return undefined;
  try {
    const parsed = new URL(document.referrer);
    if (typeof window !== "undefined" && parsed.host === window.location.host) {
      return undefined;
    }
    return parsed.hostname || undefined;
  } catch {
    return undefined;
  }
}

export function trackStoreEvent(input: TrackStoreEventInput): void {
  if (typeof window === "undefined") return;

  const path = input.path ?? window.location.pathname;
  if (path.startsWith("/admin")) return;

  const dedupeKey = `${input.eventType}:${path}:${input.productId || ""}:${input.searchQuery || ""}`;
  const now = Date.now();
  const prev = recentEventCache.get(dedupeKey);
  if (
    prev &&
    (input.eventType === "PAGE_VIEW" ||
      input.eventType === "PRODUCT_VIEW" ||
      input.eventType === "BEGIN_CHECKOUT" ||
      input.eventType === "STUDIO_ENGAGE") &&
    now - prev < 5000
  ) {
    return;
  }
  recentEventCache.set(dedupeKey, now);
  if (recentEventCache.size > 100) {
    const oldestKey = recentEventCache.keys().next().value;
    if (oldestKey) recentEventCache.delete(oldestKey);
  }

  try {
    const payload = {
      sessionId: getVisitorSessionId(),
      eventType: input.eventType,
      path: path.slice(0, 240),
      productId: input.productId?.slice(0, 80),
      productSlug: input.productSlug?.slice(0, 140),
      productName: input.productName?.slice(0, 160),
      searchQuery: input.searchQuery?.trim().slice(0, 120),
      resultCount: typeof input.resultCount === "number" ? input.resultCount : undefined,
      deviceType: getDeviceType(),
      referrerHost: getReferrerHost(),
      metadata: input.metadata,
    };

    void fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Non-blocking telemetry
  }
}
