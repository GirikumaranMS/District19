import { NextResponse } from "next/server";
import { getActiveLookbook } from "@/lib/cms/content-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const items = await getActiveLookbook();
    return NextResponse.json(
      { success: true, items },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
    );
  } catch (error) {
    console.error("Failed to fetch lookbook items:", error);
    return NextResponse.json({ success: false, items: [] }, { status: 500 });
  }
}
