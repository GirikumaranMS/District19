import { prisma } from "../lib/db/prisma";

async function main() {
  console.log("Cleaning up BlankStock table...");

  // Delete all legacy demo garments
  const deleted = await prisma.blankStock.deleteMany({
    where: {
      garmentSlug: {
        notIn: ["oversized-tee", "oversized-hoodie", "oversized-sweatshirt"],
      },
    },
  });
  console.log(`Deleted ${deleted.count} legacy blank stock records.`);

  // Verify remaining garments
  const remaining = await prisma.blankStock.findMany({
    select: { garmentSlug: true, garmentName: true },
    distinct: ["garmentSlug"],
  });
  console.log("Remaining garments in BlankStock:");
  remaining.forEach((r) => console.log(`- ${r.garmentName} (${r.garmentSlug})`));

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
