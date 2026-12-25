import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import prisma from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

const RETENTION_HOURS = 24;

async function performCleanup() {
  const targetDirs = [
    path.join(process.cwd(), "storage", "uploads", "custom-artwork"),
    path.join(process.cwd(), "public", "uploads", "custom-artwork"),
  ];

  const now = Date.now();
  const maxAgeMs = RETENTION_HOURS * 60 * 60 * 1000;

  let totalDeleted = 0;
  let totalFreedBytes = 0;
  const deletedFiles: string[] = [];

  for (const dir of targetDirs) {
    if (!fs.existsSync(dir)) continue;

    const files = fs.readdirSync(dir);
    for (const file of files) {
      const filePath = path.join(dir, file);
      try {
        const stats = fs.statSync(filePath);
        const fileAgeMs = now - stats.mtimeMs;

        if (fileAgeMs > maxAgeMs) {
          // Check if attached to an active OrderItem
          const attachedItem = await prisma.orderItem.findFirst({
            where: {
              customArtworkUrl: { contains: file },
            },
          });

          if (!attachedItem) {
            totalFreedBytes += stats.size;
            fs.unlinkSync(filePath);
            totalDeleted++;
            deletedFiles.push(file);
          }
        }
      } catch (err) {
        console.error(`Error processing file ${file} during cleanup:`, err);
      }
    }
  }

  return {
    deletedCount: totalDeleted,
    freedBytes: totalFreedBytes,
    freedMb: Number((totalFreedBytes / (1024 * 1024)).toFixed(2)),
    deletedFiles,
  };
}

export async function GET() {
  return NextResponse.json(
    { success: false, message: "Method not allowed. Use POST with x-cron-secret." },
    { status: 405 }
  );
}

export async function POST(req: Request) {
  const configuredSecret = process.env.CRON_SECRET;
  if (!configuredSecret || configuredSecret.length < 16) {
    return NextResponse.json(
      { success: false, message: "CRON_SECRET is not configured on the server." },
      { status: 503 }
    );
  }

  const authHeader =
    req.headers.get("x-cron-secret") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    "";

  const expectedBuf = Buffer.from(configuredSecret, "utf8");
  const actualBuf = Buffer.from(authHeader, "utf8");
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return NextResponse.json({ success: false, message: "Unauthorized cron trigger." }, { status: 401 });
  }

  const result = await performCleanup();
  return NextResponse.json({ success: true, ...result });
}
