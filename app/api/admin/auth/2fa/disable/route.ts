import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp } from "@/lib/auth/rate-limiter";
import { requireManagerAccess } from "@/lib/auth/admin-auth";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireManagerAccess(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => ({}));
    const { password } = body;

    if (!password || typeof password !== "string") {
      return NextResponse.json(
        { message: "Password is required to disable 2FA." },
        { status: 400 }
      );
    }

    const adminUser = await prisma.adminUser.findUnique({
      where: { id: auth.user.adminUserId },
    });

    if (!adminUser || !adminUser.passwordHash) {
      return NextResponse.json({ message: "Admin account not found." }, { status: 404 });
    }

    const isMatch = await bcrypt.compare(password, adminUser.passwordHash);
    if (!isMatch) {
      return NextResponse.json({ message: "Incorrect password." }, { status: 401 });
    }

    await prisma.adminUser.update({
      where: { id: adminUser.id },
      data: {
        twoFactorEnabled: false,
        twoFactorSecret: null,
        recoveryCodes: null,
        lastTotpCounter: 0,
      },
    });

    await createAuditLog({
      adminActorId: adminUser.id,
      actorEmail: adminUser.email,
      actorRole: adminUser.role,
      action: "UPDATE",
      entity: "AdminUser",
      entityId: adminUser.id,
      afterState: { twoFactorEnabled: false },
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: "Two-factor authentication has been disabled.",
    });
  } catch (error) {
    console.error("Admin 2FA disable error:", error);
    return NextResponse.json(
      { message: "Failed to disable 2FA." },
      { status: 500 }
    );
  }
}
