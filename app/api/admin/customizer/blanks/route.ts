import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireManagerAccess } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { GARMENT_LIST } from "@/config/garments";
import { PRESET_COLORS } from "@/lib/customizer/colors";
import { PRODUCT_SIZES, compareProductSizes } from "@/config/sizes";

const updateBlankSchema = z.object({
  id: z.string().min(1),
  onHand: z.coerce.number().int().min(0).max(1000000),
  costPerUnit: z.coerce.number().finite().min(0).optional(),
  reason: z.string().trim().max(200).optional(),
});

const upsertBlankSchema = z.object({
  garmentSlug: z.string().min(1),
  gsm: z.coerce.number().int().min(100).max(600),
  colorName: z.string().trim().min(1).max(60),
  size: z.enum(PRODUCT_SIZES),
  onHand: z.coerce.number().int().min(0).max(1000000),
  reason: z.string().trim().max(200).optional(),
});

export async function GET(req: Request) {
  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [rawBlanks, recentMovements] = await Promise.all([
      prisma.blankStock.findMany({
        orderBy: [{ garmentSlug: "asc" }, { gsm: "asc" }, { colorName: "asc" }, { size: "asc" }],
      }),
      prisma.stockMovement.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);
    const blanks = [...rawBlanks].sort(
      (a, b) =>
        a.garmentSlug.localeCompare(b.garmentSlug) ||
        a.gsm - b.gsm ||
        a.colorName.localeCompare(b.colorName) ||
        compareProductSizes(a.size, b.size)
    );
    return NextResponse.json({ success: true, blanks, recentMovements });
  } catch (error) {
    console.error("Failed to fetch blank stock:", error);
    return NextResponse.json({ message: "Failed to fetch blanks inventory" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManagerAccess(req);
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
          adminUserId: auth.user.adminUserId,
        },
      });
    }
    return row;
  });

  await createAuditLog({
    adminActorId: auth.user.adminUserId,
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

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = upsertBlankSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Invalid blank stock entry" },
      { status: 400 }
    );
  }

  const { garmentSlug, gsm, colorName, size, onHand, reason } = parsed.data;
  const garmentCfg = GARMENT_LIST.find((g) => g.slug === garmentSlug);
  if (!garmentCfg) {
    return NextResponse.json({ message: `Unknown garment "${garmentSlug}".` }, { status: 400 });
  }

  const presetColor = PRESET_COLORS.find((c) => c.name.toLowerCase() === colorName.toLowerCase());
  const resolvedColorName = presetColor?.name || colorName;
  const resolvedColorHex = presetColor?.hex || "#111111";

  const existing = await prisma.blankStock.findUnique({
    where: {
      garmentSlug_colorName_size_gsm: {
        garmentSlug,
        colorName: resolvedColorName,
        size,
        gsm,
      },
    },
  });

  const available = Math.max(0, onHand - (existing?.reserved ?? 0));
  const prevAvailable = existing?.available ?? 0;
  const delta = available - prevAvailable;

  const blank = await prisma.$transaction(async (tx) => {
    const row = await tx.blankStock.upsert({
      where: {
        garmentSlug_colorName_size_gsm: {
          garmentSlug,
          colorName: resolvedColorName,
          size,
          gsm,
        },
      },
      update: { onHand, available },
      create: {
        garmentName: garmentCfg.name,
        garmentSlug,
        colorName: resolvedColorName,
        colorHex: resolvedColorHex,
        size,
        gsm,
        onHand,
        reserved: 0,
        available,
        lowStockThreshold: 10,
        reorderQty: 50,
        supplier: "District19 Knitwear",
        costPerUnit: garmentCfg.basePrice,
      },
    });
    if (delta !== 0) {
      await tx.stockMovement.create({
        data: {
          itemType: "BLANK",
          itemId: row.id,
          itemName: `${garmentCfg.name} · ${resolvedColorName} · ${size} (${gsm} GSM)`,
          type: "MANUAL_ADJUSTMENT",
          quantity: delta,
          previousStock: prevAvailable,
          newStock: available,
          reason: reason || `Set stock for ${size}`,
          adminUserId: auth.user.adminUserId,
        },
      });
    }
    return row;
  });

  await createAuditLog({
    adminActorId: auth.user.adminUserId,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: existing ? "UPDATE" : "CREATE",
    entity: "Stock",
    entityId: blank.id,
    beforeState: existing ? { onHand: existing.onHand, available: existing.available } : null,
    afterState: { onHand: blank.onHand, available: blank.available, size, gsm },
  });

  return NextResponse.json({ success: true, blank });
}
