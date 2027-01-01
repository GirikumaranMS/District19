import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/jwt";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import {
  attachAdminSessionCookie,
  createAdminSession,
  hashAdminInviteToken,
  revokeAllAdminSessions,
} from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

const acceptInviteSchema = z.object({
  token: z.string().trim().min(16, "Invalid token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .refine(
      (pw) => /[A-Za-z]/.test(pw) && /\d/.test(pw),
      "Password must include letters and at least one number"
    ),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const plainToken = searchParams.get("token")?.trim() || "";
  if (!plainToken) {
    return NextResponse.json({ valid: false, message: "Invite token is missing." }, { status: 400 });
  }

  const tokenHash = hashAdminInviteToken(plainToken);
  const row = await prisma.adminInviteToken.findUnique({
    where: { tokenHash },
    include: {
      adminUser: {
        select: { id: true, name: true, email: true, role: true, status: true, deletedAt: true },
      },
    },
  });

  if (
    !row ||
    row.usedAt ||
    row.expiresAt <= new Date() ||
    !row.adminUser ||
    row.adminUser.deletedAt
  ) {
    return NextResponse.json(
      { valid: false, message: "This invite or reset link is invalid or has expired." },
      { status: 404 }
    );
  }

  const info = {
    name: row.adminUser.name,
    email: row.adminUser.email,
    role: row.adminUser.role,
    expiresAt: row.expiresAt.toISOString(),
  };

  return NextResponse.json({
    valid: true,
    purpose: row.purpose,
    expiresAt: row.expiresAt.toISOString(),
    invite: info,
    user: {
      name: row.adminUser.name,
      email: row.adminUser.email,
      role: row.adminUser.role,
    },
  });
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const parsed = acceptInviteSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Invalid submission" },
      { status: 400 }
    );
  }

  const tokenHash = hashAdminInviteToken(parsed.data.token);
  const now = new Date();

  const invite = await prisma.adminInviteToken.findUnique({
    where: { tokenHash },
    include: { adminUser: true },
  });

  if (
    !invite ||
    invite.usedAt ||
    invite.expiresAt <= now ||
    !invite.adminUser ||
    invite.adminUser.deletedAt
  ) {
    return NextResponse.json(
      { message: "This invite or reset link is invalid or has expired." },
      { status: 400 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);

  const updatedAdmin = await prisma.$transaction(async (tx) => {
    const consumeRes = await tx.adminInviteToken.updateMany({
      where: { id: invite.id, usedAt: null },
      data: { usedAt: now },
    });
    if (consumeRes.count === 0) {
      throw new Error("TOKEN_ALREADY_USED");
    }

    await tx.adminInviteToken.updateMany({
      where: { adminUserId: invite.adminUserId, usedAt: null },
      data: { usedAt: now },
    });

    return tx.adminUser.update({
      where: { id: invite.adminUserId },
      data: {
        passwordHash,
        status: "ACTIVE",
        isActive: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
        tokenVersion: { increment: 1 },
        lastActiveAt: now,
        lastLoginAt: now,
      },
    });
  });

  await revokeAllAdminSessions(updatedAdmin.id);

  const { token } = await createAdminSession({
    adminUser: {
      id: updatedAdmin.id,
      email: updatedAdmin.email,
      name: updatedAdmin.name,
      role: updatedAdmin.role,
      tokenVersion: updatedAdmin.tokenVersion,
    },
    req,
    loginMethod: invite.purpose === "INVITE" ? "invite_activation" : "password_reset",
  });

  await createAuditLog({
    adminActorId: updatedAdmin.id,
    actorEmail: updatedAdmin.email,
    actorRole: updatedAdmin.role,
    action: invite.purpose === "INVITE" ? "REACTIVATE" : "PASSWORD_CHANGE",
    entity: "AdminUser",
    entityId: updatedAdmin.id,
    afterState: { purpose: invite.purpose, role: updatedAdmin.role },
    userAgent: req.headers.get("user-agent") || undefined,
  });

  const res = NextResponse.json({
    success: true,
    user: {
      id: updatedAdmin.id,
      name: updatedAdmin.name,
      email: updatedAdmin.email,
      role: updatedAdmin.role,
    },
  });
  return attachAdminSessionCookie(res, token);
}
