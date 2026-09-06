import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";

export async function GET() {
  try {
    const collections = await prisma.collection.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        _count: { select: { products: { where: { isPublished: true } } } },
      },
    });

    return NextResponse.json({ collections });
  } catch (error) {
    return NextResponse.json({ message: "Failed to fetch collections" }, { status: 500 });
  }
}
