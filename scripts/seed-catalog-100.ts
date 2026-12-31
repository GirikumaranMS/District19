import { PrismaClient } from "@prisma/client";

const BASE_SIZES = ["S", "M", "L", "XL", "XXL"] as const;

const MOTIFS = [
  { key: "crest", title: "Lab Crest Coordinates", category: "minimal-tees", gsm: 240, fit: "Oversized Boxy Fit", basePrice: 1199, tags: "minimal,crest,oversized,cotton" },
  { key: "monolith", title: "Brutalist Monolith Grid", category: "oversized", gsm: 260, fit: "Oversized Dropped-Shoulder Fit", basePrice: 1499, tags: "oversized,monolith,heavyweight,streetwear" },
  { key: "acoustic", title: "Acoustic Wave Ring", category: "graphic-tees", gsm: 240, fit: "Relaxed Boxy Fit", basePrice: 1299, tags: "graphic,wave,streetwear" },
  { key: "numeral19", title: "Archival Numeral 19", category: "limited-drops", gsm: 280, fit: "Heavyweight Boxy Fit", basePrice: 1699, tags: "limited,numeral,heavyweight,oversized" },
  { key: "isometric", title: "Isometric Block Studio", category: "graphic-tees", gsm: 240, fit: "Oversized Streetwear Fit", basePrice: 1349, tags: "graphic,geometric,isometric" },
  { key: "spec", title: "Industrial Spec Stripe", category: "oversized", gsm: 260, fit: "Oversized Dropped-Shoulder Fit", basePrice: 1449, tags: "oversized,industrial,spec,heavyweight" },
  { key: "topo", title: "Topographic Contour Utility", category: "graphic-tees", gsm: 250, fit: "Relaxed Utility Fit", basePrice: 1399, tags: "graphic,topographic,utility" },
  { key: "horizon", title: "Madras Radial Horizon", category: "limited-drops", gsm: 260, fit: "Oversized Boxy Fit", basePrice: 1599, tags: "limited,horizon,madras,graphic" },
  { key: "stamp", title: "Minimal Box Stamp", category: "minimal-tees", gsm: 220, fit: "Regular Streetwear Fit", basePrice: 999, tags: "minimal,stamp,everyday" },
  { key: "vol04", title: "Capsule Vol. 04 Emblem", category: "limited-drops", gsm: 280, fit: "Heavyweight Oversized Fit", basePrice: 1799, tags: "limited,capsule,heavyweight" },
  { key: "radar", title: "Crosshair Radar Archive", category: "graphic-tees", gsm: 240, fit: "Oversized Boxy Fit", basePrice: 1299, tags: "graphic,radar,archive" },
  { key: "column", title: "Vertical Editorial Column", category: "minimal-tees", gsm: 240, fit: "Oversized Relaxed Fit", basePrice: 1149, tags: "minimal,editorial,typography" },
] as const;

const COLORS = [
  { name: "Obsidian Black", hex: "#18181B", short: "obsidian-black", delta: 0 },
  { name: "Chalk White", hex: "#EAE6DE", short: "chalk-white", delta: 0 },
  { name: "Washed Olive", hex: "#404A3A", short: "washed-olive", delta: 50 },
  { name: "Concrete Grey", hex: "#62666C", short: "concrete-grey", delta: 0 },
  { name: "Charcoal Slate", hex: "#282B31", short: "charcoal-slate", delta: 50 },
  { name: "Bone Sand", hex: "#DAD1BF", short: "bone-sand", delta: 50 },
  { name: "Rust Clay", hex: "#78382A", short: "rust-clay", delta: 100 },
  { name: "Midnight Navy", hex: "#192236", short: "midnight-navy", delta: 50 },
  { name: "Deep Espresso", hex: "#322622", short: "deep-espresso", delta: 100 },
] as const;

