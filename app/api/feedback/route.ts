import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit, getClientIp, getClientSessionId } from "@/lib/auth/rate-limiter";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import {
  escapeFeedbackHtml,
  feedbackSubmitSchema,
  getApprovedFeedbackSummary,
} from "@/lib/feedback/validation";
import { CACHE_KEYS, CACHE_TTLS, cacheGetOrSet } from "@/lib/cache/redis";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { value: summary, source } = await cacheGetOrSet(
      CACHE_KEYS.feedbackApproved(),
      CACHE_TTLS.FEEDBACK,
      () => getApprovedFeedbackSummary()
    );
    return NextResponse.json(
      {
        success: true,
        ...summary,
      },
      {
        headers: {
          "X-Cache": source === "redis" ? "HIT" : "MISS",
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    console.error("[api/feedback] Failed fetching feedback:", error);
    return NextResponse.json(
      { success: false, message: "Could not load feedback right now." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const ip = getClientIp(req);
    const sessionId = getClientSessionId(req);

    const [ipRate, sessRate] = await Promise.all([
      checkEndpointRateLimit(`feedback:ip:${ip}`, 5, 15),
      checkEndpointRateLimit(`feedback:sess:${sessionId}`, 3, 15),
    ]);

    if (!sessRate.allowed || !ipRate.allowed) {
      const retryAfter = Math.max(sessRate.retryAfterSeconds, ipRate.retryAfterSeconds, 60);
      return NextResponse.json(
        {
          success: false,
          code: "RATE_LIMITED",
          message: `You've submitted feedback recently. Please wait ${Math.ceil(
            retryAfter / 60
          )} minute(s) before submitting again.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfter) },
        }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = feedbackSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Please check your feedback input.",
        },
        { status: 400 }
      );
    }

    const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
    const legacyUser = supabaseUser ? null : await getActiveSessionUser(req).catch(() => null);
    const authUser = supabaseUser ?? legacyUser;

    const safeName = escapeFeedbackHtml(parsed.data.name);
    const rawComment = parsed.data.comment?.trim();
    const safeComment = rawComment ? escapeFeedbackHtml(rawComment) : null;

    const created = await prisma.customerFeedback.create({
      data: {
        userId: authUser?.id || null,
        name: safeName,
        rating: parsed.data.rating,
        comment: safeComment,
        status: "PENDING",
      },
      select: {
        id: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Thank you for your feedback! Your rating has been submitted and is pending review.",
        feedback: created,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[api/feedback] Failed creating feedback:", error);
    return NextResponse.json(
      { success: false, message: "Could not save your feedback right now. Please try again." },
      { status: 500 }
    );
  }
}
