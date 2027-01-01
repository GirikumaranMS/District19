import { NextResponse } from "next/server";
import {
  getCachedProductBySlug,
  getCachedRelatedProducts,
} from "@/lib/cache/catalog-cache";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const { slug } = params;
    const { value: product, source } = await getCachedProductBySlug(slug);

    if (!product || !product.isPublished) {
      return NextResponse.json({ message: "Product not found" }, { status: 404 });
    }

    const { value: relatedProducts } = await getCachedRelatedProducts({
      id: product.id,
      categoryId: product.categoryId,
      collectionId: product.collectionId,
    });

    return NextResponse.json(
      { product, relatedProducts },
      {
        headers: {
          "X-Cache": source === "redis" ? "HIT" : "MISS",
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error: any) {
    console.error("Error fetching product detail:", error);
    return NextResponse.json({ message: "Failed to fetch product" }, { status: 500 });
  }
}
