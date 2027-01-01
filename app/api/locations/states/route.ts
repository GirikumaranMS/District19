import { NextResponse } from "next/server";
import { getActiveIndiaStates } from "@/lib/shipping/location-rates";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const states = await getActiveIndiaStates();
    return NextResponse.json(
      { success: true, states },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
    );
  } catch (err) {
    console.error("[api/locations/states] Error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to load states." },
      { status: 500 }
    );
  }
}
