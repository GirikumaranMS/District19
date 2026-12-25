import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";

const updateAddressSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    phone: z.string().trim().min(7).max(20).optional(),
    addressLine1: z.string().trim().min(3).max(200).optional(),
    addressLine2: z.string().trim().max(200).optional().nullable(),
    city: z.string().trim().min(2).max(100).optional(),
    state: z.string().trim().min(2).max(100).optional(),
    postalCode: z.string().trim().min(4).max(12).optional(),
    country: z.string().trim().min(2).max(80).optional(),
    type: z.enum(["Home", "Work", "Other"]).optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = params;

  try {
    const existing = await prisma.address.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ message: "Address not found" }, { status: 404 });
    }

    if (existing.userId !== auth.user.userId) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to modify another user's address.", code: "IDOR_FORBIDDEN" },
        { status: 403 }
      );
    }

    const parsed = updateAddressSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid address update payload" },
        { status: 400 }
      );
    }

    const safeData = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      if (safeData.isDefault) {
        await tx.address.updateMany({
          where: { userId: auth.user.userId, id: { not: id } },
          data: { isDefault: false },
        });
      }
      return tx.address.update({
        where: { id },
        data: {
          ...(safeData.fullName !== undefined ? { fullName: safeData.fullName } : {}),
          ...(safeData.phone !== undefined ? { phone: safeData.phone } : {}),
          ...(safeData.addressLine1 !== undefined ? { addressLine1: safeData.addressLine1 } : {}),
          ...(safeData.addressLine2 !== undefined ? { addressLine2: safeData.addressLine2 || null } : {}),
          ...(safeData.city !== undefined ? { city: safeData.city } : {}),
          ...(safeData.state !== undefined ? { state: safeData.state } : {}),
          ...(safeData.postalCode !== undefined ? { postalCode: safeData.postalCode } : {}),
          ...(safeData.country !== undefined ? { country: safeData.country } : {}),
          ...(safeData.type !== undefined ? { type: safeData.type } : {}),
          ...(safeData.isDefault !== undefined ? { isDefault: safeData.isDefault } : {}),
        },
      });
    });

    return NextResponse.json({ success: true, address: updated });
  } catch (error) {
    console.error("Failed to update address:", error);
    return NextResponse.json({ message: "Failed to update address" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = params;

  try {
    const existing = await prisma.address.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ message: "Address not found" }, { status: 404 });
    }

    if (existing.userId !== auth.user.userId) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to delete another user's address.", code: "IDOR_FORBIDDEN" },
        { status: 403 }
      );
    }

    await prisma.address.delete({ where: { id } });
    return NextResponse.json({ success: true, message: "Address deleted successfully." });
  } catch (error) {
    console.error("Failed to delete address:", error);
    return NextResponse.json({ message: "Failed to delete address" }, { status: 500 });
  }
}
