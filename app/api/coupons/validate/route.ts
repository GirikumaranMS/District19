import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { getClientIp, getClientSessionId, checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { createAuditLog } from "@/lib/audit/logger";

export const dynamic = "force-dynamic";

async function handleValidateCoupon(req: Request, codeParam?: string | null, subtotalParam?: number) {
  try {
    const ip = getClientIp(req);
    const sessionId = getClientSessionId(req);

    // 1. Session-level rate limiting: max 5 coupon validation attempts per 10 minutes per session
    const sessionRateLimit = await checkEndpointRateLimit(`coupon-val:session:${sessionId}`, 5, 10);
    if (!sessionRateLimit.allowed) {
      return NextResponse.json(
        {
          valid: false,
          message: `Too many coupon validation attempts from this session. Please wait ${Math.ceil(
            sessionRateLimit.retryAfterSeconds / 60
          )} minute(s) before trying again.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(sessionRateLimit.retryAfterSeconds) },
        }
      );
    }

    // 2. Relaxed Network/IP rate limit for Indian mobile CGNAT carriers (Jio, Airtel): max 60 per 10 min
    const ipRateLimit = await checkEndpointRateLimit(`coupon-val:ip:${ip}`, 60, 10);
    if (!ipRateLimit.allowed) {
      return NextResponse.json(
        {
          valid: false,
          message: `Too many coupon validation attempts from this network. Please wait ${Math.ceil(
            ipRateLimit.retryAfterSeconds / 60
          )} minute(s).`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipRateLimit.retryAfterSeconds) },
        }
      );
    }

    const code = codeParam?.trim().toUpperCase();
    const subtotal = subtotalParam && !isNaN(subtotalParam) ? subtotalParam : 0;

    if (!code) {
      return NextResponse.json({ valid: false, message: "Coupon code is required" }, { status: 400 });
    }

    // 3. Per-code anti-brute-force rate limit: max 15 attempts per 10 min on any single invalid code
    const codeGuessLimit = await checkEndpointRateLimit(`coupon-val:code:${code.slice(0, 30)}`, 15, 10);
    if (!codeGuessLimit.allowed) {
      return NextResponse.json(
        {
          valid: false,
          message: `Too many failed attempts guessing code '${code}'. Please wait ${Math.ceil(
            codeGuessLimit.retryAfterSeconds / 60
          )} minute(s).`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(codeGuessLimit.retryAfterSeconds) },
        }
      );
    }

    const coupon = await prisma.coupon.findUnique({
      where: { code },
    });

    if (!coupon || !coupon.isActive) {
      // Record failed coupon guess in audit trail for abuse monitoring
      await createAuditLog({
        action: "UPDATE",
        entity: "Coupon",
        entityId: code.slice(0, 20),
        ipAddress: ip,
        afterState: { outcome: "INVALID_CODE_ATTEMPT", sessionId },
      });

      return NextResponse.json({ valid: false, message: "Invalid or inactive promo code" }, { status: 400 });
    }

    if (coupon.expiresAt && new Date() > coupon.expiresAt) {
      return NextResponse.json({ valid: false, message: "This coupon code has expired" }, { status: 400 });
    }

    if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
      return NextResponse.json({ valid: false, message: "Coupon usage limit reached" }, { status: 400 });
    }

    if (coupon.minOrderAmount && subtotal < coupon.minOrderAmount) {
      return NextResponse.json(
        {
          valid: false,
          message: `Minimum order amount of ₹${coupon.minOrderAmount} required for this coupon`,
        },
        { status: 400 }
      );
    }

    if (coupon.perCustomerLimit) {
      const activeUser = await getActiveSessionUser(req);
      if (activeUser) {
        const usedCount = await prisma.couponUsage.count({
          where: { couponId: coupon.id, userId: activeUser.id },
        });
        if (usedCount >= coupon.perCustomerLimit) {
          return NextResponse.json(
            { valid: false, message: "You have already reached the usage limit for this coupon" },
            { status: 400 }
          );
        }
      }
    }

    let discountAmount = 0;
    let freeShipping = false;
    if (coupon.discountType === "FREE_SHIPPING") {
      freeShipping = true;
      discountAmount = 0;
    } else if (coupon.discountType === "PERCENTAGE") {
      discountAmount = Math.round((subtotal * coupon.discountValue) / 100);
      if (coupon.maxDiscountAmount) {
        discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
      }
    } else {
      discountAmount = coupon.discountValue;
    }
    discountAmount = Math.min(discountAmount, subtotal);

    return NextResponse.json({
      valid: true,
      freeShipping,
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        maxDiscountAmount: coupon.maxDiscountAmount,
        minOrderAmount: coupon.minOrderAmount,
        description: coupon.description,
      },
      discountAmount,
    });
  } catch (error) {
    console.error("Coupon validation error:", error);
    return NextResponse.json({ valid: false, message: "Failed to validate coupon" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const subtotal = searchParams.get("subtotal") ? parseFloat(searchParams.get("subtotal")!) : 0;
  return handleValidateCoupon(req, code, subtotal);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const code = body?.code;
    const subtotal = body?.subtotal ? parseFloat(body.subtotal) : 0;
    return handleValidateCoupon(req, code, subtotal);
  } catch {
    return NextResponse.json({ valid: false, message: "Malformed JSON payload" }, { status: 400 });
  }
}
