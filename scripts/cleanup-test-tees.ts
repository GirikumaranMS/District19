import { PrismaClient } from "@prisma/client";

async function main() {
  const isDryRun = process.argv.includes("--dry-run");
  const prisma = new PrismaClient();

  try {
    const testProducts = await prisma.product.findMany({
      where: {
        OR: [
          { sku: { startsWith: "TEST-" } },
          { name: { startsWith: "[TEST]" } },
        ],
      },
      include: {
        variants: { select: { id: true, sku: true } },
        _count: { select: { cartItems: true, wishlistItems: true, orderItems: true } },
      },
    });

    if (testProducts.length === 0) {
      console.log(JSON.stringify({ dryRun: isDryRun, matchedProducts: 0, removed: 0 }));
      return;
    }

    if (isDryRun) {
      console.log(
        JSON.stringify(
          {
            dryRun: true,
            matchedProducts: testProducts.length,
            products: testProducts.map((p) => ({
              id: p.id,
              sku: p.sku,
              name: p.name,
              variants: p.variants.length,
              cartItemsToDelete: p._count.cartItems,
              wishlistItemsToDelete: p._count.wishlistItems,
              orderItemsToUnlink: p._count.orderItems,
            })),
          },
          null,
          2
        )
      );
      return;
    }

    const productIds = testProducts.map((p) => p.id);
    const variantIds = testProducts.flatMap((p) => p.variants.map((v) => v.id));

    await prisma.$transaction(async (tx) => {
      // Remove active cart & wishlist references to test products
      await tx.cartItem.deleteMany({
        where: {
          OR: [
            { productId: { in: productIds } },
            ...(variantIds.length > 0 ? [{ variantId: { in: variantIds } }] : []),
          ],
        },
      });
      await tx.wishlistItem.deleteMany({
        where: { productId: { in: productIds } },
      });

      // Preserve OrderItem historical order snapshots while detaching FK links
      await tx.orderItem.updateMany({
        where: {
          OR: [
            { productId: { in: productIds } },
            ...(variantIds.length > 0 ? [{ variantId: { in: variantIds } }] : []),
          ],
        },
        data: { productId: null, variantId: null },
      });

      await tx.product.deleteMany({
        where: { id: { in: productIds } },
      });
    });

    console.log(
      JSON.stringify({
        dryRun: false,
        removedProducts: productIds.length,
        skus: testProducts.map((p) => p.sku),
      })
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Failed cleaning up test tees:", err);
  process.exit(1);
});
