import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { getCustomerAccessPolicy } from "@/lib/db/policy-service";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { verifyAndFinalizeCashfreeOrder } from "@/lib/cashfree/verify-order";
import { recordCashfreePaymentAttemptFailure } from "@/lib/orders/fulfill-online-order";

export const dynamic = "force-dynamic";

const verifySchema = z.object({
  orderNumber: z.string().trim().min(1),
  outcome: z.enum(["verify", "failed", "cancelled"]).default("verify"),
  reason: z.string().trim().max(300).optional(),
});

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const ip = getClientIp(req);
    const rate = await checkEndpointRateLimit(`cf_verify:${ip}`, 25, 15);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, message: "Too many verification requests. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
    const legacyUser = supabaseUser ? null : await getActiveSessionUser(req);
    const authUser = supabaseUser ?? legacyUser;
    const policy = await getCustomerAccessPolicy();

    if (!authUser && !policy.GUEST_CHECKOUT) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid payment verification payload." },
        { status: 400 }
      );
    }

    const { orderNumber, outcome, reason } = parsed.data;
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      select: { id: true, userId: true },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, message: "Order not found." },
        { status: 404 }
      );
    }

    const { getActiveAdminSession, hasAdminRole } = await import("@/lib/auth/admin-auth");
    const activeAdmin = await getActiveAdminSession(req);
    const isAuthorizedAdmin = Boolean(activeAdmin.user && hasAdminRole(activeAdmin.user.role, "ADMIN"));

    if (
      order.userId &&
      authUser?.id !== order.userId &&
      !isAuthorizedAdmin
    ) {
      return NextResponse.json(
        { success: false, message: "Forbidden." },
        { status: 403 }
      );
    }

    if (outcome !== "verify") {
      await recordCashfreePaymentAttemptFailure({
        orderNumber,
        reason: reason || (outcome === "cancelled" ? "Checkout cancelled by user" : "Payment failed"),
        status: outcome === "cancelled" ? "CANCELLED" : "FAILED",
      }).catch(() => {});

      return NextResponse.json({
        success: false,
        status: outcome,
        message:
          outcome === "cancelled"
            ? "Payment was cancelled. Your bag is saved — retry whenever ready."
            : reason || "Payment could not be completed. Your bag is saved — please retry.",
      });
    }

    const result = await verifyAndFinalizeCashfreeOrder(orderNumber, "verify");
    return NextResponse.json(
      {
        success: result.paid,
        orderNumber: result.orderNumber,
        message: result.message,
      },
      { status: result.statusCode }
    );
  } catch (error) {
    console.error("[payments/cashfree/verify] Unexpected error:", error);
    return NextResponse.json(
      { success: false, message: "Could not verify payment right now." },
      { status: 500 }
    );
  }
}
