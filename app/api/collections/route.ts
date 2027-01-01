import { NextResponse } from "next/server";
import { getCachedCollectionsList } from "@/lib/cache/catalog-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { value: collections, source } = await getCachedCollectionsList();
    return NextResponse.json(
      { collections },
      {
        headers: {
          "X-Cache": source === "redis" ? "HIT" : "MISS",
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch {
    return NextResponse.json({ message: "Failed to fetch collections" }, { status: 500 });
  }
}
