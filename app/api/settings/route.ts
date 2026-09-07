import { NextResponse } from "next/server";
import { getPublicStoreSettings } from "@/lib/db/settings-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getPublicStoreSettings();
    return NextResponse.json({
      success: true,
      settings,
    });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch store settings." },
      { status: 500 }
    );
  }
}

