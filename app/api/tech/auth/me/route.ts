import { NextResponse } from "next/server";
import {
  TECH_IDLE_TIMEOUT_SECONDS,
  clearTechSessionCookie,
  getActiveTechSession,
} from "@/lib/tech/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { user, reason } = await getActiveTechSession(req);
  if (!user) {
    const res = NextResponse.json(
      {
        authenticated: false,
        reason: reason || "unauthenticated",
      },
      {
        status: 401,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, private",
          "X-Robots-Tag": "noindex, nofollow",
        },
      }
    );
    return clearTechSessionCookie(res);
  }

  return NextResponse.json(
    {
      authenticated: true,
      idleTimeoutSeconds: TECH_IDLE_TIMEOUT_SECONDS,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled,
        remainingRecoveryCodes: user.remainingRecoveryCodes,
        lastActiveAt: user.lastActiveAt.toISOString(),
        expiresAt: user.expiresAt.toISOString(),
      },
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        "X-Robots-Tag": "noindex, nofollow",
      },
    }
  );
}
