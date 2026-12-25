import { prisma } from "../lib/db/prisma";

async function main() {
  const products = await prisma.product.findMany({
    include: {
      images: true,
      variants: true,
      category: true,
    },
  });
  console.log(`Total products: ${products.length}`);
  for (const p of products) {
    console.log(`- ${p.name} (slug: ${p.slug}, price: ₹${p.price}, compareAtPrice: ₹${p.compareAtPrice}, images: ${p.images.length}, variants: ${p.variants.length})`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
