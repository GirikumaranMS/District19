import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireManagerAccess } from "@/lib/auth/admin-auth";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";
import { compareProductSizes } from "@/config/sizes";
import { invalidateProductCache } from "@/lib/cache/redis";

const updateStockSchema = z.object({
  variantId: z.string().min(1, "Variant ID is required"),
  stock: z.coerce.number().int().min(0, "Stock cannot be negative").max(1_000_000),
  reason: z.string().trim().max(200).optional(),
});

export async function GET(req: Request) {
  try {
    const auth = await requireManagerAccess(req);
    if (auth.errorResponse) return auth.errorResponse;

    const rawVariants = await prisma.productVariant.findMany({
      include: {
        product: { select: { id: true, name: true, sku: true, slug: true, isPublished: true } },
      },
      orderBy: [{ stock: "asc" }, { sku: "asc" }],
    });

    const variants = [...rawVariants].sort(
      (a, b) =>
        (a.product?.name || a.sku).localeCompare(b.product?.name || b.sku) ||
        a.colorName.localeCompare(b.colorName) ||
        compareProductSizes(a.size, b.size)
    );

    return NextResponse.json({ variants });
  } catch (error) {
    return NextResponse.json({ message: "Failed to fetch inventory" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireManagerAccess(req);
    if (auth.errorResponse) return auth.errorResponse;

    const parsed = updateStockSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid inventory update payload" },
        { status: 400 }
      );
    }

    const { variantId, stock: newStock, reason } = parsed.data;
    const previousVariant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: { select: { id: true, name: true, slug: true } } },
    });

    if (!previousVariant) {
      return NextResponse.json({ message: "Variant not found" }, { status: 404 });
    }

    const delta = newStock - previousVariant.stock;
    const updated = await prisma.$transaction(async (tx) => {
      const varRow = await tx.productVariant.update({
        where: { id: variantId },
        data: { stock: newStock },
      });

      if (delta !== 0) {
        await tx.stockMovement.create({
          data: {
            itemType: "READY_PRODUCT",
            itemId: variantId,
            itemName: `${previousVariant.product?.name || previousVariant.sku} (${previousVariant.size})`,
            type: "MANUAL_ADJUSTMENT",
            quantity: delta,
            previousStock: previousVariant.stock,
            newStock,
            reason: reason || "Manual stock update in Admin",
            adminUserId: auth.user.adminUserId,
          },
        });
      }

      return varRow;
    });

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "Stock",
      entityId: variantId,
      beforeState: { stock: previousVariant.stock },
      afterState: { stock: newStock },
      userAgent: req.headers.get("user-agent") || undefined,
    });

    await invalidateProductCache({
      productId: previousVariant.product?.id || null,
      slug: previousVariant.product?.slug || null,
    });
    try {
      revalidatePath("/");
      revalidatePath("/shop");
      if (previousVariant.product?.slug) {
        revalidatePath(`/product/${previousVariant.product.slug}`);
      }
    } catch {}

    return NextResponse.json({ success: true, variant: updated });
  } catch (error: any) {
    return NextResponse.json({ message: error.message || "Failed to update stock" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  return PUT(req);
}
