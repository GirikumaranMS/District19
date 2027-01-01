import { NextResponse } from "next/server";
import { getCachedCategoriesList } from "@/lib/cache/catalog-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { value: categories, source } = await getCachedCategoriesList();
    return NextResponse.json(
      { categories },
      {
        headers: {
          "X-Cache": source === "redis" ? "HIT" : "MISS",
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch {
    return NextResponse.json({ message: "Failed to fetch categories" }, { status: 500 });
  }
}
