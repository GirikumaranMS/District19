import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { adminFeedbackUpdateSchema } from "@/lib/feedback/validation";
import { invalidateFeedbackCache } from "@/lib/cache/redis";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const statusParam = (searchParams.get("status") || "ALL").toUpperCase();
    const where =
      statusParam === "PENDING" || statusParam === "APPROVED" || statusParam === "HIDDEN"
        ? { status: statusParam }
        : {};

    const [feedbacks, countsRaw, avgRaw] = await Promise.all([
      prisma.customerFeedback.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 250,
        select: {
          id: true,
          name: true,
          rating: true,
          comment: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          user: { select: { id: true, email: true } },
        },
      }),
      prisma.customerFeedback.groupBy({
        by: ["status"],
        _count: { id: true },
      }),
      prisma.customerFeedback.aggregate({
        where: { status: "APPROVED" },
        _avg: { rating: true },
        _count: { id: true },
      }),
    ]);

    const counts = {
      ALL: 0,
      PENDING: 0,
      APPROVED: 0,
      HIDDEN: 0,
    };
    for (const row of countsRaw) {
      if (row.status === "PENDING" || row.status === "APPROVED" || row.status === "HIDDEN") {
        counts[row.status] = row._count.id;
      }
      counts.ALL += row._count.id;
    }

    return NextResponse.json({
      success: true,
      feedbacks,
      counts,
      approvedSummary: {
        averageRating:
          avgRaw._count.id > 0 ? Math.round((avgRaw._avg.rating ?? 0) * 10) / 10 : 0,
        totalRatings: avgRaw._count.id,
      },
    });
  } catch (error) {
    console.error("[api/admin/feedback] Failed fetching feedback list:", error);
    return NextResponse.json(
      { success: false, message: "Could not load feedback list." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const parsed = adminFeedbackUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.customerFeedback.findUnique({
      where: { id: parsed.data.id },
    });
    if (!existing) {
      return NextResponse.json({ success: false, message: "Feedback not found." }, { status: 404 });
    }

    const updated = await prisma.customerFeedback.update({
      where: { id: parsed.data.id },
      data: { status: parsed.data.status },
    });

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "STATUS_CHANGE",
      entity: "CustomerFeedback",
      entityId: updated.id,
      beforeState: { status: existing.status },
      afterState: { status: updated.status },
      userAgent: req.headers.get("user-agent") || undefined,
    }).catch(() => {});

    await invalidateFeedbackCache();

    return NextResponse.json({ success: true, feedback: updated });
  } catch (error) {
    console.error("[api/admin/feedback] PATCH error:", error);
    return NextResponse.json(
      { success: false, message: "Failed updating feedback status." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  let id = searchParams.get("id")?.trim() || "";
  if (!id) {
    const body = await req.json().catch(() => null);
    if (body && typeof body.id === "string") id = body.id.trim();
  }

  if (!id) {
    return NextResponse.json(
      { success: false, message: "Feedback ID is required." },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.customerFeedback.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: "Feedback not found." }, { status: 404 });
    }

    await prisma.customerFeedback.delete({ where: { id } });

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "DELETE",
      entity: "CustomerFeedback",
      entityId: id,
      beforeState: { name: existing.name, rating: existing.rating, status: existing.status },
      userAgent: req.headers.get("user-agent") || undefined,
    }).catch(() => {});

    await invalidateFeedbackCache();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[api/admin/feedback] DELETE error:", error);
    return NextResponse.json(
      { success: false, message: "Failed deleting feedback." },
      { status: 500 }
    );
  }
}
