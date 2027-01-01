import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp } from "@/lib/auth/rate-limiter";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import {
  generatePlainAdminInviteToken,
  requireAdminOnly,
} from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

const inviteMemberSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Valid email address is required").max(160),
  role: z.enum(["ADMIN", "MANAGER"]).default("MANAGER"),
  phone: z.string().trim().max(30).optional().nullable(),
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

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim();
    const roleFilter = (searchParams.get("role") || "ALL").toUpperCase();
    const statusFilter = (searchParams.get("status") || "ALL").toUpperCase();

    const where: any = {};
    if (roleFilter === "ADMIN" || roleFilter === "MANAGER") {
      where.role = roleFilter;
    }

    if (statusFilter === "DELETED") {
      where.deletedAt = { not: null };
    } else if (statusFilter === "ACTIVE" || statusFilter === "INVITED" || statusFilter === "DISABLED") {
      where.status = statusFilter;
      where.deletedAt = null;
    } else if (statusFilter !== "ALL_INCLUDING_DELETED") {
      // Default ALL shows active/invited/disabled, or include soft-deleted with flag
      if (searchParams.get("includeDeleted") !== "true") {
        where.deletedAt = null;
      }
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }

    const [members, activeAdminCount, totalActive, totalInvited, totalDisabled, totalDeleted] =
      await Promise.all([
        prisma.adminUser.findMany({
          where,
          orderBy: [{ deletedAt: "asc" }, { role: "asc" }, { createdAt: "desc" }],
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
            deletedAt: true,
            deletedByEmail: true,
            createdAt: true,
            updatedAt: true,
            _count: {
              select: {
                auditLogs: true,
                stockMovements: true,
              },
            },
          },
        }),
        prisma.adminUser.count({
          where: { role: "ADMIN", status: "ACTIVE", isActive: true, deletedAt: null },
        }),
        prisma.adminUser.count({ where: { status: "ACTIVE", deletedAt: null } }),
        prisma.adminUser.count({ where: { status: "INVITED", deletedAt: null } }),
        prisma.adminUser.count({ where: { status: "DISABLED", deletedAt: null } }),
        prisma.adminUser.count({ where: { deletedAt: { not: null } } }),
      ]);

    return NextResponse.json(
      {
        success: true,
        members,
        currentAdminId: auth.user.adminUserId,
        counts: {
          activeAdminCount,
          active: totalActive,
          invited: totalInvited,
          disabled: totalDisabled,
          deleted: totalDeleted,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[api/admin/team] GET error:", error);
    return NextResponse.json(
      { message: "Failed to load admin team members." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = inviteMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid invite details." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.adminUser.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        {
          message: existing.deletedAt
            ? "This email belongs to a previously archived team record and cannot be reused."
            : "A team member with this email already exists.",
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const { plain, hash } = generatePlainAdminInviteToken();
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.adminUser.create({
        data: {
          name: parsed.data.name,
          email,
          phone: parsed.data.phone || null,
          role: parsed.data.role,
          status: "INVITED",
          isActive: false,
          invitedByEmail: auth.user.email,
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          isActive: true,
          createdAt: true,
        },
      });

      await tx.adminInviteToken.create({
        data: {
          adminUserId: user.id,
          tokenHash: hash,
          purpose: "INVITE",
          createdByEmail: auth.user.email,
          expiresAt,
        },
      });

      return user;
    });

    const baseUrl = getBaseUrlFromRequest(req);
    const inviteUrl = `${baseUrl}/admin/invite?token=${encodeURIComponent(plain)}`;

    let emailSent = false;
    try {
      const mailRes = await sendTransactionalEmail({
        to: email,
        subject: `District19 Admin Panel Invite (${parsed.data.role})`,
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0a0a0a;color:#f5f5f5;border:1px solid #262626;border-radius:8px;">
            <h2 style="color:#fbbf24;margin-top:0;">DISTRICT19 ADMIN ACCESS</h2>
            <p>Hi ${parsed.data.name},</p>
            <p>You have been invited by <strong>${auth.user.name}</strong> (${auth.user.email}) to join the District19 Admin Panel as <strong>${parsed.data.role}</strong>.</p>
            <p>Click below to set your password and activate your account. This invite expires in 48 hours.</p>
            <p style="margin:24px 0;">
              <a href="${inviteUrl}" style="display:inline-block;padding:12px 20px;background:#fbbf24;color:#000;font-weight:bold;text-decoration:none;border-radius:6px;">
                Accept Invite &amp; Set Password
              </a>
            </p>
            <p style="font-size:12px;color:#a3a3a3;">Or open: ${inviteUrl}</p>
          </div>
        `,
      });
      emailSent = Boolean(mailRes?.sent);
    } catch {
      emailSent = false;
    }

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "INVITE",
      entity: "AdminUser",
      entityId: created.id,
      afterState: {
        email: created.email,
        name: created.name,
        role: created.role,
        status: "INVITED",
        emailSent,
        expiresAt: expiresAt.toISOString(),
      },
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json(
      {
        success: true,
        member: created,
        inviteUrl,
        emailSent,
        expiresAt: expiresAt.toISOString(),
        message: emailSent
          ? `Invitation sent to ${email}.`
          : `Invitation created for ${email}. Copy the invite link below to share it directly.`,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[api/admin/team] POST invite error:", error);
    return NextResponse.json(
      { message: "Failed to invite team member." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
