import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import {
  getOrCreateUserWishlist,
  serializeWishlist,
} from "@/lib/db/cart-wishlist-serialize";

export const dynamic = "force-dynamic";

async function resolveWishlistUser(req: Request) {
  const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
  return supabaseUser ?? (await getActiveSessionUser(req).catch(() => null));
}

export async function GET(req: Request) {
  try {
    const user = await resolveWishlistUser(req);
    if (!user) {
      return NextResponse.json(
        { message: "Authentication required" },
        { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate, private" } }
      );
    }
    const wishlist = await getOrCreateUserWishlist(user.id);
    return NextResponse.json(
      { items: serializeWishlist(wishlist) },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate, private" } }
    );
  } catch (err) {
    console.error("[api/wishlist] GET error:", err);
    return NextResponse.json({ message: "Failed to load wishlist" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const user = await resolveWishlistUser(req);
    if (!user) {
      return NextResponse.json({ message: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const productId = String(body?.productId || "");
    const mode = body?.mode === "add" ? "add" : "toggle";
    if (!productId) {
      return NextResponse.json({ message: "productId is required" }, { status: 400 });
    }

    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product || !product.isPublished) {
      return NextResponse.json({ message: "Product not found" }, { status: 404 });
    }

    const wishlist = await getOrCreateUserWishlist(user.id);
    const existing = await prisma.wishlistItem.findUnique({
      where: { wishlistId_productId: { wishlistId: wishlist.id, productId } },
    });

    let added = true;
    if (existing && mode === "toggle") {
      await prisma.wishlistItem.delete({ where: { id: existing.id } });
      added = false;
    } else if (!existing) {
      await prisma.wishlistItem.create({
        data: { wishlistId: wishlist.id, productId },
      });
      added = true;
    }

    const refreshed = await getOrCreateUserWishlist(user.id);
    return NextResponse.json({ added, items: serializeWishlist(refreshed) });
  } catch (err) {
    console.error("[api/wishlist] POST error:", err);
    return NextResponse.json({ message: "Failed to update wishlist" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const user = await resolveWishlistUser(req);
    if (!user) {
      return NextResponse.json({ message: "Authentication required" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId");
    const wishlist = await getOrCreateUserWishlist(user.id);

    if (productId) {
      await prisma.wishlistItem.deleteMany({
        where: { wishlistId: wishlist.id, productId },
      });
    } else {
      await prisma.wishlistItem.deleteMany({
        where: { wishlistId: wishlist.id },
      });
    }

    const refreshed = await getOrCreateUserWishlist(user.id);
    return NextResponse.json({ items: serializeWishlist(refreshed) });
  } catch (err) {
    console.error("[api/wishlist] DELETE error:", err);
    return NextResponse.json({ message: "Failed to clear wishlist" }, { status: 500 });
  }
}
