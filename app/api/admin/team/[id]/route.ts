import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/jwt";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp } from "@/lib/auth/rate-limiter";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import {
  generatePlainAdminInviteToken,
  requireAdminOnly,
  revokeAllAdminSessions,
} from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

const patchMemberSchema = z.object({
  action: z
    .enum(["edit", "disable", "reactivate", "reset_password", "resend_invite"])
    .optional(),
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  role: z.enum(["ADMIN", "MANAGER"]).optional(),
  newPassword: z.string().min(8, "Password must be at least 8 characters").max(128).optional(),
});

function getBaseUrlFromRequest(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.SITE_URL;
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  const proto = req.headers.get("x-forwarded-proto") || "https";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (host) return `${proto}://${host}`;
  return "http://localhost:3000";
}

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const member = await prisma.adminUser.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        isActive: true,
        twoFactorEnabled: true,
        invitedByEmail: true,
        lastLoginAt: true,
        lastActiveAt: true,
        lastLoginMethod: true,
        deletedAt: true,
        deletedByEmail: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!member) {
      return NextResponse.json({ message: "Team member not found." }, { status: 404 });
    }

    const recentLogs = await prisma.auditLog.findMany({
      where: {
        OR: [{ adminActorId: member.id }, { entity: "AdminUser", entityId: member.id }],
      },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        action: true,
        entity: true,
        entityId: true,
        actorEmail: true,
        actorRole: true,
        beforeState: true,
        afterState: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ success: true, member, recentLogs }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("[api/admin/team/[id]] GET error:", error);
    return NextResponse.json({ message: "Failed to load team member details." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = patchMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const targetId = params.id;
    const d = parsed.data;
    const isSelf = targetId === auth.user.adminUserId;
    const clientIp = getClientIp(req);
    const userAgent = req.headers.get("user-agent") || undefined;

    const existing = await prisma.adminUser.findUnique({ where: { id: targetId } });
    if (!existing) {
      return NextResponse.json(
        { message: "Team member not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    if (existing.deletedAt) {
      return NextResponse.json(
        { message: "Deleted team records are archived and cannot be edited." },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    // Handle resend invite / reset password with expiring link
    if (d.action === "resend_invite" || (d.action === "reset_password" && !d.newPassword)) {
      const { plain, hash } = generatePlainAdminInviteToken();
      const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

      await prisma.$transaction(async (tx) => {
        await tx.adminInviteToken.updateMany({
          where: { adminUserId: targetId, usedAt: null },
          data: { usedAt: new Date() },
        });
        await tx.adminInviteToken.create({
          data: {
            adminUserId: targetId,
            tokenHash: hash,
            purpose: d.action === "reset_password" ? "PASSWORD_RESET" : "INVITE",
            createdByEmail: auth.user.email,
            expiresAt,
          },
        });
        if (d.action === "reset_password") {
          await tx.adminUser.update({
            where: { id: targetId },
            data: {
              tokenVersion: { increment: 1 },
              failedLoginAttempts: 0,
              lockedUntil: null,
            },
          });
        }
      });

      if (d.action === "reset_password") {
        await revokeAllAdminSessions(targetId);
      }

      const inviteUrl = `${getBaseUrlFromRequest(req)}/admin/invite?token=${encodeURIComponent(plain)}`;
      let emailSent = false;
      try {
        const mailRes = await sendTransactionalEmail({
          to: existing.email,
          subject:
            d.action === "reset_password"
              ? "District19 Admin Password Reset Link"
              : "District19 Admin Panel Invite Reminder",
          html: `
            <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0a0a0a;color:#f5f5f5;border:1px solid #262626;border-radius:8px;">
              <h2 style="color:#fbbf24;margin-top:0;">DISTRICT19 ADMIN ACCESS</h2>
              <p>Hi ${existing.name},</p>
              <p>Use the secure link below to set a new password for your District19 Admin Panel account (${existing.role}). This link expires in 48 hours.</p>
              <p style="margin:24px 0;">
                <a href="${inviteUrl}" style="display:inline-block;padding:12px 20px;background:#fbbf24;color:#000;font-weight:bold;text-decoration:none;border-radius:6px;">
                  Set Admin Password
                </a>
              </p>
              <p style="font-size:12px;color:#a3a3a3;">${inviteUrl}</p>
            </div>
          `,
        });
        emailSent = Boolean(mailRes?.sent);
      } catch {}

      await createAuditLog({
        adminActorId: auth.user.adminUserId,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: d.action === "reset_password" ? "PASSWORD_CHANGE" : "INVITE",
        entity: "AdminUser",
        entityId: existing.id,
        afterState: { resetMethod: d.action, targetEmail: existing.email, emailSent },
        ipAddress: clientIp,
        userAgent,
      });

      return NextResponse.json(
        {
          success: true,
          inviteUrl,
          emailSent,
          message:
            d.action === "reset_password"
              ? "Active sessions revoked and password reset link generated."
              : "Invite link regenerated cleanly.",
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Handle direct password reset
    if (d.action === "reset_password" && d.newPassword) {
      const passwordHash = await hashPassword(d.newPassword);
      await prisma.adminUser.update({
        where: { id: targetId },
        data: {
          passwordHash,
          status: existing.status === "INVITED" ? "ACTIVE" : existing.status,
          isActive: existing.status === "INVITED" ? true : existing.isActive,
          tokenVersion: { increment: 1 },
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      await revokeAllAdminSessions(targetId);

      await createAuditLog({
        adminActorId: auth.user.adminUserId,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: "PASSWORD_CHANGE",
        entity: "AdminUser",
        entityId: existing.id,
        afterState: { resetByAdmin: true, targetEmail: existing.email },
        ipAddress: clientIp,
        userAgent,
      });

      return NextResponse.json(
        { success: true, message: "Password updated and all active sessions revoked." },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Transactional guards for Disable, Reactivate, Role demotion, Profile Edit
    const result = await prisma.$transaction(async (tx) => {
      const fresh = await tx.adminUser.findUnique({ where: { id: targetId } });
      if (!fresh || fresh.deletedAt) {
        return { error: "Team member not found.", status: 404 as const };
      }

      if (d.action === "disable") {
        if (isSelf) {
          return {
            error: "You cannot disable your own active Admin account.",
            status: 400 as const,
          };
        }
        if (fresh.role === "ADMIN" && fresh.status === "ACTIVE" && fresh.isActive) {
          const otherActiveAdmins = await tx.adminUser.count({
            where: {
              id: { not: targetId },
              role: "ADMIN",
              status: "ACTIVE",
              isActive: true,
              deletedAt: null,
            },
          });
          if (otherActiveAdmins < 1) {
            return {
              error: "Cannot disable the last active Admin. Promote another active Admin first.",
              status: 409 as const,
            };
          }
        }

        const updated = await tx.adminUser.update({
          where: { id: targetId },
          data: {
            status: "DISABLED",
            isActive: false,
            tokenVersion: { increment: 1 },
          },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            status: true,
            isActive: true,
          },
        });
        await tx.adminSession.updateMany({
          where: { adminUserId: targetId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        return { updated, auditAction: "DISABLE" as const, before: fresh };
      }

      if (d.action === "reactivate") {
        if (!fresh.passwordHash) {
          return {
            error: "User has not accepted their invite password yet. Resend invite instead.",
            status: 400 as const,
          };
        }
        const updated = await tx.adminUser.update({
          where: { id: targetId },
          data: {
            status: "ACTIVE",
            isActive: true,
            failedLoginAttempts: 0,
            lockedUntil: null,
          },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            status: true,
            isActive: true,
          },
        });
        return { updated, auditAction: "REACTIVATE" as const, before: fresh };
      }

      // Edit profile / role
      const nextRole = d.role || fresh.role;
      const isDemotingFromAdmin = fresh.role === "ADMIN" && nextRole !== "ADMIN";

      if (isDemotingFromAdmin) {
        if (isSelf) {
          return {
            error: "You cannot demote your own Admin role.",
            status: 400 as const,
          };
        }
        if (fresh.status === "ACTIVE" && fresh.isActive) {
          const otherActiveAdmins = await tx.adminUser.count({
            where: {
              id: { not: targetId },
              role: "ADMIN",
              status: "ACTIVE",
              isActive: true,
              deletedAt: null,
            },
          });
          if (otherActiveAdmins < 1) {
            return {
              error: "Cannot demote the last active Admin. Promote another active Admin first.",
              status: 409 as const,
            };
          }
        }
      }

      const updated = await tx.adminUser.update({
        where: { id: targetId },
        data: {
          ...(d.name !== undefined ? { name: d.name } : {}),
          ...(d.phone !== undefined ? { phone: d.phone } : {}),
          ...(d.role !== undefined ? { role: d.role } : {}),
          ...(d.role !== undefined && d.role !== fresh.role
            ? { tokenVersion: { increment: 1 } }
            : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          isActive: true,
        },
      });

      if (d.role !== undefined && d.role !== fresh.role) {
        await tx.adminSession.updateMany({
          where: { adminUserId: targetId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return { updated, auditAction: "UPDATE" as const, before: fresh };
    });

    if ("error" in result) {
      return NextResponse.json(
        { message: result.error },
        { status: result.status, headers: NO_STORE_HEADERS }
      );
    }

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: result.auditAction,
      entity: "AdminUser",
      entityId: targetId,
      beforeState: {
        name: result.before.name,
        phone: result.before.phone,
        role: result.before.role,
        status: result.before.status,
        isActive: result.before.isActive,
      },
      afterState: {
        name: result.updated.name,
        phone: result.updated.phone,
        role: result.updated.role,
        status: result.updated.status,
        isActive: result.updated.isActive,
      },
      ipAddress: clientIp,
      userAgent,
    });

    return NextResponse.json(
      { success: true, member: result.updated },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[api/admin/team/[id]] PATCH error:", error);
    return NextResponse.json(
      { message: "Failed to update team member." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const targetId = params.id;
  if (targetId === auth.user.adminUserId) {
    return NextResponse.json(
      { message: "You cannot delete your own active Admin account." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const fresh = await tx.adminUser.findUnique({ where: { id: targetId } });
      if (!fresh || fresh.deletedAt) {
        return { error: "Team member not found or already deleted.", status: 404 as const };
      }

      if (fresh.role === "ADMIN" && fresh.status === "ACTIVE" && fresh.isActive) {
        const otherActiveAdmins = await tx.adminUser.count({
          where: {
            id: { not: targetId },
            role: "ADMIN",
            status: "ACTIVE",
            isActive: true,
            deletedAt: null,
          },
        });
        if (otherActiveAdmins < 1) {
          return {
            error: "Cannot delete the last active Admin. Promote another active Admin first.",
            status: 409 as const,
          };
        }
      }

      const now = new Date();
      // Soft-delete preserves AuditLog and StockMovement history while immediately locking out access
      const archived = await tx.adminUser.update({
        where: { id: targetId },
        data: {
          status: "DELETED",
          isActive: false,
          deletedAt: now,
          deletedByEmail: auth.user.email,
          tokenVersion: { increment: 1 },
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          deletedAt: true,
        },
      });

      await tx.adminInviteToken.updateMany({
        where: { adminUserId: targetId, usedAt: null },
        data: { usedAt: now },
      });

      await tx.adminSession.updateMany({
        where: { adminUserId: targetId, revokedAt: null },
        data: { revokedAt: now },
      });

      return { archived, before: fresh };
    });

    if ("error" in result) {
      return NextResponse.json(
        { message: result.error },
        { status: result.status, headers: NO_STORE_HEADERS }
      );
    }

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "DELETE",
      entity: "AdminUser",
      entityId: targetId,
      beforeState: {
        name: result.before.name,
        email: result.before.email,
        role: result.before.role,
        status: result.before.status,
      },
      afterState: {
        status: "DELETED",
        deletedAt: result.archived.deletedAt?.toISOString(),
        historyPreserved: true,
      },
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json(
      {
        success: true,
        member: result.archived,
        message: "Team member soft-deleted; historical records preserved.",
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[api/admin/team/[id]] DELETE error:", error);
    return NextResponse.json(
      { message: "Failed to delete team member." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
