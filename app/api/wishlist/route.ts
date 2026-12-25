import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import {
  getOrCreateUserWishlist,
  serializeWishlist,
} from "@/lib/db/cart-wishlist-serialize";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getActiveSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Authentication required" }, { status: 401 });
  }
  const wishlist = await getOrCreateUserWishlist(user.id);
  return NextResponse.json({ items: serializeWishlist(wishlist) });
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const user = await getActiveSessionUser(req);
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
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const user = await getActiveSessionUser(req);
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
}
