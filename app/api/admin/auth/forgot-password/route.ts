import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { createAuditLog } from "@/lib/audit/logger";
import { buildPasswordResetEmail } from "@/lib/email/templates";
import { enqueueTransientPasswordResetEmail } from "@/lib/email/queue";
import {
  generatePlainAdminInviteToken,
  hasAdminRole,
} from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

const ADMIN_RESET_EXPIRY_MINUTES = 30;
const GENERIC_ADMIN_RESET_MESSAGE =
  "If an active Admin or Manager account exists with this email, a password reset link has been sent.";

function resolveBaseUrl(req: Request): string {
  const configured = process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || process.env.SITE_URL;
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  const proto = req.headers.get("x-forwarded-proto") || "https";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (host) return `${proto}://${host}`;
  return "http://localhost:3000";
}

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const clientIp = getClientIp(req);
    const body = await req.json().catch(() => ({}));
    const rawEmail = body?.email;

    if (!rawEmail || typeof rawEmail !== "string" || !rawEmail.trim()) {
      return NextResponse.json(
        { message: "Please provide a valid work email address." },
        { status: 400 }
      );
    }

    const cleanEmail = rawEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { message: "Please provide a valid work email address." },
        { status: 400 }
      );
    }

    const [ipLimit, emailLimit] = await Promise.all([
      checkEndpointRateLimit(`admin_reset_ip:${clientIp}`, 10, 15),
      checkEndpointRateLimit(`admin_reset_email:${cleanEmail}`, 5, 15),
    ]);
    if (!ipLimit.allowed || !emailLimit.allowed) {
      return NextResponse.json(
        { message: "Too many password reset requests. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const adminUser = await prisma.adminUser.findUnique({
      where: { email: cleanEmail },
    });

    if (
      !adminUser ||
      adminUser.deletedAt ||
      !adminUser.isActive ||
      adminUser.status !== "ACTIVE" ||
      !adminUser.passwordHash ||
      !hasAdminRole(adminUser.role, "MANAGER")
    ) {
      return NextResponse.json({
        success: true,
        message: GENERIC_ADMIN_RESET_MESSAGE,
      });
    }

    const { plain, hash } = generatePlainAdminInviteToken();
    const expiresAt = new Date(Date.now() + ADMIN_RESET_EXPIRY_MINUTES * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      await tx.adminInviteToken.updateMany({
        where: {
          adminUserId: adminUser.id,
          purpose: "PASSWORD_RESET",
          usedAt: null,
        },
        data: { usedAt: new Date() },
      });

      await tx.adminInviteToken.create({
        data: {
          adminUserId: adminUser.id,
          tokenHash: hash,
          purpose: "PASSWORD_RESET",
          createdByEmail: adminUser.email,
          expiresAt,
        },
      });
    });

    const baseUrl = resolveBaseUrl(req);
    const resetUrl = `${baseUrl}/admin/forgot-password?token=${encodeURIComponent(plain)}`;
    const rendered = buildPasswordResetEmail({
      name: adminUser.name,
      resetUrl,
      expiryMinutes: ADMIN_RESET_EXPIRY_MINUTES,
    });

    await enqueueTransientPasswordResetEmail({
      idempotencyKey: `pwd-reset:admin:${hash}`,
      recipient: adminUser.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      relatedEntity: "AdminUser",
      relatedEntityId: adminUser.id,
    });

    await createAuditLog({
      adminActorId: adminUser.id,
      actorEmail: adminUser.email,
      actorRole: adminUser.role,
      action: "UPDATE",
      entity: "Auth",
      entityId: adminUser.id,
      afterState: { portal: "admin", resetRequested: true, expiryMinutes: ADMIN_RESET_EXPIRY_MINUTES },
      ipAddress: clientIp,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: GENERIC_ADMIN_RESET_MESSAGE,
    });
  } catch (err) {
    console.error("[admin/auth/forgot-password] error:", err);
    return NextResponse.json(
      { message: "An unexpected error occurred. Please try again later." },
      { status: 500 }
    );
  }
}
