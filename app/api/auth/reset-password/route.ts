import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { verifyToken } from "@/lib/auth/jwt";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { revokeAllUserSessions } from "@/lib/auth/session-server";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const clientIp = getClientIp(req);
    const rate = await checkEndpointRateLimit(`reset_submit:${clientIp}`, 10, 15);
    if (!rate.allowed) {
      return NextResponse.json(
        { message: "Too many reset attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { token, newPassword } = body;

    if (!token || !newPassword) {
      return NextResponse.json(
        { message: "Reset token and new password are required." },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { message: "New password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    // Verify token via shared auth secret
    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json(
        { message: "Reset link has expired or is invalid. Please request a new link." },
        { status: 400 }
      );
    }

    if (payload.type !== "password-reset" || !payload.userId) {
      return NextResponse.json(
        { message: "Invalid password reset token." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
    });

    if (!user || !user.isActive || user.role !== "CUSTOMER") {
      return NextResponse.json({ message: "User account not found or deactivated." }, { status: 404 });
    }

    // Invalidate if tokenVersion changed since token was minted
    if (payload.tokenVersion !== undefined && user.tokenVersion !== payload.tokenVersion) {
      return NextResponse.json(
        { message: "This password reset token has already been used or revoked." },
        { status: 400 }
      );
    }

    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);

    // Update password, clear lockouts, and increment tokenVersion to revoke all active sessions
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
        tokenVersion: { increment: 1 },
      },
    });
    await revokeAllUserSessions(user.id);
    await prisma.rateLimitAttempt
      .deleteMany({
        where: {
          key: {
            in: [user.email, `email:${user.email}`, `reset_email:${user.email}`],
          },
        },
      })
      .catch(() => {});

    await createAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "PASSWORD_CHANGE",
      entity: "User",
      entityId: user.id,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: "Password reset successfully. Please log in with your new password.",
    });
  } catch (err: any) {
    console.error("Reset password error:", err);
    return NextResponse.json(
      { message: "An unexpected error occurred while resetting your password." },
      { status: 500 }
    );
  }
}
