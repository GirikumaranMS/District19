import { NextResponse } from "next/server";

function getAllowedOrigins(): string[] {
  const envOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim().toLowerCase())
    : [];
  const configuredOrigins = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXTAUTH_URL,
    process.env.AUTH_REDIRECT_URL,
    process.env.NEXT_PUBLIC_ADMIN_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : undefined,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
  ].flatMap((value) => {
    if (!value) return [];
    try {
      const origin = new URL(value).origin.toLowerCase();
      return origin === "null" ? [] : [origin];
    } catch {
      return [];
    }
  });

  const defaultProdOrigins = [
    "https://district19.in",
    "https://www.district19.in",
    "https://admin.district19.in",
  ];

  const defaultDevOrigins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://admin.localhost:3000",
  ];

  const isProd = process.env.NODE_ENV === "production";

  if (isProd) {
    // In production, strictly reject any localhost / loopback domains
    const combined = [...defaultProdOrigins, ...configuredOrigins, ...envOrigins].filter(
      (origin) => !origin.includes("localhost") && !origin.includes("127.0.0.1")
    );
    return Array.from(new Set(combined));
  }

  return Array.from(new Set([...defaultProdOrigins, ...defaultDevOrigins, ...envOrigins]));
}

function isOriginAllowed(origin: string): boolean {
  const cleanOrigin = origin.trim().toLowerCase().replace(/\/$/, "");
  const allowed = getAllowedOrigins();

  if (process.env.NODE_ENV === "production") {
    // Strict production matching: exact match against allowed list
    return allowed.includes(cleanOrigin);
  }

  // Development: allow localhost on any port
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:[0-9]+)?$/.test(cleanOrigin)) {
    return true;
  }

  return allowed.includes(cleanOrigin);
}

/**
 * Validates request Origin/Referer for state-changing HTTP mutations (POST, PUT, DELETE, PATCH).
 * - Checks Origin against environment-configured allowed domains.
 * - Rejects localhost origins when NODE_ENV=production.
 * - Rejects requests with missing Origin and Referer unless they carry a valid custom header.
 */
function isSameHostOrigin(origin: string, req: Request): boolean {
  const cleanOrigin = origin.trim().toLowerCase().replace(/\/$/, "");
  const isProd = process.env.NODE_ENV === "production";
  const candidates = [
    req.headers.get("x-forwarded-host"),
    req.headers.get("host"),
  ]
    .filter((v): v is string => Boolean(v))
    .map((v) => v.split(",")[0].trim().toLowerCase());

  if (candidates.length === 0) return false;

  for (const rawHost of candidates) {
    if (isProd) {
      const host = rawHost.replace(/:443$/, "");
      if (!host || host.includes("localhost") || host.includes("127.0.0.1")) continue;
      if (cleanOrigin === `https://${host}`) return true;
    } else {
      const host = rawHost.replace(/:80$/, "");
      if (host && (cleanOrigin === `http://${host}` || cleanOrigin === `https://${host}`)) {
        return true;
      }
    }
  }
  return false;
}

export function validateCsrf(req: Request): { isValid: boolean; errorResponse?: NextResponse } {
  const method = req.method.toUpperCase();

  // Safe HTTP methods do not require CSRF validation
  if (["GET", "HEAD", "OPTIONS"].includes(method)) {
    return { isValid: true };
  }

  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");

  // 1. Check Origin if present
  if (origin) {
    if (!isOriginAllowed(origin) && !isSameHostOrigin(origin, req)) {
      return {
        isValid: false,
        errorResponse: NextResponse.json(
          { error: "Forbidden: Cross-site request rejected (invalid origin)", code: "CSRF_ORIGIN_INVALID" },
          { status: 403 }
        ),
      };
    }
    return { isValid: true };
  }

  // 2. Fallback to Referer check if Origin is missing
  if (referer) {
    try {
      const refererUrl = new URL(referer);
      const refererOrigin = refererUrl.origin;
      if (!isOriginAllowed(refererOrigin) && !isSameHostOrigin(refererOrigin, req)) {
        return {
          isValid: false,
          errorResponse: NextResponse.json(
            { error: "Forbidden: Cross-site request rejected (invalid referer)", code: "CSRF_REFERER_INVALID" },
            { status: 403 }
          ),
        };
      }
      return { isValid: true };
    } catch {
      return {
        isValid: false,
        errorResponse: NextResponse.json(
          { error: "Forbidden: Malformed referer header", code: "CSRF_MALFORMED_HEADER" },
          { status: 403 }
        ),
      };
    }
  }

  // 3. If both Origin and Referer are missing: require a valid custom anti-CSRF header
  const customClient = req.headers.get("x-district19-client");
  const requestedWith = req.headers.get("x-requested-with");
  const csrfToken = req.headers.get("x-csrf-token");

  const hasValidCustomHeader =
    customClient === "web" ||
    customClient === "admin" ||
    requestedWith === "XMLHttpRequest" ||
    (typeof csrfToken === "string" && csrfToken.length > 8);

  if (!hasValidCustomHeader) {
    return {
      isValid: false,
      errorResponse: NextResponse.json(
        {
          error: "Forbidden: State-changing request missing Origin/Referer and valid anti-CSRF verification header.",
          code: "CSRF_HEADER_MISSING",
        },
        { status: 403 }
      ),
    };
  }

  return { isValid: true };
}
