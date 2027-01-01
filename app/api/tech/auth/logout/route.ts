import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getClientIp } from "@/lib/auth/rate-limiter";
import {
  TECH_SETUP_COOKIE_NAME,
  clearTechSessionCookie,
  getActiveTechSession,
} from "@/lib/tech/auth";
import { recordTechLog } from "@/lib/tech/logs";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const ip = getClientIp(req);
  const { user } = await getActiveTechSession(req).catch(() => ({ user: null }));

  if (user) {
    await prisma.techSession
      .update({
        where: { id: user.sessionId },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});

    await recordTechLog({
      level: "INFO",
      category: "auth",
      message: "Tech session signed out",
      ip,
      actorEmail: user.email,
    });
  }

  const res = NextResponse.json({ success: true });
  res.cookies.set(TECH_SETUP_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return clearTechSessionCookie(res);
}
