import { NextResponse } from "next/server";
import { getCachedSearchIndex } from "@/lib/cache/catalog-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { value: data, source } = await getCachedSearchIndex();
    return NextResponse.json(data, {
      headers: {
        "X-Cache": source === "redis" ? "HIT" : "MISS",
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    console.error("[search-index] Failed to build product search index:", error);
    return NextResponse.json({ message: "Failed to load search index" }, { status: 500 });
  }
}
