import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { createAuditLog } from "@/lib/audit/logger";
import { signToken } from "@/lib/auth/jwt";
import { isSmtpConfigured, sendTransactionalEmail } from "@/lib/email/mailer";
import { getPasswordResetEmailHtml } from "@/lib/email/templates";

const GENERIC_RESET_MESSAGE =
  "If an account exists with this email, a password reset link has been dispatched.";

function resolveBaseUrl(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.SITE_URL;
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
    const body = await req.json();
    const { email } = body;

    if (!email || typeof email !== "string" || !email.trim()) {
      return NextResponse.json(
        { message: "Please provide a valid account email address." },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();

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

    const token = signToken(
      {
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tokenVersion: user.tokenVersion,
        type: "password-reset",
      },
      "1h"
    );

    const baseUrl = resolveBaseUrl(req);
    const resetUrl = `${baseUrl}/forgot-password?token=${encodeURIComponent(token)}`;

    const smtpReady = await isSmtpConfigured();
    const mailResult = await sendTransactionalEmail({
      to: user.email,
      subject: "Reset your District19 password",
      html: getPasswordResetEmailHtml({ customerName: user.name, resetUrl, expiresMinutes: 60 }),
    });

    await createAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "UPDATE",
      entity: "Auth",
      entityId: user.id,
      ipAddress: clientIp,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: GENERIC_RESET_MESSAGE,
      resetUrl:
        process.env.NODE_ENV !== "production" && (!smtpReady || !mailResult?.sent)
          ? resetUrl
          : undefined,
    });
  } catch (err: any) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { message: "An unexpected error occurred. Please try again later." },
      { status: 500 }
    );
  }
}
