import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { createAuditLog } from "@/lib/audit/logger";
import { buildPasswordResetEmail } from "@/lib/email/templates";
import { enqueueTransientPasswordResetEmail } from "@/lib/email/queue";

const RESET_EXPIRY_MINUTES = 30;
const GENERIC_RESET_MESSAGE =
  "If an account exists with this email, a password reset link has been dispatched.";

function resolveBaseUrl(req: Request): string {
  const configured = process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || process.env.SITE_URL;
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/$/, "");
  }
  const proto = req.headers.get("x-forwarded-proto") || "https";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (host) return `${proto}://${host}`;
  return "http://localhost:3000";
}

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const clientIp = getClientIp(req);
    const body = await req.json().catch(() => ({}));
    const { email } = body as { email?: unknown };

    if (!email || typeof email !== "string" || !email.trim()) {
      return NextResponse.json(
        { message: "Please provide a valid account email address." },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { message: "Please provide a valid account email address." },
        { status: 400 }
      );
    }

    const [ipLimit, emailLimit] = await Promise.all([
      checkEndpointRateLimit(`reset_ip:${clientIp}`, 10, 15),
      checkEndpointRateLimit(`reset_email:${cleanEmail}`, 5, 15),
    ]);
    if (!ipLimit.allowed || !emailLimit.allowed) {
      return NextResponse.json(
        { message: "Too many password reset requests. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (!user || !user.isActive || user.role !== "CUSTOMER") {
      return NextResponse.json({
        success: true,
        message: GENERIC_RESET_MESSAGE,
      });
    }

    const plainToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(plainToken).digest("hex");
    const expiresAt = new Date(Date.now() + RESET_EXPIRY_MINUTES * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      await tx.userPasswordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.userPasswordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
          ipAddress: clientIp,
        },
      });
    });

    const baseUrl = resolveBaseUrl(req);
    const resetUrl = `${baseUrl}/forgot-password?token=${encodeURIComponent(plainToken)}`;
    const rendered = buildPasswordResetEmail({
      name: user.name,
      resetUrl,
      expiryMinutes: RESET_EXPIRY_MINUTES,
    });

    await enqueueTransientPasswordResetEmail({
      idempotencyKey: `pwd-reset:user:${tokenHash}`,
      recipient: user.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      relatedEntity: "User",
      relatedEntityId: user.id,
    });

    await createAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "UPDATE",
      entity: "Auth",
      entityId: user.id,
      afterState: { resetRequested: true, expiryMinutes: RESET_EXPIRY_MINUTES },
      ipAddress: clientIp,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: GENERIC_RESET_MESSAGE,
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { message: "An unexpected error occurred. Please try again later." },
      { status: 500 }
    );
  }
}
