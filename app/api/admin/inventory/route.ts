import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireStaff, requireManager } from "@/lib/auth/guards";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";

export async function GET(req: Request) {
  try {
    const auth = await requireStaff(req);
    if (auth.errorResponse) return auth.errorResponse;

    const variants = await prisma.productVariant.findMany({
      include: {
        product: { select: { id: true, name: true, sku: true, slug: true, isPublished: true } },
      },
      orderBy: [{ stock: "asc" }, { sku: "asc" }],
    });

    return NextResponse.json({ variants });
  } catch (error) {
    return NextResponse.json({ message: "Failed to fetch inventory" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    // Stock adjustment requires MANAGER or above
    const auth = await requireManager(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { variantId, stock } = await req.json();

    if (!variantId || stock === undefined) {
      return NextResponse.json({ message: "Variant ID and stock amount are required" }, { status: 400 });
    }

    const previousVariant = await prisma.productVariant.findUnique({
      where: { id: variantId },
    });

    const newStock = parseInt(stock, 10);
    const updated = await prisma.productVariant.update({
      where: { id: variantId },
      data: { stock: newStock },
    });

    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "Stock",
      entityId: variantId,
      beforeState: { stock: previousVariant?.stock },
      afterState: { stock: newStock },
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({ success: true, variant: updated });
  } catch (error: any) {
    return NextResponse.json({ message: error.message || "Failed to update stock" }, { status: 500 });
  }
}
