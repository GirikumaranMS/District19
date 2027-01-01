import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireManagerAccess } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { DEFAULT_PRINT_PRICING } from "@/lib/customizer/pricing";

const updatePrintPricingSchema = z.object({
  placementKey: z.string().min(1),
  placementName: z.string().trim().min(1).max(120).optional(),
  price: z.coerce.number().finite().min(0),
  isIncluded: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export async function GET(req: Request) {
  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [printPricing, bulkTiers] = await Promise.all([
      prisma.printPricing.findMany({ orderBy: { price: "asc" } }),
      prisma.bulkDiscountTier.findMany({ orderBy: { minQuantity: "asc" } }),
    ]);
    return NextResponse.json({
      success: true,
      printPricing: printPricing.length > 0 ? printPricing : DEFAULT_PRINT_PRICING,
      bulkTiers,
    });
  } catch (error) {
    console.error("Failed to fetch customizer pricing:", error);
    return NextResponse.json({ message: "Failed to fetch pricing matrix" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updatePrintPricingSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid print pricing update" }, { status: 400 });
  }

  const d = parsed.data;
  const isIncluded = d.isIncluded !== undefined ? d.isIncluded : d.price === 0;
  const updated = await prisma.printPricing.upsert({
    where: { placementKey: d.placementKey },
    update: {
      ...(d.placementName ? { placementName: d.placementName } : {}),
      price: isIncluded ? 0 : d.price,
      isIncluded,
      ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
    },
    create: {
      placementKey: d.placementKey,
      placementName: d.placementName || d.placementKey,
      price: isIncluded ? 0 : d.price,
      isIncluded,
      isActive: d.isActive ?? true,
    },
  });

  await createAuditLog({
    adminActorId: auth.user.adminUserId,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "UPDATE",
    entity: "PrintPricing",
    entityId: updated.placementKey,
    afterState: updated,
  });

  return NextResponse.json({ success: true, printPricing: updated });
}
