import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireManagerAccess } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";

const createMediaSchema = z.object({
  name: z.string().trim().min(1).max(160),
  url: z.string().trim().min(1).max(1000),
  category: z.enum(["products", "hero", "banners", "collections", "custom"]).default("products"),
  altText: z.string().trim().max(300).optional().nullable(),
  tags: z.string().trim().max(400).optional().default(""),
  fileType: z.string().trim().max(80).optional().default("image/jpeg"),
  fileSize: z.coerce.number().int().min(0).optional().default(0),
});

export async function GET(req: Request) {
  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");
    const items = await prisma.mediaItem.findMany({
      where: category && category !== "ALL" ? { category } : undefined,
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({ success: true, items });
  } catch (error) {
    console.error("Failed to fetch media items:", error);
    return NextResponse.json({ message: "Failed to fetch media library" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const parsed = createMediaSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid media payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const item = await prisma.mediaItem.create({
      data: {
        name: d.name,
        url: d.url,
        category: d.category,
        altText: d.altText || null,
        tags: d.tags,
        fileType: d.fileType,
        fileSize: d.fileSize,
      },
    });
    return NextResponse.json({ success: true, item });
  } catch (error) {
    console.error("Failed to create media item:", error);
    return NextResponse.json({ message: "Failed to register media item" }, { status: 500 });
  }
}
