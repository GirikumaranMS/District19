import { PrismaClient } from "@prisma/client";

const SIZES = ["S", "M", "L", "XL", "XXL"] as const;

interface TestTeeSpec {
  name: string;
  slug: string;
  sku: string;
  categorySlug: string;
  colorName: string;
  colorHex: string;
  price: number;
  compareAtPrice?: number;
  gsm: number;
  fit: string;
  description: string;
  imageUrl: string;
  tags: string;
  isFeatured?: boolean;
  isNew?: boolean;
  isBestSeller?: boolean;
  stockBySize: Record<(typeof SIZES)[number], number>;
}

export const TEST_TEES: TestTeeSpec[] = [
  {
    name: "[TEST] Oversized Heavyweight Tee — Black",
    slug: "test-oversized-black-tee",
    sku: "TEST-OVRSZ-BLK",
    categorySlug: "oversized",
    colorName: "Obsidian Black",
    colorHex: "#111111",
    price: 1299,
    gsm: 260,
    fit: "Oversized / Dropped-Shoulder Boxy Fit",
    description:
      "[TEST] Heavyweight 260 GSM combed cotton oversized black tee with dropped shoulders and ribbed collar. Size M intentionally out of stock for storefront QA.",
    imageUrl: "/images/garments/clean-tee-card.png",
    tags: "test-fixture,oversized,black,heavyweight",
    isFeatured: true,
    isNew: true,
    stockBySize: { S: 12, M: 0, L: 18, XL: 10, XXL: 6 }, // One size (M) out of stock
  },
  {
    name: "[TEST] Classic Crewneck Tee — White",
    slug: "test-classic-white-tee",
    sku: "TEST-CLSC-WHT",
    categorySlug: "minimal-tees",
    colorName: "Chalk White",
    colorHex: "#F5F5F2",
    price: 999,
    compareAtPrice: 1299, // Discounted from ₹1,299 to ₹999
    gsm: 220,
    fit: "Regular Streetwear Fit",
    description:
      "[TEST] Classic 220 GSM chalk white crewneck tee featuring promotional markdown pricing from ₹1,299 to ₹999 for discount display and cart QA.",
    imageUrl: "/images/garments/ghost-tee-white-front.png",
    tags: "test-fixture,classic,white,discount",
    isBestSeller: true,
    stockBySize: { S: 15, M: 20, L: 25, XL: 14, XXL: 8 },
  },
  {
    name: "[TEST] District Archival Graphic Drop Tee — Charcoal",
    slug: "test-graphic-charcoal-tee",
    sku: "TEST-GRPH-CHR",
    categorySlug: "graphic-tees",
    colorName: "Charcoal",
    colorHex: "#262626",
    price: 1499,
    gsm: 240,
    fit: "Oversized Streetwear Fit",
    description:
      "[TEST] Heavyweight charcoal graphic drop tee with every size intentionally at 0 stock to verify sold-out badge and disabled add-to-cart handling.",
    imageUrl: "/images/products/card-rajini.jpg",
    tags: "test-fixture,graphic,charcoal,sold-out",
    stockBySize: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 }, // Fully sold out
  },
  {
    name: "[TEST] Acid Wash Vintage Streetwear Boxy Cotton Dropped-Shoulder Collector Edition Tee",
    slug: "test-acid-wash-long-name-tee",
    sku: "TEST-ACID-WSH",
    categorySlug: "oversized",
    colorName: "Washed Olive",
    colorHex: "#4A5340",
    price: 1399,
    gsm: 250,
    fit: "Oversized / Relaxed Boxy Fit",
    description:
      "[TEST] Extra-long product title edge-case tee in enzyme-washed 250 GSM jersey to verify card truncation, detail page wrapping, and checkout summary layout.",
    imageUrl: "/images/garments/clean-tee-green.png",
    tags: "test-fixture,acid-wash,oversized,long-title",
    isNew: true,
    stockBySize: { S: 8, M: 14, L: 16, XL: 9, XXL: 5 },
  },
  {
    name: "[TEST] Knit Pique Structured Collar Streetwear Polo — Bone",
    slug: "test-streetwear-polo-bone",
    sku: "TEST-POLO-BON",
    categorySlug: "minimal-tees",
    colorName: "Bone White",
    colorHex: "#EAE6DC",
    price: 1599,
    gsm: 260,
    fit: "Relaxed Boxy Polo Fit",
    description:
      "[TEST] Heavyweight knit pique streetwear polo with structured collar and clean placket for multi-silhouette catalog filtering QA.",
    imageUrl: "/images/tee-boxy/front.webp",
    tags: "test-fixture,polo,minimal,heavyweight",
    stockBySize: { S: 10, M: 12, L: 15, XL: 11, XXL: 7 },
  },
];

