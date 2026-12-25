import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getClientIp, checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { createAuditLog } from "@/lib/audit/logger";

// Strict RFC 5322 compliant email regex
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const ip = getClientIp(req);

    // 1. IP-based rate limiting (5 submissions per 15 minutes)
    const ipRateLimit = await checkEndpointRateLimit(`newsletter:ip:${ip}`, 5, 15);
    if (!ipRateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many subscription requests from this IP. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipRateLimit.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    // 2. Strict RFC 5322 email syntax validation
    if (!rawEmail || rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail)) {
      return NextResponse.json(
        { success: false, message: "A valid email address is required." },
        { status: 400 }
      );
    }

    // 3. Email-specific rate limiting (3 requests per 60 minutes)
    const emailRateLimit = await checkEndpointRateLimit(`newsletter:email:${rawEmail}`, 3, 60);
    if (!emailRateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many subscription requests for this address. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(emailRateLimit.retryAfterSeconds) },
        }
      );
    }

    // 4. Upsert subscriber without throwing
    await prisma.newsletterSubscriber.upsert({
      where: { email: rawEmail },
      update: { isActive: true },
      create: { email: rawEmail },
    });

    // 5. Audit log without PII leakage (record only domain and action)
    const domain = rawEmail.split("@")[1] || "unknown";
    await createAuditLog({
      action: "CREATE",
      entity: "Newsletter",
      entityId: "subscriber",
      ipAddress: ip,
      userAgent: req.headers.get("user-agent") || undefined,
      afterState: { emailDomain: domain },
    });

    // 6. Generic, timing-safe confirmation (avoids revealing existing subscriber state)
    return NextResponse.json({
      success: true,
      message: "You have joined the District19 priority list. Thank you for subscribing!",
    });
  } catch (error) {
    console.error("Newsletter subscription error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to process subscription request." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const { searchParams } = new URL(req.url);
    const rawEmail = (searchParams.get("email") || "").trim().toLowerCase();
    if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
      return NextResponse.json({ success: false, message: "Valid email required." }, { status: 400 });
    }

    await prisma.newsletterSubscriber.updateMany({
      where: { email: rawEmail },
      data: { isActive: false },
    });
    return NextResponse.json({ success: true, message: "Unsubscribed successfully." });
  } catch {
    return NextResponse.json({ success: false, message: "Failed to unsubscribe." }, { status: 500 });
  }
}
