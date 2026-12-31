import { NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth/jwt";
import prisma from "@/lib/db/prisma";
import { revokeAllUserSessions, revokeSessionByJti } from "@/lib/auth/session-server";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";
import { createSupabaseServerClient } from "@/lib/auth/supabase";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const body = await req.json().catch(() => ({}));
  const scope = body?.scope === "all" ? "all" : "current";

  const cookieHeader = req.headers.get("cookie") || "";
  const cookieMatch = cookieHeader.match(/d19_token=([^;]+)/);
  const token = cookieMatch ? decodeURIComponent(cookieMatch[1]) : req.headers.get("authorization")?.replace("Bearer ", "");

  if (token) {
    const payload = verifyToken(token);
    if (payload?.userId && !payload.type) {
      try {
        if (scope === "all" || !payload.jti) {
          // Revoke all sessions server-side when requested or when legacy token has no jti
          await prisma.user.update({
            where: { id: payload.userId },
            data: { tokenVersion: { increment: 1 } },
          });
          await revokeAllUserSessions(payload.userId);
        } else {
          // Revoke only this device's Session record
          await revokeSessionByJti(payload.jti);
        }

        await createAuditLog({
          actorId: payload.userId,
          actorEmail: payload.email,
          actorRole: payload.role,
          action: "LOGOUT",
          entity: "Auth",
          entityId: payload.userId,
          afterState: { scope },
          userAgent: req.headers.get("user-agent") || undefined,
        });
      } catch (err) {
        console.error("Error invalidating user session in logout:", err);
      }
    }
  }

  const supabase = createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut().catch(() => {});
  }

  const response = NextResponse.json({
    success: true,
    message: "Logged out successfully. Server session invalidated.",
  });

  response.cookies.set("d19_token", "", {
    httpOnly: true,
    expires: new Date(0),
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  return response;
}
