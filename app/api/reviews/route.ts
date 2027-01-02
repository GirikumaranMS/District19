import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { invalidateCatalogCaches } from "@/lib/cache/redis";

const createReviewSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().nullable(),
  comment: z.string().trim().min(3, "Comment is too short").max(2000),
  userName: z.string().trim().min(2).max(80).optional(),
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId");
    if (!productId) {
      return NextResponse.json({ message: "productId query param is required" }, { status: 400 });
    }

    const reviews = await prisma.review.findMany({
      where: { productId, isApproved: true },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      take: 50,
      include: { images: { select: { id: true, url: true } } },
    });

    return NextResponse.json({ success: true, reviews });
  } catch (error) {
    console.error("Failed to fetch reviews:", error);
    return NextResponse.json({ message: "Failed to fetch reviews" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireAuth(req, "CUSTOMER");
    if (auth.errorResponse) return auth.errorResponse;

    const ip = getClientIp(req);
    const rate = await checkEndpointRateLimit(`review:${auth.user.userId}:${ip}`, 5, 15);
    if (!rate.allowed) {
      return NextResponse.json(
        { message: "Too many review submissions. Please wait before submitting another." },
        { status: 429 }
      );
    }

    const parsed = createReviewSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid review payload" },
        { status: 400 }
      );
    }

    const { productId, rating, title, comment, userName } = parsed.data;
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, isPublished: true },
    });
    if (!product || !product.isPublished) {
      return NextResponse.json({ message: "Product not found" }, { status: 404 });
    }

    // Verify genuine purchase history against non-cancelled orders
    const verifiedOrderItem = await prisma.orderItem.findFirst({
      where: {
        productId,
        order: {
          userId: auth.user.userId,
          status: { not: "CANCELLED" },
        },
      },
      select: { id: true },
    });
    const isVerifiedPurchase = Boolean(verifiedOrderItem);

    const review = await prisma.review.create({
      data: {
        productId,
        userId: auth.user.userId,
        userName: userName || auth.user.name,
        userEmail: auth.user.email,
        rating,
        title: title || null,
        comment,
        isVerifiedPurchase,
        isApproved: isVerifiedPurchase,
      },
    });

    if (isVerifiedPurchase) {
      await invalidateCatalogCaches();
    }

    return NextResponse.json({
      success: true,
      review,
      pendingModeration: !isVerifiedPurchase,
    });
  } catch (error) {
    console.error("Failed to post review:", error);
    return NextResponse.json({ message: "Failed to submit review" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireAuth(req, "CUSTOMER");
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => ({}));
    const id = typeof body?.id === "string" ? body.id : "";
    if (!id) {
      return NextResponse.json({ message: "Review id is required" }, { status: 400 });
    }

    const existing = await prisma.review.findUnique({ where: { id } });
    if (!existing || existing.userId !== auth.user.userId) {
      return NextResponse.json({ message: "Review not found" }, { status: 404 });
    }

    const parsed = createReviewSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ message: "Invalid review update" }, { status: 400 });
    }

    const updated = await prisma.review.update({
      where: { id },
      data: {
        ...(parsed.data.rating !== undefined ? { rating: parsed.data.rating } : {}),
        ...(parsed.data.title !== undefined ? { title: parsed.data.title || null } : {}),
        ...(parsed.data.comment !== undefined ? { comment: parsed.data.comment } : {}),
      },
    });
    await invalidateCatalogCaches();
    return NextResponse.json({ success: true, review: updated });
  } catch {
    return NextResponse.json({ message: "Failed to update review" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireAuth(req, "CUSTOMER");
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ message: "Review id is required" }, { status: 400 });
    }

    const existing = await prisma.review.findUnique({ where: { id } });
    if (!existing || existing.userId !== auth.user.userId) {
      return NextResponse.json({ message: "Review not found" }, { status: 404 });
    }

    await prisma.review.delete({ where: { id } });
    await invalidateCatalogCaches();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Failed to delete review" }, { status: 500 });
  }
}
