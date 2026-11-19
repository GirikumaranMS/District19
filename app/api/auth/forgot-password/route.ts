import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { createAuditLog } from "@/lib/audit/logger";

const JWT_SECRET = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET || "district19-streetwear-super-secret-jwt-key-2026";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const clientIp = getClientIp(req);
    const body = await req.json();
    const { email } = body;

    if (!email || !email.trim()) {
      return NextResponse.json(
        { message: "Please provide a valid account email address." },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();

    // Rate limit password reset requests
    const rateLimit = await checkRateLimit(`reset:${cleanEmail}`, clientIp);
    if (rateLimit.isLocked) {
      return NextResponse.json(
        { message: "Too many password reset requests. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (!user) {
      // Ambiguous response to prevent account enumeration
      return NextResponse.json({
        success: true,
        message: "If an account exists with this email, a password reset link has been dispatched.",
      });
    }

    // Generate signed reset token valid for 1 hour
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        type: "password-reset",
        tokenVersion: user.tokenVersion,
      },
      JWT_SECRET,
      { expiresIn: "1h" }
    );

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const resetUrl = `${baseUrl}/forgot-password?token=${token}`;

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
      message: `If an account exists for ${user.email}, a password reset link has been dispatched.`,
      resetUrl: process.env.NODE_ENV !== "production" ? resetUrl : undefined,
    });
  } catch (err: any) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { message: "An unexpected error occurred. Please try again later." },
      { status: 500 }
    );
  }
}
