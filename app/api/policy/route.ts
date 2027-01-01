import { NextResponse } from "next/server";
import { getCustomerAccessPolicy } from "@/lib/db/policy-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const policy = await getCustomerAccessPolicy();
  return NextResponse.json(
    {
      success: true,
      policy,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}
