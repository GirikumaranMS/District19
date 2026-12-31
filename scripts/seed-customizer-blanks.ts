import { PrismaClient } from "@prisma/client";
import { GARMENT_LIST } from "../config/garments";
import { PRESET_COLORS } from "../lib/customizer/colors";
import { EXISTING_CATALOG_SEED_SIZES } from "../config/sizes";

const prisma = new PrismaClient();
const SIZES = EXISTING_CATALOG_SEED_SIZES;
const UNIT_COST_BY_GARMENT: Record<string, number> = {
  "oversized-tee": 200,
  "regular-tee": 180,
  "oversized-hoodie": 380,
  "oversized-sweatshirt": 320,
};

async function main() {
  const args = new Set(process.argv.slice(2));
  const apply = args.has("--apply");
  const allowProduction = args.has("--allow-production");
  const isProduction = process.env.NODE_ENV === "production";

  if (isProduction && apply && !allowProduction) {
    throw new Error("Production write blocked. Re-run with --allow-production only after explicit approval.");
  }

  const rows = GARMENT_LIST.flatMap((garment) =>
    garment.fabricWeights
      .filter((weight) => weight.enabled)
      .flatMap((weight) =>
        PRESET_COLORS.flatMap((color) =>
          SIZES.map((size) => ({
            garmentName: garment.name,
            garmentSlug: garment.slug,
            colorName: color.name,
            colorHex: color.hex,
            size,
            gsm: weight.gsm,
            // Catalog records are created unavailable until real stock is received.
            onHand: 0,
            reserved: 0,
            available: 0,
            costPerUnit: UNIT_COST_BY_GARMENT[garment.slug] ?? 280,
          }))
        )
      )
  );

  const existing = await prisma.blankStock.findMany({
    select: { garmentSlug: true, colorName: true, size: true, gsm: true },
  });
  const existingKeys = new Set(
    existing.map((row) => `${row.garmentSlug}\u0000${row.colorName}\u0000${row.size}\u0000${row.gsm}`)
  );
  const missingRows = rows.filter(
    (row) => !existingKeys.has(`${row.garmentSlug}\u0000${row.colorName}\u0000${row.size}\u0000${row.gsm}`)
  );

  console.log(
    JSON.stringify({
      mode: apply ? "apply" : "dry-run",
      garments: GARMENT_LIST.map(({ slug, name, basePrice }) => ({ slug, name, basePrice })),
      colors: PRESET_COLORS.map(({ name }) => name),
      sizes: SIZES,
      currentRows: existing.length,
      newZeroStockRows: missingRows.length,
      existingRowsWillBeChanged: false,
    })
  );

  if (!apply) {
    console.log("Dry run only. Pass --apply to insert missing zero-stock catalog rows.");
    return;
  }

  const result = await prisma.blankStock.createMany({ data: missingRows, skipDuplicates: true });
  console.log(`Inserted ${result.count} missing zero-stock blank catalog rows; existing rows were left unchanged.`);
}

main()
  .catch((error) => {
    console.error("Customizer blank catalog seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
