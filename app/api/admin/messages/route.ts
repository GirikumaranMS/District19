import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { buildQueryReplyEmail } from "@/lib/email/templates";
import { EMAIL_PRIORITY, enqueueEmail } from "@/lib/email/queue";

export const dynamic = "force-dynamic";

const updateMsgSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["UNREAD", "READ", "REPLIED"]).optional(),
  replyText: z.string().trim().max(4000).optional().nullable(),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim().toUpperCase();
    const q = searchParams.get("q")?.trim();

    const messages = await prisma.contactMessage.findMany({
      where: {
        ...(status && ["UNREAD", "READ", "REPLIED"].includes(status) ? { status } : {}),
        ...(q
          ? {
              OR: [
                { ticketNumber: { contains: q.replace(/^#+/, ""), mode: "insensitive" } },
                { fullName: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
                { subject: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    return NextResponse.json({ success: true, messages });
  } catch (error) {
    console.error("Failed to fetch messages:", error);
    return NextResponse.json({ message: "Failed to fetch messages" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updateMsgSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid message update" }, { status: 400 });
  }

  try {
    const existing = await prisma.contactMessage.findUnique({
      where: { id: parsed.data.id },
    });
    if (!existing) {
      return NextResponse.json({ message: "Message not found" }, { status: 404 });
    }

    const replyText = parsed.data.replyText?.trim() || "";
    const isSendingReply = parsed.data.replyText !== undefined && replyText.length > 0;
    const assignedTicket =
      existing.ticketNumber || `Q-${existing.id.slice(-5).toUpperCase()}`;

    const updated = await prisma.contactMessage.update({
      where: { id: parsed.data.id },
      data: {
        ...(existing.ticketNumber ? {} : { ticketNumber: assignedTicket }),
        ...(isSendingReply
          ? {
              status: "REPLIED",
              replyText,
              repliedAt: new Date(),
              repliedByEmail: auth.user.email,
            }
          : parsed.data.status
            ? { status: parsed.data.status }
            : {}),
      },
    });

    let emailQueued = false;
    if (isSendingReply && replyText !== (existing.replyText || "").trim()) {
      const replyEmail = buildQueryReplyEmail({
        ticketNumber: updated.ticketNumber || assignedTicket,
        customerName: updated.fullName,
        subject: updated.subject,
        question: updated.message,
        replyText,
      });

      const replyHash = crypto
        .createHash("sha256")
        .update(replyText)
        .digest("hex")
        .slice(0, 12);

      const enqueued = await enqueueEmail({
        idempotencyKey: `query-reply:${updated.id}:${replyHash}`,
        type: "QUERY_REPLY",
        category: "SUPPORT",
        priority: EMAIL_PRIORITY.TRANSACTIONAL,
        recipient: updated.email,
        subject: replyEmail.subject,
        html: replyEmail.html,
        text: replyEmail.text,
        payloadMeta: {
          ticketNumber: updated.ticketNumber || assignedTicket,
          subject: updated.subject,
        },
        relatedEntity: "ContactMessage",
        relatedEntityId: updated.id,
      }).catch(() => ({ queued: false }));

      emailQueued = Boolean(enqueued.queued);
    }

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "ContactMessage",
      entityId: updated.id,
      beforeState: { status: existing.status, hasReply: Boolean(existing.replyText) },
      afterState: {
        status: updated.status,
        ticketNumber: updated.ticketNumber,
        emailQueued,
      },
    });

    return NextResponse.json({
      success: true,
      emailQueued,
      messageItem: updated,
    });
  } catch (error) {
    console.error("Failed to update contact message:", error);
    return NextResponse.json({ message: "Failed to update message" }, { status: 500 });
  }
}
