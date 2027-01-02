import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";

const updateEnquirySchema = z.object({
  id: z.string().min(1),
  status: z.enum(["NEW", "CONTACTED", "QUOTED", "CONFIRMED", "DECLINED"]).optional(),
  quoteAmount: z.coerce.number().finite().nonnegative().optional().nullable(),
  adminNotes: z.string().trim().max(2000).optional().nullable(),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const enquiries = await prisma.bulkEnquiry.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ success: true, enquiries });
  } catch (error) {
    console.error("Failed to fetch bulk enquiries:", error);
    return NextResponse.json({ message: "Failed to fetch bulk enquiries" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = updateEnquirySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid bulk enquiry update" }, { status: 400 });
  }

  try {
    const { id, ...patch } = parsed.data;
    const enquiry = await prisma.bulkEnquiry.update({ where: { id }, data: patch });
    return NextResponse.json({ success: true, enquiry });
  } catch {
    return NextResponse.json({ message: "Bulk enquiry not found" }, { status: 404 });
  }
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ message: "Enquiry id is required" }, { status: 400 });
  }

  try {
    await prisma.bulkEnquiry.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Bulk enquiry not found" }, { status: 404 });
  }
}
