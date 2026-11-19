import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { verifyTotpCode } from "@/lib/auth/totp";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "STAFF");
  if (auth.errorResponse) return auth.errorResponse;

  const { secret, token } = await req.json();

  if (!secret || !token) {
    return NextResponse.json(
      { message: "Secret and 6-digit verification code are required" },
      { status: 400 }
    );
  }

  const isValid = verifyTotpCode(secret, token);
  if (!isValid) {
    return NextResponse.json(
      { message: "Invalid verification code. Please check your authenticator app and try again." },
      { status: 400 }
    );
  }

  await prisma.user.update({
    where: { id: auth.user.userId },
    data: {
      twoFactorEnabled: true,
      twoFactorSecret: secret,
    },
  });

  await createAuditLog({
    actorId: auth.user.userId,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "UPDATE",
    entity: "User",
    entityId: auth.user.userId,
    afterState: { twoFactorEnabled: true },
  });

  return NextResponse.json({
    success: true,
    message: "Two-factor authentication enabled successfully.",
  });
}
