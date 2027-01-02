import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

export const dynamic = "force-dynamic";

const updateAlertSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["PENDING", "NOTIFIED", "CANCELLED"]),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const alerts = await prisma.stockAlert.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({ success: true, alerts });
  } catch (error) {
    console.error("Failed to fetch stock alerts:", error);
    return NextResponse.json({ message: "Failed to fetch stock alerts" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updateAlertSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid stock alert update" }, { status: 400 });
  }

  try {
    const alert = await prisma.stockAlert.update({
      where: { id: parsed.data.id },
      data: {
        status: parsed.data.status,
        ...(parsed.data.status === "NOTIFIED" ? { notifiedAt: new Date() } : {}),
      },
    });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "StockAlert",
      entityId: alert.id,
      afterState: { status: alert.status },
    });
    return NextResponse.json({ success: true, alert });
  } catch {
    return NextResponse.json({ message: "Stock alert not found" }, { status: 404 });
  }
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ message: "Alert id is required" }, { status: 400 });
  }

  try {
    await prisma.stockAlert.delete({ where: { id } });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "DELETE",
      entity: "StockAlert",
      entityId: id,
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Stock alert not found" }, { status: 404 });
  }
}
