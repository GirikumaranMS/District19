import { NextResponse } from "next/server";
import { getActiveDistrictsByState } from "@/lib/shipping/location-rates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const state = searchParams.get("stateId") || searchParams.get("state") || "";
    if (!state.trim()) {
      return NextResponse.json({ success: true, districts: [] });
    }
    const districts = await getActiveDistrictsByState(state);
    return NextResponse.json(
      { success: true, districts },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
    );
  } catch (err) {
    console.error("[api/locations/districts] Error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to load districts." },
      { status: 500 }
    );
  }
}
