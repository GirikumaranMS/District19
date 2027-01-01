import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import {
  clearAdminSessionCookie,
  getActiveAdminSession,
  revokeAllAdminSessions,
} from "@/lib/auth/admin-auth";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const body = await req.json().catch(() => ({}));
  const scope = body?.scope === "all" ? "all" : "current";

  const { user } = await getActiveAdminSession(req).catch(() => ({ user: null }));

  if (user) {
    try {
      if (scope === "all") {
        await prisma.adminUser.update({
          where: { id: user.adminUserId },
          data: { tokenVersion: { increment: 1 } },
        });
        await revokeAllAdminSessions(user.adminUserId);
      } else {
        await prisma.adminSession.updateMany({
          where: { jti: user.jti, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await createAuditLog({
        adminActorId: user.adminUserId,
        actorEmail: user.email,
        actorRole: user.role,
        action: "LOGOUT",
        entity: "AdminUser",
        entityId: user.adminUserId,
        afterState: { portal: "admin", scope },
        userAgent: req.headers.get("user-agent") || undefined,
      });
    } catch (err) {
      console.error("[api/admin/auth/logout] revoke error:", err);
    }
  }

  const res = NextResponse.json({
    success: true,
    message: "Admin session ended.",
  });
  return clearAdminSessionCookie(res);
}
