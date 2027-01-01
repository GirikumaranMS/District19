import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp } from "@/lib/auth/rate-limiter";
import {
  attachAdminSessionCookie,
  createAdminSession,
  requireManagerAccess,
  revokeAllAdminSessions,
} from "@/lib/auth/admin-auth";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireManagerAccess(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => ({}));
    const { currentPassword, newPassword } = body;

    if (!currentPassword || !newPassword || typeof currentPassword !== "string" || typeof newPassword !== "string") {
      return NextResponse.json(
        { message: "Both current password and new password are required." },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { message: "New password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const adminUser = await prisma.adminUser.findUnique({
      where: { id: auth.user.adminUserId },
    });

    if (!adminUser || adminUser.deletedAt || !adminUser.isActive || adminUser.status !== "ACTIVE") {
      return NextResponse.json({ message: "Admin account not found." }, { status: 404 });
    }

    if (!adminUser.passwordHash) {
      return NextResponse.json(
        { message: "No local password set on this account." },
        { status: 400 }
      );
    }

    const isMatch = await bcrypt.compare(currentPassword, adminUser.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { message: "Current password is incorrect." },
        { status: 401 }
      );
    }

    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);

    const updatedAdmin = await prisma.adminUser.update({
      where: { id: adminUser.id },
      data: {
        passwordHash: newHash,
        tokenVersion: { increment: 1 },
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        tokenVersion: true,
      },
    });

    await revokeAllAdminSessions(adminUser.id);
    const { token } = await createAdminSession({
      adminUser: updatedAdmin,
      req,
      loginMethod: "password",
    });

    await createAuditLog({
      adminActorId: adminUser.id,
      actorEmail: adminUser.email,
      actorRole: adminUser.role,
      action: "PASSWORD_CHANGE",
      entity: "AdminUser",
      entityId: adminUser.id,
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") || undefined,
    });

    const response = NextResponse.json({
      success: true,
      message: "Password updated successfully.",
    });
    return attachAdminSessionCookie(response, token);
  } catch (error) {
    console.error("Admin password change error:", error);
    return NextResponse.json(
      { message: "Failed to change password." },
      { status: 500 }
    );
  }
}
