import { NextResponse } from "next/server";
import { requireTechRole } from "@/lib/tech/auth";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { checkHealthAndNetwork } from "@/lib/tech/engineering";

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(req: Request) {
  const auth = await requireTechRole("VIEWER", req);
  if (auth.errorResponse) return auth.errorResponse;
  const check = await checkHealthAndNetwork({ force: false });
  return NextResponse.json({ ok: true, viewerRole: auth.user.role, check }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;
  const auth = await requireTechRole("DEVELOPER", req);
  if (auth.errorResponse) return auth.errorResponse;

  const limit = await checkEndpointRateLimit(`tech-health:${auth.user.id}`, 12, 5);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, message: `Rate limit reached. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: NO_STORE }
    );
  }

  const check = await checkHealthAndNetwork({ force: true, checkedBy: auth.user.email });
  return NextResponse.json({ ok: true, viewerRole: auth.user.role, check }, { headers: NO_STORE });
}
