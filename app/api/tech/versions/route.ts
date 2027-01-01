import { NextResponse } from "next/server";
import { requireTechRole } from "@/lib/tech/auth";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { checkVersionsAndCves } from "@/lib/tech/engineering";

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(req: Request) {
  const auth = await requireTechRole("VIEWER", req);
  if (auth.errorResponse) return auth.errorResponse;
  const check = await checkVersionsAndCves({ force: false });
  return NextResponse.json({ ok: true, viewerRole: auth.user.role, check }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;
  const auth = await requireTechRole("DEVELOPER", req);
  if (auth.errorResponse) return auth.errorResponse;

  const limit = await checkEndpointRateLimit(`tech-versions:${auth.user.id}`, 6, 10);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, message: `Rate limit reached. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: NO_STORE }
    );
  }

  const check = await checkVersionsAndCves({ force: true, checkedBy: auth.user.email });
  return NextResponse.json({ ok: true, viewerRole: auth.user.role, check }, { headers: NO_STORE });
}
