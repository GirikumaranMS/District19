import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";

export async function GET() {
  try {
    const variants = await prisma.productVariant.findMany({
      include: {
        product: { select: { id: true, name: true, sku: true, slug: true, isPublished: true } },
      },
      orderBy: [{ stock: "asc" }, { sku: "asc" }],
    });

    return NextResponse.json({ variants });
  } catch (error) {
    return NextResponse.json({ message: "Failed to fetch inventory" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const { variantId, stock } = await req.json();

    if (!variantId || stock === undefined) {
      return NextResponse.json({ message: "Variant ID and stock amount are required" }, { status: 400 });
    }

    const updated = await prisma.productVariant.update({
      where: { id: variantId },
      data: { stock: parseInt(stock) },
    });

    return NextResponse.json({ success: true, variant: updated });
  } catch (error: any) {
    return NextResponse.json({ message: error.message || "Failed to update stock" }, { status: 500 });
  }
}
