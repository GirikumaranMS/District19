import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";

const updateAnnouncementSchema = z.object({
  text: z.string().trim().min(1).max(300).optional(),
  link: z.string().trim().max(300).optional().nullable(),
  isActive: z.boolean().optional(),
  priority: z.coerce.number().int().optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updateAnnouncementSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid announcement payload" }, { status: 400 });
  }

  try {
    const announcement = await prisma.announcement.update({
      where: { id: params.id },
      data: parsed.data,
    });
    return NextResponse.json({ success: true, announcement });
  } catch {
    return NextResponse.json({ message: "Announcement not found" }, { status: 404 });
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await prisma.announcement.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Announcement not found" }, { status: 404 });
  }
}
