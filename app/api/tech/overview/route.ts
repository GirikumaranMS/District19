import { NextResponse } from "next/server";
import { requireTechRole } from "@/lib/tech/auth";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { getTechOverviewChecks } from "@/lib/tech/services";

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(req: Request) {
  const auth = await requireTechRole("VIEWER", req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const data = await getTechOverviewChecks({ force: false });
    return NextResponse.json(
      { ok: true, viewerRole: auth.user.role, ...data },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error("[api/tech/overview] GET error:", err);
    return NextResponse.json(
      { ok: false, message: "Failed computing overview checks." },
      { status: 500, headers: NO_STORE }
    );
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireTechRole("DEVELOPER", req);
  if (auth.errorResponse) return auth.errorResponse;

  const limit = await checkEndpointRateLimit(`tech-overview-refresh:${auth.user.id}`, 10, 5);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        message: `Rate limit reached. Retry in ${limit.retryAfterSeconds}s.`,
      },
      { status: 429, headers: NO_STORE }
    );
  }

  try {
    const data = await getTechOverviewChecks({
      force: true,
      checkedBy: auth.user.email,
    });
    return NextResponse.json(
      { ok: true, viewerRole: auth.user.role, ...data },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error("[api/tech/overview] POST error:", err);
    return NextResponse.json(
      { ok: false, message: "Failed refreshing overview checks." },
      { status: 500, headers: NO_STORE }
    );
  }
}
