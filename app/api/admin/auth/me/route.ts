import { NextResponse } from "next/server";
import { clearAdminSessionCookie, getActiveAdminSession } from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(req: Request) {
  const { user, reason } = await getActiveAdminSession(req);
  if (!user) {
    const res = NextResponse.json(
      {
        user: null,
        authenticated: false,
        reason: reason || "unauthenticated",
      },
      { status: 401, headers: NO_STORE }
    );
    return clearAdminSessionCookie(res);
  }

  return NextResponse.json(
    {
      authenticated: true,
      user: {
        id: user.adminUserId,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        twoFactorEnabled: user.twoFactorEnabled,
        lastLoginAt: user.lastLoginAt,
        lastLoginMethod: user.lastLoginMethod,
      },
    },
    { headers: NO_STORE }
  );
}