async function main() {
  const isDryRun = process.argv.includes("--dry-run");
  const prisma = new PrismaClient();

  try {
    const categories = await prisma.category.findMany({ select: { id: true, slug: true } });
    const catBySlug = new Map(categories.map((c) => [c.slug, c.id]));

    let index = 0;
    const rows: Array<{
      num: string;
      sku: string;
      slug: string;
      name: string;
      price: number;
      compareAtPrice: number | null;
      gsm: number;
      fit: string;
      categorySlug: string;
      categoryId: string | null;
      colorName: string;
      colorHex: string;
      imageUrl: string;
      tags: string;
      isFeatured: boolean;
      isNew: boolean;
      isBestSeller: boolean;
      isLimitedDrop: boolean;
      description: string;
      sizes: string[];
    }> = [];

    for (let m = 0; m < MOTIFS.length; m++) {
      const motif = MOTIFS[m];
      for (let c = 0; c < COLORS.length; c++) {
        index++;
        const color = COLORS[c];
        const num = String(index).padStart(3, "0");
        const sku = `D19-CAT-${num}`;
        const slug = `d19-${motif.key}-${color.short}-${num}`;
        const price = motif.basePrice + color.delta;
        const hasDiscount = index % 3 === 0;
        const compareAtPrice = hasDiscount ? price + 300 : null;
        const isLimitedDrop = motif.category === "limited-drops" || index % 7 === 0;
        const isNew = index % 4 === 0;
        const isBestSeller = index % 5 === 0;
        const isFeatured = index <= 12 || index % 9 === 0;
        const sizes =
          motif.gsm >= 260 ? ["XS", ...BASE_SIZES, "3XL"] : [...BASE_SIZES];

        rows.push({
          num,
          sku,
          slug,
          name: `${motif.title} ${motif.gsm} GSM Tee — ${color.name}`,
          price,
          compareAtPrice,
          gsm: motif.gsm,
          fit: motif.fit,
          categorySlug: motif.category,
          categoryId: catBySlug.get(motif.category) ?? null,
          colorName: color.name,
          colorHex: color.hex,
          imageUrl: `/images/catalog/d19-cat-${num}.webp`,
          tags: `${motif.tags},${color.short}`,
          isFeatured,
          isNew,
          isBestSeller,
          isLimitedDrop,
          description: `${motif.title} printed with crisp water-based inks on ${motif.gsm} GSM 100% combed cotton in ${color.name}. Cut in a ${motif.fit.toLowerCase()} with a dense ribbed neckline and reinforced shoulder seams.`,
          sizes,
        });
      }
    }

    if (isDryRun) {
      console.log(
        JSON.stringify(
          {
            dryRun: true,
            totalToUpsert: rows.length,
            sampleFirstThree: rows.slice(0, 3),
            sampleLast: rows[rows.length - 1],
          },
          null,
          2
        )
      );
      return;
    }

    // Batch concurrency modestly so remote Supabase connection pool stays healthy
    const BATCH = 3;
    let processed = 0;
    for (let i = 0; i < rows.length; i += BATCH) {
      const slice = rows.slice(i, i + BATCH);
      await Promise.all(
        slice.map(async (row) => {
          const product = await prisma.product.upsert({
            where: { sku: row.sku },
            create: {
              name: row.name,
              slug: row.slug,
              sku: row.sku,
              description: row.description,
              shortDescription: `${row.gsm} GSM Combed Cotton • ${row.fit}`,
              material: `100% Combed Cotton (${row.gsm} GSM)`,
              fit: row.fit,
              price: row.price,
              compareAtPrice: row.compareAtPrice,
              isPublished: true,
              isFeatured: row.isFeatured,
              isNew: row.isNew,
              isBestSeller: row.isBestSeller,
              isLimitedDrop: row.isLimitedDrop,
              productType: "READY_STOCK",
              tags: row.tags,
              categoryId: row.categoryId,
            },
            update: {
              name: row.name,
              slug: row.slug,
              description: row.description,
              shortDescription: `${row.gsm} GSM Combed Cotton • ${row.fit}`,
              material: `100% Combed Cotton (${row.gsm} GSM)`,
              fit: row.fit,
              price: row.price,
              compareAtPrice: row.compareAtPrice,
              isPublished: true,
              isFeatured: row.isFeatured,
              isNew: row.isNew,
              isBestSeller: row.isBestSeller,
              isLimitedDrop: row.isLimitedDrop,
              tags: row.tags,
              categoryId: row.categoryId,
            },
          });

          const primaryImg = await prisma.productImage.findFirst({
            where: { productId: product.id, isPrimary: true },
          });
          if (primaryImg) {
            await prisma.productImage.update({
              where: { id: primaryImg.id },
              data: { url: row.imageUrl, alt: row.name, viewType: "front" },
            });
          } else {
            await prisma.productImage.create({
              data: {
                productId: product.id,
                url: row.imageUrl,
                alt: row.name,
                viewType: "front",
                sortOrder: 0,
                isPrimary: true,
              },
            });
          }

          for (let sIdx = 0; sIdx < row.sizes.length; sIdx++) {
            const size = row.sizes[sIdx];
            const vSku = `${row.sku}-${size}`;
            const stock = 10 + ((Number(row.num) + sIdx * 3) % 25);
            await prisma.productVariant.upsert({
              where: { sku: vSku },
              create: {
                productId: product.id,
                sku: vSku,
                colorName: row.colorName,
                colorHex: row.colorHex,
                size,
                gsm: row.gsm,
                price: row.price,
                compareAtPrice: row.compareAtPrice,
                stock,
                reservedStock: 0,
                imageUrl: row.imageUrl,
                isActive: true,
              },
              update: {
                productId: product.id,
                colorName: row.colorName,
                colorHex: row.colorHex,
                size,
                gsm: row.gsm,
                price: row.price,
                compareAtPrice: row.compareAtPrice,
                stock,
                imageUrl: row.imageUrl,
                isActive: true,
              },
            });
          }
        })
      );
      processed += slice.length;
      if (processed % 24 === 0 || processed === rows.length) {
        console.log(`Seeded ${processed}/${rows.length} products...`);
      }
    }

    console.log(JSON.stringify({ dryRun: false, upsertedProducts: processed }));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Failed seeding 108 catalog tees:", err);
  process.exit(1);
});
