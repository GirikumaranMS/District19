import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

const updateCouponSchema = z.object({
  isActive: z.boolean().optional(),
  description: z.string().trim().max(300).optional().nullable(),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  minOrderAmount: z.coerce.number().finite().min(0).optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const existing = await prisma.coupon.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ message: "Coupon not found" }, { status: 404 });
    }

    const parsed = updateCouponSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ message: "Invalid coupon update" }, { status: 400 });
    }

    const d = parsed.data;
    const updated = await prisma.coupon.update({
      where: { id: params.id },
      data: {
        ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
        ...(d.description !== undefined ? { description: d.description } : {}),
        ...(d.usageLimit !== undefined ? { usageLimit: d.usageLimit } : {}),
        ...(d.minOrderAmount !== undefined ? { minOrderAmount: d.minOrderAmount } : {}),
        ...(d.expiresAt !== undefined ? { expiresAt: d.expiresAt ? new Date(d.expiresAt) : null } : {}),
      },
    });

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "Coupon",
      entityId: updated.id,
      beforeState: existing,
      afterState: updated,
    });

    return NextResponse.json({ success: true, coupon: updated });
  } catch (error) {
    console.error("Failed to update coupon:", error);
    return NextResponse.json({ message: "Failed to update coupon" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const existing = await prisma.coupon.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ message: "Coupon not found" }, { status: 404 });
    }

    await prisma.coupon.delete({ where: { id: params.id } });
    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "DELETE",
      entity: "Coupon",
      entityId: params.id,
      beforeState: existing,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete coupon:", error);
    return NextResponse.json({ message: "Failed to delete coupon" }, { status: 500 });
  }
}
