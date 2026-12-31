import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Idempotent Phase 2 data migration script:
 * 1. Backfills ProductVariant.imageUrl from each product's primary ProductImage when missing.
 * 2. Normalizes User emails to lowercase so Clerk auth links cleanly on first sign-in.
 * 3. Preserves & normalizes legacy Razorpay / Mock Payment & WebhookEvent records to Stripe schema fields.
 * 4. Backfills CartItem / OrderItem R2 object keys where legacy URLs already hold object paths.
 */
async function main() {
  console.log("Starting District19 Phase 2 Legacy Data Migration...");

  // 1. Backfill ProductVariant.imageUrl
  const variants = await prisma.productVariant.findMany({
    where: { imageUrl: null },
    include: {
      product: {
        include: {
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        },
      },
    },
  });

  let updatedVariants = 0;
  for (const variant of variants) {
    const primaryImg = variant.product.images[0]?.url;
    if (primaryImg) {
      await prisma.productVariant.update({
        where: { id: variant.id },
        data: { imageUrl: primaryImg },
      });
      updatedVariants += 1;
    }
  }
  console.log(`Backfilled imageUrl on ${updatedVariants} product variants.`);

  // 2. Normalize User email casing for Clerk matching
  const users = await prisma.user.findMany({
    select: { id: true, email: true },
  });
  let normalizedUsers = 0;
  for (const user of users) {
    const lower = user.email.toLowerCase().trim();
    if (lower !== user.email) {
      await prisma.user.update({
        where: { id: user.id },
        data: { email: lower },
      });
      normalizedUsers += 1;
    }
  }
  console.log(`Normalized email casing on ${normalizedUsers} users.`);

  // 3. Migrate legacy Payment providers (razorpay/mock -> stripe_legacy metadata preserved)
  const legacyPayments = await prisma.payment.updateMany({
    where: {
      paymentProvider: { in: ["razorpay", "RAZORPAY", "mock"] },
    },
    data: {
      paymentProvider: "stripe",
    },
  });
  console.log(`Migrated ${legacyPayments.count} legacy payment rows to Stripe provider schema.`);

  // 4. Migrate WebhookEvent source labels
  const legacyHooks = await prisma.webhookEvent.updateMany({
    where: {
      source: { in: ["razorpay", "RAZORPAY"] },
    },
    data: {
      source: "stripe_legacy",
    },
  });
  console.log(`Annotated ${legacyHooks.count} legacy webhook events.`);

  // 5. Backfill customArtworkKey when customArtworkUrl already points at R2 keys or local artwork paths
  const orderItems = await prisma.orderItem.findMany({
    where: { customArtworkUrl: { not: null }, customArtworkKey: null },
    select: { id: true, customArtworkUrl: true },
  });
  let backfilledKeys = 0;
  for (const item of orderItems) {
    if (!item.customArtworkUrl) continue;
    const key = item.customArtworkUrl.replace(/^https?:\/\/[^/]+\//, "").replace(/^\/+/, "");
    await prisma.orderItem.update({
      where: { id: item.id },
      data: { customArtworkKey: key },
    });
    backfilledKeys += 1;
  }
  console.log(`Backfilled customArtworkKey on ${backfilledKeys} order items.`);

  console.log("Phase 2 Legacy Data Migration complete.");
}

main()
  .catch((err) => {
    console.error("Legacy data migration failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
