import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { checkEndpointRateLimit, getClientIp, getClientSessionId } from "@/lib/auth/rate-limiter";

const eventSchema = z.object({
  sessionId: z.string().trim().min(2).max(120).optional(),
  eventType: z.enum([
    "PAGE_VIEW",
    "PRODUCT_VIEW",
    "SEARCH",
    "ADD_TO_CART",
    "WISHLIST_ADD",
    "BEGIN_CHECKOUT",
    "STUDIO_ENGAGE",
    "ORDER_COMPLETED",
  ]),
  path: z.string().trim().max(240).optional(),
  productId: z.string().trim().max(80).optional(),
  productSlug: z.string().trim().max(140).optional(),
  productName: z.string().trim().max(160).optional(),
  searchQuery: z.string().trim().max(120).optional(),
  resultCount: z.number().int().min(0).max(100000).optional(),
  deviceType: z.enum(["desktop", "mobile", "tablet"]).optional(),
  referrerHost: z.string().trim().max(120).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const ip = getClientIp(req);
    const limit = await checkEndpointRateLimit(`store-analytics:ip:${ip}`, 180, 5);
    if (!limit.allowed) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, message: "Invalid analytics event" }, { status: 400 });
    }

    const data = parsed.data;
    if (data.path?.startsWith("/admin")) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const activeUser = await getActiveSessionUser(req).catch(() => null);
    const resolvedSessionId = data.sessionId || getClientSessionId(req);

    await prisma.storeAnalyticsEvent.create({
      data: {
        sessionId: resolvedSessionId,
        userId: activeUser?.id || null,
        eventType: data.eventType,
        path: data.path || null,
        productId: data.productId || null,
        productSlug: data.productSlug || null,
        productName: data.productName || null,
        searchQuery: data.searchQuery ? data.searchQuery.toLowerCase() : null,
        resultCount: typeof data.resultCount === "number" ? data.resultCount : null,
        deviceType: data.deviceType || null,
        referrerHost: data.referrerHost || null,
        metadataJson: data.metadata ? JSON.stringify(data.metadata).slice(0, 1500) : null,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
