import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { isStaffOrAbove } from "@/lib/auth/jwt";
import { requireAuth } from "@/lib/auth/guards";
import {
  attachSessionCookie,
  createAuthenticatedSession,
  revokeAllUserSessions,
} from "@/lib/auth/session-server";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireAuth(req, "CUSTOMER");
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const { currentPassword, newPassword } = body;

    if (!currentPassword || !newPassword) {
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

    const user = await prisma.user.findUnique({
      where: { id: auth.user.userId },
    });

    if (!user) {
      return NextResponse.json({ message: "User not found." }, { status: 404 });
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        { message: "This account uses social login and has no local password set." },
        { status: 400 }
      );
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { message: "Current password is incorrect. Please verify and try again." },
        { status: 401 }
      );
    }

    // Hash new password and invalidate prior sessions while refreshing current device session
    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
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

    await revokeAllUserSessions(user.id);
    const maxAgeSeconds = isStaffOrAbove(updatedUser.role) ? 8 * 60 * 60 : 24 * 60 * 60;
    const { token } = await createAuthenticatedSession({
      user: updatedUser,
      req,
      loginMethod: "password",
      maxAgeSeconds,
    });

    await createAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "PASSWORD_CHANGE",
      entity: "User",
      entityId: user.id,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    const response = NextResponse.json({
      success: true,
      message: "Password changed successfully. All other active sessions have been invalidated.",
    });
    return attachSessionCookie(response, token, maxAgeSeconds);
  } catch (err: any) {
    console.error("Change password error:", err);
    return NextResponse.json(
      { message: "An unexpected error occurred while updating your password." },
      { status: 500 }
    );
  }
}
