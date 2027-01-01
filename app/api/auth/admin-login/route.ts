import { NextResponse } from "next/server";

/**
 * Legacy endpoint decommissioned. Admin login uses /api/admin/auth/login
 * against the isolated AdminUser table and d19_admin_token session cookie.
 */
export async function POST() {
  return NextResponse.json(
    {
      message: "Admin login has moved to /api/admin/auth/login.",
      code: "ENDPOINT_MOVED",
    },
    { status: 410 }
  );
}
