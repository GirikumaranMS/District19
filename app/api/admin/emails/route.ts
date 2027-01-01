import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getEmailProvider } from "@/lib/email/provider";
import { buildTestEmail } from "@/lib/email/templates";
import {
  EMAIL_PRIORITY,
  enqueueEmail,
  getEmailDailyCap,
  getReservedCriticalSlots,
  getTodayUtcDateKey,
  processEmailQueue,
} from "@/lib/email/queue";

export const dynamic = "force-dynamic";

const NON_RESENDABLE_TYPES = new Set(["PASSWORD_RESET", "EMAIL_VERIFICATION"]);

const emailAdminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("test_email"),
    recipient: z.string().trim().email("Enter a valid recipient email").max(254).optional(),
  }),
  z.object({
    action: z.literal("resend"),
    jobId: z.string().min(1, "jobId is required"),
  }),
  z.object({
    action: z.literal("drain"),
  }),
]);

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status")?.trim().toUpperCase();
  const type = searchParams.get("type")?.trim().toUpperCase();
  const q = searchParams.get("q")?.trim();
  const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
  const limit = Math.min(100, Math.max(10, Number(searchParams.get("limit") || 30) || 30));

  const where = {
    ...(status && status !== "ALL" ? { status } : {}),
    ...(type && type !== "ALL" ? { type } : {}),
    ...(q
      ? {
          OR: [
            { recipient: { contains: q, mode: "insensitive" as const } },
            { subject: { contains: q, mode: "insensitive" as const } },
            { type: { contains: q, mode: "insensitive" as const } },
            { relatedEntityId: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const todayKey = getTodayUtcDateKey();
  const dailyCap = getEmailDailyCap();
  const reservedCriticalSlots = getReservedCriticalSlots(dailyCap);
  const provider = getEmailProvider();

  const [total, jobs, sentToday, statusCounts, smtpConfigured] = await Promise.all([
    prisma.emailNotificationJob.count({ where }),
    prisma.emailNotificationJob.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        type: true,
        category: true,
        priority: true,
        recipient: true,
        subject: true,
        status: true,
        attempts: true,
        maxAttempts: true,
        nextAttemptAt: true,
        sentAt: true,
        provider: true,
        providerMessageId: true,
        lastError: true,
        relatedEntity: true,
        relatedEntityId: true,
        createdAt: true,
      },
    }),
    prisma.emailNotificationJob.count({
      where: { sentDateKey: todayKey, status: "SENT" },
    }),
    prisma.emailNotificationJob.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    provider.isConfigured(),
  ]);

  const countsByStatus: Record<string, number> = {
    PENDING: 0,
    PROCESSING: 0,
    SENT: 0,
    FAILED: 0,
    DEFERRED_CAP: 0,
  };
  for (const row of statusCounts) {
    countsByStatus[row.status] = row._count._all;
  }

  return NextResponse.json({
    success: true,
    provider: provider.name,
    smtpConfigured,
    dailyCap,
    reservedCriticalSlots,
    sentToday,
    todayKey,
    countsByStatus,
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
    },
    jobs,
  });
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = emailAdminActionSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Invalid email console action" },
      { status: 400 }
    );
  }

  const data = parsed.data;

  if (data.action === "drain") {
    const stats = await processEmailQueue({ limit: 50 });
    return NextResponse.json({
      success: true,
      message: `Queue processed: ${stats.sent} sent, ${stats.retried} scheduled for retry, ${stats.deferredCap} deferred by daily cap.`,
      stats,
    });
  }

  if (data.action === "test_email") {
    const recipient = (data.recipient || auth.user.email).trim().toLowerCase();
    const testTemplate = buildTestEmail({ recipientEmail: recipient });
    const uniqueSuffix = crypto.randomBytes(6).toString("hex");

    const queued = await enqueueEmail({
      idempotencyKey: `test-email:${recipient}:${Date.now()}:${uniqueSuffix}`,
      type: "TEST",
      category: "SYSTEM",
      priority: EMAIL_PRIORITY.TRANSACTIONAL,
      recipient,
      subject: testTemplate.subject,
      html: testTemplate.html,
      text: testTemplate.text,
      payloadMeta: { triggeredBy: auth.user.email },
      relatedEntity: "AdminUser",
      relatedEntityId: auth.user.adminUserId,
      dispatchNow: false,
    });

    if (!queued.jobId) {
      return NextResponse.json({ message: "Failed to create test email job." }, { status: 500 });
    }

    const stats = await processEmailQueue({ jobIds: [queued.jobId], limit: 1 });
    const job = await prisma.emailNotificationJob.findUnique({
      where: { id: queued.jobId },
      select: { id: true, status: true, lastError: true, providerMessageId: true },
    });

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "EmailNotificationJob",
      entityId: queued.jobId,
      afterState: { action: "test_email", recipient, status: job?.status || "UNKNOWN" },
    });

    if (job?.status !== "SENT") {
      return NextResponse.json(
        {
          success: false,
          message: job?.lastError || "Test email could not be delivered.",
          job,
          stats,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Test email sent to ${recipient}.`,
      job,
      stats,
    });
  }

  // Resend action
  const existingJob = await prisma.emailNotificationJob.findUnique({
    where: { id: data.jobId },
  });
  if (!existingJob) {
    return NextResponse.json({ message: "Email log entry not found." }, { status: 404 });
  }
  if (NON_RESENDABLE_TYPES.has(existingJob.type)) {
    return NextResponse.json(
      {
        message:
          "Password reset and verification emails use single-use secret tokens and cannot be resent from logs.",
      },
      { status: 400 }
    );
  }

  const resendSuffix = crypto.randomBytes(4).toString("hex");
  const cloned = await enqueueEmail({
    idempotencyKey: `resend:${existingJob.id}:${Date.now()}:${resendSuffix}`,
    type: existingJob.type,
    category: (existingJob.category as "AUTH" | "ORDER" | "SUPPORT" | "MARKETING" | "SYSTEM") || "ORDER",
    priority: existingJob.priority,
    recipient: existingJob.recipient,
    subject: existingJob.subject,
    html: existingJob.htmlBody,
    text: existingJob.textBody || existingJob.subject,
    relatedEntity: existingJob.relatedEntity || undefined,
    relatedEntityId: existingJob.relatedEntityId || undefined,
    dispatchNow: false,
  });

  if (!cloned.jobId) {
    return NextResponse.json({ message: "Unable to queue resend." }, { status: 500 });
  }

  const stats = await processEmailQueue({ jobIds: [cloned.jobId], limit: 1 });
  const resultJob = await prisma.emailNotificationJob.findUnique({
    where: { id: cloned.jobId },
    select: { id: true, status: true, lastError: true },
  });

  await createAuditLog({
    adminActorId: auth.user.adminUserId,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "CREATE",
    entity: "EmailNotificationJob",
    entityId: cloned.jobId,
    afterState: {
      action: "resend",
      originalJobId: existingJob.id,
      type: existingJob.type,
      status: resultJob?.status || "UNKNOWN",
    },
  });

  return NextResponse.json({
    success: resultJob?.status === "SENT" || resultJob?.status === "PENDING",
    message:
      resultJob?.status === "SENT"
        ? `Resent email to ${existingJob.recipient}.`
        : resultJob?.lastError || "Email queued for retry delivery.",
    job: resultJob,
    stats,
  });
}
