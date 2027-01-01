import crypto from "crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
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

    const body = await req.json().catch(() => ({}));
    const { token, newPassword } = body as { token?: string; newPassword?: string };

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

    const tokenHash = crypto.createHash("sha256").update(token.trim()).digest("hex");
    const now = new Date();
    const row = await prisma.userPasswordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !row ||
      row.usedAt ||
      row.expiresAt <= now ||
      !row.user ||
      !row.user.isActive ||
      row.user.role !== "CUSTOMER"
    ) {
      return NextResponse.json(
        { message: "Reset link has expired or is invalid. Please request a new link." },
        { status: 400 }
      );
    }

    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);

    await prisma.$transaction(async (tx) => {
      const consumed = await tx.userPasswordResetToken.updateMany({
        where: { id: row.id, usedAt: null },
        data: { usedAt: now },
      });
      if (consumed.count === 0) {
        throw new Error("TOKEN_ALREADY_USED");
      }

      await tx.userPasswordResetToken.updateMany({
        where: { userId: row.userId, usedAt: null },
        data: { usedAt: now },
      });

      await tx.user.update({
        where: { id: row.userId },
        data: {
          passwordHash: newHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
          tokenVersion: { increment: 1 },
        },
      });
    });

    await revokeAllUserSessions(row.userId);
    await prisma.rateLimitAttempt
      .deleteMany({
        where: {
          key: {
            in: [row.user.email, `email:${row.user.email}`, `reset_email:${row.user.email}`],
          },
        },
      })
      .catch(() => {});

    await createAuditLog({
      actorId: row.userId,
      actorEmail: row.user.email,
      actorRole: row.user.role,
      action: "PASSWORD_CHANGE",
      entity: "User",
      entityId: row.userId,
      ipAddress: clientIp,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: "Password reset successfully. Please log in with your new password.",
    });
  } catch (err: any) {
    if (err?.message === "TOKEN_ALREADY_USED") {
      return NextResponse.json(
        { message: "This password reset link has already been used." },
        { status: 400 }
      );
    }
    console.error("Reset password error:", err);
    return NextResponse.json(
      { message: "An unexpected error occurred while resetting your password." },
      { status: 500 }
    );
  }
}
