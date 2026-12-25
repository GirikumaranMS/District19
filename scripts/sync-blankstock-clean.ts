import prisma from "../lib/db/prisma";

async function main() {
  console.log("Cleaning legacy blank stock colors...");
  const del = await prisma.blankStock.deleteMany({
    where: {
      colorName: { in: ["Obsidian Black", "Vintage Off-White"] },
    },
  });
  console.log(`Deleted ${del.count} legacy color records.`);

  const blanks = await prisma.blankStock.findMany({
    select: { garmentSlug: true, garmentName: true, colorName: true, size: true },
  });

  const garments = Array.from(new Set(blanks.map((b) => b.garmentSlug)));
  console.log(`Found ${garments.length} garments in BlankStock:`);
  for (const g of garments) {
    const colors = Array.from(new Set(blanks.filter((b) => b.garmentSlug === g).map((b) => b.colorName)));
    console.log(`- ${g}: ${colors.join(", ")}`);
  }

  await prisma.$disconnect();
  process.exit(0);
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
