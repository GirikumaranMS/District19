import { NextResponse } from "next/server";
import { requireTechRole } from "@/lib/tech/auth";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import {
  checkCashfree,
  checkDatabase,
  checkDomain,
  checkR2,
  checkRedis,
  checkVercel,
} from "@/lib/tech/services";

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow",
};

const SUPPORTED = new Set(["vercel", "domain", "redis", "r2", "cashfree", "database"]);

async function runService(
  service: string,
  opts: { force: boolean; runProbe?: boolean; checkedBy?: string }
) {
  switch (service) {
    case "vercel":
      return checkVercel(opts);
    case "domain":
      return checkDomain(opts);
    case "redis":
      return checkRedis(opts);
    case "r2":
      return checkR2(opts);
    case "cashfree":
      return checkCashfree(opts);
    case "database":
      return checkDatabase(opts);
    default:
      return null;
  }
}

export async function GET(
  req: Request,
  { params }: { params: { service: string } }
) {
  const auth = await requireTechRole("VIEWER", req);
  if (auth.errorResponse) return auth.errorResponse;

  const service = params.service.toLowerCase();
  if (!SUPPORTED.has(service)) {
    return NextResponse.json({ message: "Unknown service" }, { status: 404, headers: NO_STORE });
  }

  try {
    const result = await runService(service, { force: false });
    return NextResponse.json(
      { ok: true, viewerRole: auth.user.role, check: result },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error(`[api/tech/services/${service}] GET error:`, err);
    return NextResponse.json(
      { ok: false, message: "Service check failed." },
      { status: 500, headers: NO_STORE }
    );
  }
}

export async function POST(
  req: Request,
  { params }: { params: { service: string } }
) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireTechRole("DEVELOPER", req);
  if (auth.errorResponse) return auth.errorResponse;

  const service = params.service.toLowerCase();
  if (!SUPPORTED.has(service)) {
    return NextResponse.json({ message: "Unknown service" }, { status: 404, headers: NO_STORE });
  }

  const limit = await checkEndpointRateLimit(`tech-svc:${service}:${auth.user.id}`, 12, 5);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, message: `Rate limit reached. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: NO_STORE }
    );
  }

  const body = await req.json().catch(() => ({}));
  const runProbe = Boolean(body?.probe);

  try {
    const result = await runService(service, {
      force: true,
      runProbe,
      checkedBy: auth.user.email,
    });
    return NextResponse.json(
      { ok: true, viewerRole: auth.user.role, check: result },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error(`[api/tech/services/${service}] POST error:`, err);
    return NextResponse.json(
      { ok: false, message: "Live service probe failed." },
      { status: 500, headers: NO_STORE }
    );
  }
}
