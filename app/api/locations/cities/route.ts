import { NextResponse } from "next/server";
import { getActiveCitiesByDistrict } from "@/lib/shipping/location-rates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const districtId = searchParams.get("districtId") || "";
    if (!districtId.trim()) {
      return NextResponse.json({ success: true, cities: [] });
    }
    const cities = await getActiveCitiesByDistrict(districtId);
    return NextResponse.json(
      { success: true, cities },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
    );
  } catch (err) {
    console.error("[api/locations/cities] Error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to load cities." },
      { status: 500 }
    );
  }
}
