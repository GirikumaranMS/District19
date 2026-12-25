import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getClientIp, checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { createAuditLog } from "@/lib/audit/logger";

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const ip = getClientIp(req);

    // 1. IP rate limiting (5 per 15 minutes)
    const ipRateLimit = await checkEndpointRateLimit(`stock-notify:ip:${ip}`, 5, 15);
    if (!ipRateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many restock notification requests from this network. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipRateLimit.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const garment = typeof body.garment === "string" ? body.garment.trim().slice(0, 80) : "Streetwear Tee";
    const size = typeof body.size === "string" ? body.size.trim().slice(0, 10) : "M";
    const color = typeof body.color === "string" ? body.color.trim().slice(0, 40) : "Default";

    // 2. Strict RFC 5322 email syntax validation
    if (!rawEmail || rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail)) {
      return NextResponse.json(
        { success: false, message: "A valid email address is required." },
        { status: 400 }
      );
    }

    // 3. Email-specific rate limiting (3 requests per 60 minutes)
    const emailRateLimit = await checkEndpointRateLimit(`stock-notify:email:${rawEmail}`, 3, 60);
    if (!emailRateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many notification requests for this email address. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(emailRateLimit.retryAfterSeconds) },
        }
      );
    }

    // 4. Save subscriber in database
    await prisma.newsletterSubscriber.upsert({
      where: { email: rawEmail },
      update: { isActive: true },
      create: { email: rawEmail },
    });

    await prisma.contactMessage.create({
      data: {
        fullName: "Back-In-Stock Notification Request",
        email: rawEmail,
        subject: `RESTOCK ALERT: ${garment} - Size ${size} (${color})`,
        message: `Customer requested back-in-stock alert for: ${garment}, Size: ${size}, Color: ${color}`,
        status: "UNREAD",
      },
    });

    // 5. Audit log without PII (domain only)
    const domain = rawEmail.split("@")[1] || "unknown";
    await createAuditLog({
      action: "CREATE",
      entity: "Notification",
      entityId: size,
      ipAddress: ip,
      userAgent: req.headers.get("user-agent") || undefined,
      afterState: { garment, size, color, emailDomain: domain },
    });

    // 6. Generic, safe response
    return NextResponse.json({
      success: true,
      message: `You're on the priority notification list! We will notify you when size ${size} is restocked.`,
    });
  } catch (error) {
    console.error("Stock notify error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to register back-in-stock notification." },
      { status: 500 }
    );
  }
}
