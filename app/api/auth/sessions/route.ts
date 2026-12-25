import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";
import { revokeAllUserSessions } from "@/lib/auth/session-server";
import { createAuditLog } from "@/lib/audit/logger";

export async function GET(req: Request) {
  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  const now = new Date();
  const sessions = await prisma.session.findMany({
    where: {
      userId: auth.user.userId,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { lastActiveAt: "desc" },
    select: {
      id: true,
      jti: true,
      userAgent: true,
      ipAddress: true,
      loginMethod: true,
      lastActiveAt: true,
      createdAt: true,
      expiresAt: true,
    },
  });

  return NextResponse.json({
    sessions: sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent || "Unknown device",
      ipAddress: s.ipAddress || "Unknown",
      loginMethod: s.loginMethod,
      lastActiveAt: s.lastActiveAt,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      isCurrent: Boolean(auth.user.jti && s.jti === auth.user.jti),
    })),
  });
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  const scope = url.searchParams.get("scope");

  if (scope === "others") {
    await revokeAllUserSessions(auth.user.userId, auth.user.jti);
    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "LOGOUT",
      entity: "Session",
      afterState: { scope: "others" },
      userAgent: req.headers.get("user-agent") || undefined,
    });
    return NextResponse.json({ success: true, message: "Signed out of all other devices." });
  }

  if (!id) {
    return NextResponse.json({ message: "Session id or scope=others is required." }, { status: 400 });
  }

  const target = await prisma.session.findUnique({ where: { id } });
  if (!target || target.userId !== auth.user.userId) {
    return NextResponse.json({ message: "Session not found." }, { status: 404 });
  }

  await prisma.session.update({
    where: { id },
    data: { revokedAt: new Date() },
  });

  await createAuditLog({
    actorId: auth.user.userId,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "LOGOUT",
    entity: "Session",
    entityId: id,
    userAgent: req.headers.get("user-agent") || undefined,
  });

  return NextResponse.json({ success: true, revokedId: id });
}
