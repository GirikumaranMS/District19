import { NextResponse } from "next/server";
import {
  isValidIndianPincodeFormat,
  lookupIndiaPincode,
} from "@/lib/shipping/location-rates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const code = (searchParams.get("code") || searchParams.get("pincode") || "").trim();

    if (!isValidIndianPincodeFormat(code)) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_PINCODE",
          message: "Please enter a valid 6-digit Indian PIN code.",
        },
        { status: 400 }
      );
    }

    const pin = await lookupIndiaPincode(code);
    if (!pin) {
      return NextResponse.json(
        {
          success: false,
          code: "PINCODE_NOT_FOUND",
          message: `PIN code ${code} was not found.`,
        },
        { status: 404 }
      );
    }

    const citiesMap = new Map<
      string,
      { id: string; name: string; districtId: string; districtName: string; stateId: string; stateName: string }
    >();
    const districtsMap = new Map<string, { id: string; name: string; stateId: string; stateName: string }>();

    for (const loc of pin.localities) {
      if (!districtsMap.has(loc.district.id)) {
        districtsMap.set(loc.district.id, {
          id: loc.district.id,
          name: loc.district.name,
          stateId: loc.state.id,
          stateName: loc.state.name,
        });
      }
      if (!citiesMap.has(loc.city.id)) {
        citiesMap.set(loc.city.id, {
          id: loc.city.id,
          name: loc.city.name,
          districtId: loc.district.id,
          districtName: loc.district.name,
          stateId: loc.state.id,
          stateName: loc.state.name,
        });
      }
    }

    return NextResponse.json(
      {
        success: true,
        pincode: pin.code,
        state: { id: pin.primaryState.id, name: pin.primaryState.name },
        district: { id: pin.primaryDistrict.id, name: pin.primaryDistrict.name },
        city: pin.primaryCity ? { id: pin.primaryCity.id, name: pin.primaryCity.name } : null,
        districts: Array.from(districtsMap.values()),
        cities: Array.from(citiesMap.values()),
      },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
    );
  } catch (err) {
    console.error("[api/locations/pincode] Error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to lookup PIN code." },
      { status: 500 }
    );
  }
}
