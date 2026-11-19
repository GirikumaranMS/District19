import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";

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

    // Strict IDOR Check: address must belong to the authenticated user
    if (existing.userId !== auth.user.userId) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to modify another user's address.", code: "IDOR_FORBIDDEN" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const updated = await prisma.address.update({
      where: { id },
      data: body,
    });

    return NextResponse.json({ success: true, address: updated });
  } catch (error) {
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

    // Strict IDOR Check: address must belong to the authenticated user
    if (existing.userId !== auth.user.userId) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to delete another user's address.", code: "IDOR_FORBIDDEN" },
        { status: 403 }
      );
    }

    await prisma.address.delete({ where: { id } });
    return NextResponse.json({ success: true, message: "Address deleted successfully." });
  } catch (error) {
    return NextResponse.json({ message: "Failed to delete address" }, { status: 500 });
  }
}
