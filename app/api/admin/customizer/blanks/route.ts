import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireManager } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

const updateBlankSchema = z.object({
  id: z.string().min(1),
  onHand: z.coerce.number().int().min(0).max(1000000),
  costPerUnit: z.coerce.number().finite().min(0).optional(),
  reason: z.string().trim().max(200).optional(),
});

export async function GET(req: Request) {
  const auth = await requireManager(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [blanks, recentMovements] = await Promise.all([
      prisma.blankStock.findMany({
        orderBy: [{ garmentSlug: "asc" }, { gsm: "asc" }, { colorName: "asc" }, { size: "asc" }],
      }),
      prisma.stockMovement.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);
    return NextResponse.json({ success: true, blanks, recentMovements });
  } catch (error) {
    console.error("Failed to fetch blank stock:", error);
    return NextResponse.json({ message: "Failed to fetch blanks inventory" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManager(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updateBlankSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid blank stock update" }, { status: 400 });
  }

  const { id, onHand, costPerUnit, reason } = parsed.data;
  const existing = await prisma.blankStock.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ message: "Blank stock item not found" }, { status: 404 });
  }

  const available = Math.max(0, onHand - existing.reserved);
  const delta = available - existing.available;

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.blankStock.update({
      where: { id },
      data: {
        onHand,
        available,
        ...(costPerUnit !== undefined ? { costPerUnit } : {}),
      },
    });
    if (delta !== 0) {
      await tx.stockMovement.create({
        data: {
          itemType: "BLANK",
          itemId: id,
          itemName: `${existing.garmentName} · ${existing.colorName} · ${existing.size} (${existing.gsm} GSM)`,
          type: "MANUAL_ADJUSTMENT",
          quantity: delta,
          previousStock: existing.available,
          newStock: available,
          reason: reason || "Manual blank stock update",
          userId: auth.user.userId,
        },
      });
    }
    return row;
  });

  await createAuditLog({
    actorId: auth.user.userId,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "UPDATE",
    entity: "Stock",
    entityId: id,
    beforeState: { onHand: existing.onHand, available: existing.available },
    afterState: { onHand: updated.onHand, available: updated.available },
  });

  return NextResponse.json({ success: true, blank: updated });
}
