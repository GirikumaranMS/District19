import { NextResponse } from "next/server";
import { getPublicStoreSettings } from "@/lib/db/settings-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getPublicStoreSettings();
    return NextResponse.json(
      {
        success: true,
        settings,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch store settings." },
      { status: 500 }
    );
  }
}

