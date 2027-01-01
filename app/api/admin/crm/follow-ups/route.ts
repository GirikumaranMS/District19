import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

const createFollowUpSchema = z.object({
  userId: z.string().trim().optional().nullable(),
  customerName: z.string().trim().min(1).max(120),
  customerEmail: z.string().trim().max(180).optional().nullable(),
  customerPhone: z.string().trim().max(40).optional().nullable(),
  title: z.string().trim().min(2).max(200),
  dueDate: z.string().min(1),
  assigneeName: z.string().trim().min(1).max(80).default("Admin"),
  assigneeEmail: z.string().trim().max(180).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

const patchFollowUpSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["OPEN", "DONE", "DISMISSED"]).optional(),
  assigneeName: z.string().trim().min(1).max(80).optional(),
  dueDate: z.string().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const status = (searchParams.get("status") || "ALL").toUpperCase();

    const allFollowUps = await prisma.customerFollowUp.findMany({
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const openCount = allFollowUps.filter((f) => f.status === "OPEN").length;
    const dueTodayCount = allFollowUps.filter(
      (f) => f.status === "OPEN" && new Date(f.dueDate) <= endOfToday
    ).length;
    const doneCount = allFollowUps.filter((f) => f.status === "DONE").length;

    const filtered = allFollowUps.filter((f) => {
      if (status === "DUE_TODAY") {
        return f.status === "OPEN" && new Date(f.dueDate) <= endOfToday;
      }
      if (status !== "ALL") return f.status === status;
      return true;
    });

    return NextResponse.json(
      {
        followUps: filtered,
        counts: { openCount, dueTodayCount, doneCount, total: allFollowUps.length },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("Failed to load follow-ups:", error);
    return NextResponse.json({ message: "Failed to load follow-ups" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json().catch(() => null);
    const parsed = createFollowUpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid follow-up fields." },
        { status: 400 }
      );
    }

    const d = new Date(parsed.data.dueDate);
    if (Number.isNaN(d.getTime())) {
      return NextResponse.json({ message: "Invalid due date." }, { status: 400 });
    }

    const created = await prisma.customerFollowUp.create({
      data: {
        userId:
          parsed.data.userId && !parsed.data.userId.startsWith("guest-")
            ? parsed.data.userId
            : null,
        customerName: parsed.data.customerName,
        customerEmail: parsed.data.customerEmail || null,
        customerPhone: parsed.data.customerPhone || null,
        title: parsed.data.title,
        dueDate: d,
        assigneeName: parsed.data.assigneeName || auth.user.name || "Admin",
        assigneeEmail: parsed.data.assigneeEmail || auth.user.email || null,
        notes: parsed.data.notes || null,
      },
    });

    return NextResponse.json({ followUp: created }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to create follow-up:", error);
    return NextResponse.json({ message: "Failed to create follow-up" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json().catch(() => null);
    const parsed = patchFollowUpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ message: "Invalid follow-up update." }, { status: 400 });
    }

    const updateData: any = {};
    if (parsed.data.status) updateData.status = parsed.data.status;
    if (parsed.data.assigneeName) updateData.assigneeName = parsed.data.assigneeName;
    if (parsed.data.notes !== undefined) updateData.notes = parsed.data.notes;
    if (parsed.data.dueDate) {
      const d = new Date(parsed.data.dueDate);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ message: "Invalid due date." }, { status: 400 });
      }
      updateData.dueDate = d;
    }

    const updated = await prisma.customerFollowUp.update({
      where: { id: parsed.data.id },
      data: updateData,
    });

    return NextResponse.json({ followUp: updated }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to update follow-up:", error);
    return NextResponse.json({ message: "Failed to update follow-up" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ message: "Follow-up ID required." }, { status: 400 });
    }
    await prisma.customerFollowUp.delete({ where: { id } });
    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to delete follow-up:", error);
    return NextResponse.json({ message: "Failed to delete follow-up" }, { status: 500 });
  }
}
