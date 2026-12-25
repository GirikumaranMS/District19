import fs from "fs";
import path from "path";
import prisma from "../lib/db/prisma.js";

const RETENTION_HOURS = 24;

async function run() {
  const uploadsDir = path.join(process.cwd(), "public", "uploads", "custom-artwork");
  if (!fs.existsSync(uploadsDir)) {
    console.log("No custom-artwork directory found. Skipping cleanup.");
    return;
  }

  const files = fs.readdirSync(uploadsDir);
  const now = Date.now();
  const maxAgeMs = RETENTION_HOURS * 60 * 60 * 1000;

  console.log(`Inspecting ${files.length} custom artwork uploads in ${uploadsDir}...`);

  let deletedCount = 0;
  let freedBytes = 0;

  for (const file of files) {
    const filePath = path.join(uploadsDir, file);
    try {
      const stats = fs.statSync(filePath);
      const fileAgeMs = now - stats.mtimeMs;

      // Only check files older than retention threshold
      if (fileAgeMs > maxAgeMs) {
        // Query database to see if attached to any OrderItem
        const fileUrl = `/uploads/custom-artwork/${file}`;
        const attachedItem = await prisma.orderItem.findFirst({
          where: {
            customArtworkUrl: { contains: file },
          },
        });

        if (!attachedItem) {
          freedBytes += stats.size;
          fs.unlinkSync(filePath);
          deletedCount++;
          console.log(`[CLEANUP] Deleted orphaned artwork: ${file} (${Math.round(stats.size / 1024)} KB)`);
        }
      }
    } catch (err) {
      console.error(`Error processing file ${file}:`, err);
    }
  }

  console.log(`Cleanup complete: removed ${deletedCount} orphaned uploads, freed ${(freedBytes / (1024 * 1024)).toFixed(2)} MB.`);
  await prisma.$disconnect();
}

run().catch((err) => {
  console.error("Cleanup error:", err);
  process.exit(1);
});
