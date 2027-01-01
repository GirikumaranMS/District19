import { NextResponse } from "next/server";
import { requireTechRole } from "@/lib/tech/auth";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { getSecurityAndLogsSnapshot } from "@/lib/tech/security";

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(req: Request) {
  const auth = await requireTechRole("VIEWER", req);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const snapshot = await getSecurityAndLogsSnapshot({
    q: searchParams.get("q") || "",
    level: searchParams.get("level") || "ALL",
    category: searchParams.get("category") || "ALL",
    limit: Number(searchParams.get("limit") || 60),
    forceHeaderProbe: false,
  });

  return NextResponse.json(
    { ok: true, viewerRole: auth.user.role, ...snapshot },
    { headers: NO_STORE }
  );
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireTechRole("DEVELOPER", req);
  if (auth.errorResponse) return auth.errorResponse;

  const limit = await checkEndpointRateLimit(`tech-sec:${auth.user.id}`, 10, 5);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, message: `Rate limit reached. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: NO_STORE }
    );
  }

  const body = await req.json().catch(() => ({}));
  const snapshot = await getSecurityAndLogsSnapshot({
    q: typeof body?.q === "string" ? body.q : "",
    level: typeof body?.level === "string" ? body.level : "ALL",
    category: typeof body?.category === "string" ? body.category : "ALL",
    forceHeaderProbe: true,
    checkedBy: auth.user.email,
  });

  return NextResponse.json(
    { ok: true, viewerRole: auth.user.role, ...snapshot },
    { headers: NO_STORE }
  );
}
