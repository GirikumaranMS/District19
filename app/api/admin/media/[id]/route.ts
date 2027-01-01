import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireManagerAccess } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";

const updateMediaSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  altText: z.string().trim().max(300).optional().nullable(),
  category: z.enum(["products", "hero", "banners", "collections", "custom"]).optional(),
  tags: z.string().trim().max(400).optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updateMediaSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid media update" }, { status: 400 });
  }

  try {
    const updated = await prisma.mediaItem.update({
      where: { id: params.id },
      data: parsed.data,
    });
    return NextResponse.json({ success: true, item: updated });
  } catch {
    return NextResponse.json({ message: "Media item not found" }, { status: 404 });
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await prisma.mediaItem.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Media item not found" }, { status: 404 });
  }
}
