import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { verifyPassword } from "@/lib/auth/jwt";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => ({}));
  const { password } = body as { password?: string };

  if (!password) {
    return NextResponse.json(
      { message: "Current password is required to disable two-factor authentication." },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: auth.user.userId },
    select: { id: true, passwordHash: true, twoFactorEnabled: true },
  });

  if (!user || !user.passwordHash) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }

  const validPassword = await verifyPassword(password, user.passwordHash);
  if (!validPassword) {
    return NextResponse.json({ message: "Invalid password." }, { status: 401 });
  }

  await prisma.user.update({
    where: { id: auth.user.userId },
    data: {
      twoFactorEnabled: false,
      twoFactorSecret: null,
      recoveryCodes: null,
      lastTotpCounter: 0,
    },
  });

  await createAuditLog({
    actorId: auth.user.userId,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "UPDATE",
    entity: "User",
    entityId: auth.user.userId,
    beforeState: { twoFactorEnabled: user.twoFactorEnabled },
    afterState: { twoFactorEnabled: false },
    userAgent: req.headers.get("user-agent") || undefined,
  });

  return NextResponse.json({
    success: true,
    message: "Two-factor authentication has been disabled.",
  });
}
