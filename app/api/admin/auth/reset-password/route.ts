import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/jwt";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { createAuditLog } from "@/lib/audit/logger";
import {
  hasAdminRole,
  hashAdminInviteToken,
  revokeAllAdminSessions,
} from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

const resetSubmitSchema = z.object({
  token: z.string().trim().min(16, "Reset token is required."),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters long.")
    .max(128)
    .refine(
      (pw) => /[A-Za-z]/.test(pw) && /\d/.test(pw),
      "Password must include letters and at least one number."
    ),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const plainToken = searchParams.get("token")?.trim() || "";
  if (!plainToken) {
    return NextResponse.json(
      { valid: false, message: "Reset link has expired or is invalid." },
      { status: 400 }
    );
  }

  const tokenHash = hashAdminInviteToken(plainToken);
  const row = await prisma.adminInviteToken.findUnique({
    where: { tokenHash },
    include: {
      adminUser: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          isActive: true,
          deletedAt: true,
        },
      },
    },
  });

  if (
    !row ||
    row.purpose !== "PASSWORD_RESET" ||
    row.usedAt ||
    row.expiresAt <= new Date() ||
    !row.adminUser ||
    row.adminUser.deletedAt ||
    !row.adminUser.isActive ||
    row.adminUser.status !== "ACTIVE" ||
    !hasAdminRole(row.adminUser.role, "MANAGER")
  ) {
    return NextResponse.json(
      { valid: false, message: "This password reset link is invalid or has expired." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    valid: true,
    expiresAt: row.expiresAt.toISOString(),
    user: {
      name: row.adminUser.name,
      email: row.adminUser.email,
      role: row.adminUser.role,
    },
  });
}

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const clientIp = getClientIp(req);
    const rate = await checkEndpointRateLimit(`admin_reset_submit:${clientIp}`, 10, 15);
    if (!rate.allowed) {
      return NextResponse.json(
        { message: "Too many reset attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const parsed = resetSubmitSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid password reset payload." },
        { status: 400 }
      );
    }

    const tokenHash = hashAdminInviteToken(parsed.data.token);
    const now = new Date();
    const row = await prisma.adminInviteToken.findUnique({
      where: { tokenHash },
      include: { adminUser: true },
    });

    if (
      !row ||
      row.purpose !== "PASSWORD_RESET" ||
      row.usedAt ||
      row.expiresAt <= now ||
      !row.adminUser ||
      row.adminUser.deletedAt ||
      !row.adminUser.isActive ||
      row.adminUser.status !== "ACTIVE" ||
      !hasAdminRole(row.adminUser.role, "MANAGER")
    ) {
      return NextResponse.json(
        { message: "This password reset link is invalid or has expired. Please request a new one." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);

    const updatedAdmin = await prisma.$transaction(async (tx) => {
      const consumed = await tx.adminInviteToken.updateMany({
        where: { id: row.id, usedAt: null },
        data: { usedAt: now },
      });
      if (consumed.count === 0) {
        throw new Error("TOKEN_ALREADY_USED");
      }

      await tx.adminInviteToken.updateMany({
        where: {
          adminUserId: row.adminUserId,
          purpose: "PASSWORD_RESET",
          usedAt: null,
        },
        data: { usedAt: now },
      });

      return tx.adminUser.update({
        where: { id: row.adminUserId },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
          tokenVersion: { increment: 1 },
        },
        select: { id: true, email: true, role: true },
      });
    });

    await revokeAllAdminSessions(updatedAdmin.id);
    await prisma.rateLimitAttempt
      .deleteMany({
        where: {
          key: {
            in: [
              `admin:${updatedAdmin.email}`,
              `admin_ip:${clientIp}`,
              `admin_reset_email:${updatedAdmin.email}`,
            ],
          },
        },
      })
      .catch(() => {});

    await createAuditLog({
      adminActorId: updatedAdmin.id,
      actorEmail: updatedAdmin.email,
      actorRole: updatedAdmin.role,
      action: "PASSWORD_CHANGE",
      entity: "AdminUser",
      entityId: updatedAdmin.id,
      afterState: { portal: "admin", via: "forgot_password" },
      ipAddress: clientIp,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: "Password updated cleanly. Sign in with your new password.",
    });
  } catch (err: any) {
    if (err?.message === "TOKEN_ALREADY_USED") {
      return NextResponse.json(
        { message: "This reset link has already been used." },
        { status: 400 }
      );
    }
    console.error("[admin/auth/reset-password] error:", err);
    return NextResponse.json(
      { message: "Failed to reset password. Please try again." },
      { status: 500 }
    );
  }
}
