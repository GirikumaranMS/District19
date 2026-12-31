import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { serializeWishlist } from "@/lib/db/cart-wishlist-serialize";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
    const user = supabaseUser ?? (await getActiveSessionUser(req).catch(() => null));
    if (!user) {
      return NextResponse.json({ message: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const productIds: string[] = Array.isArray(body?.productIds)
      ? body.productIds.map((x: unknown) => String(x || "")).filter(Boolean)
      : [];

    let wishlist = await prisma.wishlist.findUnique({ where: { userId: user.id } });
    if (!wishlist) {
      wishlist = await prisma.wishlist.create({ data: { userId: user.id } });
    }

    if (productIds.length > 0) {
      const validProducts = await prisma.product.findMany({
        where: { id: { in: productIds }, isPublished: true },
        select: { id: true },
      });

      if (validProducts.length > 0) {
        await prisma.wishlistItem.createMany({
          data: validProducts.map((p) => ({
            wishlistId: wishlist!.id,
            productId: p.id,
          })),
          skipDuplicates: true,
        });
      }
    }

    const updated = await prisma.wishlist.update({
      where: { id: wishlist.id },
      data: { mergedAt: new Date() },
      include: {
        items: {
          orderBy: { createdAt: "desc" },
          include: {
            product: {
              include: {
                category: true,
                images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ merged: true, items: serializeWishlist(updated) });
  } catch (err) {
    console.error("Wishlist merge failed:", err);
    return NextResponse.json({ merged: false, message: "Failed to merge wishlist" }, { status: 500 });
  }
}
