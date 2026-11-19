import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { verifyTotpCode, formatRecoveryCodesForStorage } from "@/lib/auth/totp";
import { encryptSecret } from "@/lib/security/encryption";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { verifyToken, signToken, getAuthCookieOptions } from "@/lib/auth/jwt";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const body = await req.json();
  const { secret, token, recoveryCodes, setupToken } = body;

  let targetUserId = "";
  let targetEmail = "";
  let targetRole = "";
  let isMandatorySetupFlow = false;

  // 1. Check if verifying via setupToken (from login flow)
  if (setupToken) {
    const payload = verifyToken(setupToken);
    if (payload?.userId && payload.role === "SUPER_ADMIN_PENDING_2FA") {
      targetUserId = payload.userId;
      targetEmail = payload.email;
      targetRole = "SUPER_ADMIN";
      isMandatorySetupFlow = true;
    }
  }

  // 2. Otherwise require standard authenticated staff/admin session
  if (!targetUserId) {
    const auth = await requireAuth(req, "STAFF");
    if (auth.errorResponse) return auth.errorResponse;
    targetUserId = auth.user.userId;
    targetEmail = auth.user.email;
    targetRole = auth.user.role;
  }

  if (!secret || !token) {
    return NextResponse.json(
      { message: "Secret and 6-digit verification code are required" },
      { status: 400 }
    );
  }

  // Verify TOTP code (step 0 for initial activation)
  const result = verifyTotpCode(secret, token, 0);
  if (!result.isValid) {
    return NextResponse.json(
      { message: result.reason || "Invalid verification code. Please check your authenticator app and try again." },
      { status: 400 }
    );
  }

  // Encrypt secret with AES-256-GCM before database storage
  const encryptedSecret = encryptSecret(secret);

  // Hash backup recovery codes before database storage
  const storedRecoveryJson = recoveryCodes && Array.isArray(recoveryCodes)
    ? formatRecoveryCodesForStorage(recoveryCodes)
    : null;

  await prisma.user.update({
    where: { id: targetUserId },
    data: {
      twoFactorEnabled: true,
      twoFactorSecret: encryptedSecret,
      recoveryCodes: storedRecoveryJson,
      lastTotpCounter: result.step || Math.floor(Date.now() / 1000 / 30),
    },
  });

  await createAuditLog({
    actorId: targetUserId,
    actorEmail: targetEmail,
    actorRole: targetRole,
    action: "UPDATE",
    entity: "User",
    entityId: targetUserId,
    afterState: { twoFactorEnabled: true, recoveryCodesConfigured: true },
    userAgent: req.headers.get("user-agent") || undefined,
  });

  const response = NextResponse.json({
    success: true,
    message: "Two-factor authentication enabled successfully.",
  });

  // If in mandatory setup flow for SUPER_ADMIN, issue the active admin session cookie immediately
  if (isMandatorySetupFlow) {
    const sessionToken = signToken(
      {
        userId: targetUserId,
        email: targetEmail,
        name: targetEmail,
        role: "SUPER_ADMIN",
      },
      "8h"
    );
    const cookieOptions = getAuthCookieOptions(8 * 60 * 60);
    response.cookies.set("d19_token", sessionToken, cookieOptions);
  }

  return response;
}
