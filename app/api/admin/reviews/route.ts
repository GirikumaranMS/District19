import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { invalidateCatalogCaches } from "@/lib/cache/redis";

const moderateReviewSchema = z.object({
  id: z.string().min(1),
  isApproved: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  adminReply: z.string().trim().max(1500).optional().nullable(),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const reviews = await prisma.review.findMany({
      orderBy: { createdAt: "desc" },
      include: { product: { select: { name: true, slug: true } }, images: true },
      take: 150,
    });
    return NextResponse.json({ success: true, reviews });
  } catch (error) {
    console.error("Failed to fetch admin reviews:", error);
    return NextResponse.json({ message: "Failed to fetch reviews" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = moderateReviewSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid review moderation payload" }, { status: 400 });
  }

  try {
    const { id, isApproved, isFeatured, adminReply } = parsed.data;
    const review = await prisma.review.update({
      where: { id },
      data: {
        ...(isApproved !== undefined ? { isApproved } : {}),
        ...(isFeatured !== undefined ? { isFeatured } : {}),
        ...(adminReply !== undefined ? { adminReply } : {}),
      },
    });
    await invalidateCatalogCaches();
    return NextResponse.json({ success: true, review });
  } catch {
    return NextResponse.json({ message: "Review not found" }, { status: 404 });
  }
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ message: "Review id is required" }, { status: 400 });

  try {
    await prisma.review.delete({ where: { id } });
    await invalidateCatalogCaches();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Review not found" }, { status: 404 });
  }
}