async function main() {
  const isDryRun = process.argv.includes("--dry-run");
  const prisma = new PrismaClient();

  try {
    const categories = await prisma.category.findMany({
      select: { id: true, slug: true },
    });
    const categoryBySlug = new Map(categories.map((c) => [c.slug, c.id]));

    if (isDryRun) {
      const preview = TEST_TEES.map((t) => ({
        name: t.name,
        slug: t.slug,
        sku: t.sku,
        categorySlug: t.categorySlug,
        resolvedCategoryId: categoryBySlug.get(t.categorySlug) ?? null,
        isPublished: true,
        priceInr: t.price,
        compareAtPriceInr: t.compareAtPrice ?? null,
        imageUrl: t.imageUrl,
        variants: SIZES.map((size) => ({
          sku: `${t.sku}-${size}`,
          size,
          colorName: t.colorName,
          stock: t.stockBySize[size],
        })),
      }));
      console.log(JSON.stringify({ dryRun: true, productsToUpsert: preview.length, preview }, null, 2));
      return;
    }

    let createdOrUpdated = 0;
    for (const spec of TEST_TEES) {
      const categoryId = categoryBySlug.get(spec.categorySlug) ?? null;
      const product = await prisma.product.upsert({
        where: { sku: spec.sku },
        create: {
          name: spec.name,
          slug: spec.slug,
          sku: spec.sku,
          description: spec.description,
          shortDescription: `${spec.gsm} GSM • ${spec.fit}`,
          material: `100% Combed Cotton (${spec.gsm} GSM)`,
          fit: spec.fit,
          price: spec.price,
          compareAtPrice: spec.compareAtPrice ?? null,
          isPublished: true,
          isFeatured: Boolean(spec.isFeatured),
          isNew: Boolean(spec.isNew),
          isBestSeller: Boolean(spec.isBestSeller),
          productType: "READY_STOCK",
          tags: spec.tags,
          categoryId,
        },
        update: {
          name: spec.name,
          slug: spec.slug,
          description: spec.description,
          shortDescription: `${spec.gsm} GSM • ${spec.fit}`,
          material: `100% Combed Cotton (${spec.gsm} GSM)`,
          fit: spec.fit,
          price: spec.price,
          compareAtPrice: spec.compareAtPrice ?? null,
          isPublished: true,
          isFeatured: Boolean(spec.isFeatured),
          isNew: Boolean(spec.isNew),
          isBestSeller: Boolean(spec.isBestSeller),
          tags: spec.tags,
          categoryId,
        },
      });

      const existingImage = await prisma.productImage.findFirst({
        where: { productId: product.id, isPrimary: true },
      });
      if (existingImage) {
        await prisma.productImage.update({
          where: { id: existingImage.id },
          data: { url: spec.imageUrl, alt: spec.name, viewType: "front" },
        });
      } else {
        await prisma.productImage.create({
          data: {
            productId: product.id,
            url: spec.imageUrl,
            alt: spec.name,
            viewType: "front",
            sortOrder: 0,
            isPrimary: true,
          },
        });
      }

      for (const size of SIZES) {
        const variantSku = `${spec.sku}-${size}`;
        await prisma.productVariant.upsert({
          where: { sku: variantSku },
          create: {
            productId: product.id,
            sku: variantSku,
            colorName: spec.colorName,
            colorHex: spec.colorHex,
            size,
            gsm: spec.gsm,
            price: spec.price,
            compareAtPrice: spec.compareAtPrice ?? null,
            stock: spec.stockBySize[size],
            reservedStock: 0,
            imageUrl: spec.imageUrl,
            isActive: true,
          },
          update: {
            productId: product.id,
            colorName: spec.colorName,
            colorHex: spec.colorHex,
            size,
            gsm: spec.gsm,
            price: spec.price,
            compareAtPrice: spec.compareAtPrice ?? null,
            stock: spec.stockBySize[size],
            imageUrl: spec.imageUrl,
            isActive: true,
          },
        });
      }

      createdOrUpdated++;
    }

    console.log(
      JSON.stringify({
        dryRun: false,
        upsertedProducts: createdOrUpdated,
        skus: TEST_TEES.map((t) => t.sku),
      })
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Failed seeding test tees:", err);
  process.exit(1);
});
