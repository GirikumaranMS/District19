import { describe, it, expect, beforeAll, afterAll } from "vitest";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import prisma from "@/lib/db/prisma";
import { middleware } from "@/middleware";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import {
  getOrCreateUserWishlist,
  serializeWishlist,
} from "@/lib/db/cart-wishlist-serialize";
import { GET as wishlistGet, POST as wishlistPost, DELETE as wishlistDelete } from "@/app/api/wishlist/route";

describe("Wishlist Server Loading, Redirects & Empty/Orphan Handling", () => {
  const unique = Date.now();
  const email = `wishlist-user-${unique}@district19.in`;
  let user: any;
  let pubProduct: any;
  let unpubProduct: any;
  let cookieHeader = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash("WishlistPass#2026!", 10);
    user = await prisma.user.create({
      data: {
        name: "Wishlist Tester",
        email,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });

    const session = await createAuthenticatedSession({ user });
    cookieHeader = `d19_token=${session.token}`;

    pubProduct = await prisma.product.create({
      data: {
        name: "Wishlist Published Tee",
        slug: `wl-pub-${unique}`,
        sku: `WL-PUB-${unique}`,
        description: "Published tee for wishlist",
        price: 1199,
        isPublished: true,
      },
    });

    unpubProduct = await prisma.product.create({
      data: {
        name: "Wishlist Unpublished Tee",
        slug: `wl-unpub-${unique}`,
        sku: `WL-UNPUB-${unique}`,
        description: "Unpublished tee for wishlist",
        price: 999,
        isPublished: false,
      },
    });
  });

  afterAll(async () => {
    if (user?.id) {
      await prisma.wishlist.deleteMany({ where: { userId: user.id } });
      await prisma.session.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
    }
    const pids = [pubProduct?.id, unpubProduct?.id].filter(Boolean);
    if (pids.length > 0) {
      await prisma.product.deleteMany({ where: { id: { in: pids } } });
    }
  });

  it("redirects logged-out visitors from /wishlist to /login?redirect=%2Fwishlist and rejects unauthenticated API calls", async () => {
    const mwRes = await middleware(
      new NextRequest("http://localhost:3000/wishlist", {
        headers: { host: "localhost:3000" },
      })
    );
    expect(mwRes.status).toBe(307);
    expect(mwRes.headers.get("location")).toContain("/login?redirect=%2Fwishlist");

    const apiRes = await wishlistGet(new Request("http://localhost:3000/api/wishlist"));
    expect(apiRes.status).toBe(401);
  });

  it("handles empty wishlist, filters unpublished/deleted products, and toggles/clears cleanly", async () => {
    // 1. Empty wishlist initially
    const emptyRes = await wishlistGet(
      new Request("http://localhost:3000/api/wishlist", {
        headers: { cookie: cookieHeader },
      })
    );
    expect(emptyRes.status).toBe(200);
    expect((await emptyRes.json()).items).toEqual([]);

    // 2. Add published item via POST
    const addRes = await wishlistPost(
      new Request("http://localhost:3000/api/wishlist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
          cookie: cookieHeader,
        },
        body: JSON.stringify({ productId: pubProduct.id, mode: "add" }),
      })
    );
    expect(addRes.status).toBe(200);
    const afterAdd = await addRes.json();
    expect(afterAdd.items).toHaveLength(1);
    expect(afterAdd.items[0].productId).toBe(pubProduct.id);

    // 3. Inject an unpublished item row and simulate null product relation in serializeWishlist
    const wl = await getOrCreateUserWishlist(user.id);
    await prisma.wishlistItem.create({
      data: { wishlistId: wl.id, productId: unpubProduct.id },
    });
    const refreshedWl = await getOrCreateUserWishlist(user.id);
    const serialized = serializeWishlist({
      ...refreshedWl,
      items: [
        ...refreshedWl.items,
        { id: "orphan", wishlistId: wl.id, productId: "deleted", createdAt: new Date(), product: null } as any,
      ],
    });
    expect(serialized).toHaveLength(1);
    expect(serialized[0].productId).toBe(pubProduct.id);
    // Ensure plain JSON serialization (no Date objects or functions)
    expect(JSON.parse(JSON.stringify(serialized))).toEqual(serialized);

    // 4. Delete all items cleanly
    const delRes = await wishlistDelete(
      new Request("http://localhost:3000/api/wishlist", {
        method: "DELETE",
        headers: {
          origin: "http://localhost:3000",
          cookie: cookieHeader,
        },
      })
    );
    expect(delRes.status).toBe(200);
    expect((await delRes.json()).items).toEqual([]);
  });
});
