import { NextResponse } from "next/server";
import type { NextFetchEvent, NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const ADMIN_ROLES = new Set(["ADMIN", "MANAGER"]);
const ADMIN_ONLY_PREFIXES = [
  "/admin/orders",
  "/admin/shipping",
  "/admin/coupons",
  "/admin/analytics",
  "/admin/customers",
  "/admin/crm",
  "/admin/messages",
  "/admin/enquiries",
  "/admin/feedback",
  "/admin/cms",
  "/admin/emails",
  "/admin/settings",
  "/admin/team",
  "/admin/audit",
];
const TECH_ROLES = new Set(["DEVELOPER", "VIEWER"]);

function decodeBase64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function getEdgeSecret(): string | null {
  const raw = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" && (!raw || raw.length < 32)) {
    return null;
  }
  return raw || "district19-streetwear-super-secret-jwt-key-2026-fallback-dev";
}

function getEdgeAdminSecret(): string | null {
  const raw =
    process.env.ADMIN_JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" && (!raw || raw.trim().length < 32)) {
    return null;
  }
  return raw?.trim() || "district19-admin-panel-jwt-secret-dev-only-2027-fallback";
}

async function verifyAdminJwtEdge(token: string | undefined): Promise<EdgeAuthResult> {
  if (!token) return { status: "unauthenticated" };
  const secret = getEdgeAdminSecret();
  if (!secret) return { status: "unauthenticated" };

  const parts = token.split(".");
  if (parts.length !== 3) return { status: "unauthenticated" };
  const [headerB64, payloadB64, sigB64] = parts;

  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return { status: "unauthenticated" };
    const key = await subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = decodeBase64UrlToUint8Array(sigB64);
    const sigCopy = new Uint8Array(sigBytes.length);
    sigCopy.set(sigBytes);
    const valid = await subtle.verify(
      "HMAC",
      key,
      sigCopy,
      new TextEncoder().encode(`${headerB64}.${payloadB64}`)
    );
    if (!valid) return { status: "unauthenticated" };

    const payloadJson = new TextDecoder().decode(decodeBase64UrlToUint8Array(payloadB64));
    const payload = JSON.parse(payloadJson) as {
      adminUserId?: string;
      role?: string;
      exp?: number;
      scope?: string;
    };
    if (!payload.adminUserId || payload.scope !== "district19_admin") {
      return { status: "unauthenticated" };
    }
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return { status: "unauthenticated" };
    }
    if (!payload.role || !ADMIN_ROLES.has(payload.role)) {
      return { status: "unauthenticated" };
    }
    return { status: "authenticated", role: payload.role };
  } catch {
    return { status: "unauthenticated" };
  }
}

function getEdgeTechSecret(): string | null {
  const raw =
    process.env.TECH_JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" && (!raw || raw.trim().length < 32)) {
    return null;
  }
  return raw?.trim() || "district19-tech-console-jwt-secret-dev-only-2027-fallback";
}

async function verifyTechJwtEdge(token: string | undefined): Promise<EdgeAuthResult> {
  if (!token) return { status: "unauthenticated" };
  const secret = getEdgeTechSecret();
  if (!secret) return { status: "unauthenticated" };

  const parts = token.split(".");
  if (parts.length !== 3) return { status: "unauthenticated" };
  const [headerB64, payloadB64, sigB64] = parts;

  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return { status: "unauthenticated" };
    const key = await subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = decodeBase64UrlToUint8Array(sigB64);
    const sigCopy = new Uint8Array(sigBytes.length);
    sigCopy.set(sigBytes);
    const valid = await subtle.verify(
      "HMAC",
      key,
      sigCopy,
      new TextEncoder().encode(`${headerB64}.${payloadB64}`)
    );
    if (!valid) return { status: "unauthenticated" };

    const payloadJson = new TextDecoder().decode(decodeBase64UrlToUint8Array(payloadB64));
    const payload = JSON.parse(payloadJson) as {
      techUserId?: string;
      role?: string;
      exp?: number;
      scope?: string;
    };
    if (!payload.techUserId || payload.scope !== "district19_tech") {
      return { status: "unauthenticated" };
    }
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return { status: "unauthenticated" };
    }
    if (!payload.role || !TECH_ROLES.has(payload.role)) {
      return { status: "unauthenticated" };
    }
    return { status: "authenticated", role: payload.role };
  } catch {
    return { status: "unauthenticated" };
  }
}

type EdgeAuthResult =
  | { status: "unauthenticated" }
  | { status: "authenticated"; role: string };

async function verifyJwtEdge(token: string | undefined): Promise<EdgeAuthResult> {
  if (!token) return { status: "unauthenticated" };
  const secret = getEdgeSecret();
  if (!secret) return { status: "unauthenticated" };

  const parts = token.split(".");
  if (parts.length !== 3) return { status: "unauthenticated" };
  const [headerB64, payloadB64, sigB64] = parts;

  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return { status: "unauthenticated" };
    const key = await subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = decodeBase64UrlToUint8Array(sigB64);
    const sigCopy = new Uint8Array(sigBytes.length);
    sigCopy.set(sigBytes);
    const valid = await subtle.verify(
      "HMAC",
      key,
      sigCopy,
      new TextEncoder().encode(`${headerB64}.${payloadB64}`)
    );
    if (!valid) return { status: "unauthenticated" };

    const payloadJson = new TextDecoder().decode(decodeBase64UrlToUint8Array(payloadB64));
    const payload = JSON.parse(payloadJson) as {
      role?: string;
      exp?: number;
      type?: string;
      userId?: string;
    };
    if (!payload.userId || payload.type) return { status: "unauthenticated" };
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return { status: "unauthenticated" };
    }
    if (!payload.role) return { status: "unauthenticated" };
    return { status: "authenticated", role: payload.role };
  } catch {
    return { status: "unauthenticated" };
  }
}

function forbiddenHtmlResponse() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="robots" content="noindex, nofollow" />
  <title>403 Forbidden — District19</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #070707; color: #f5f5f5; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; padding: 24px; }
    .card { max-width: 440px; width: 100%; background: #0f0f0f; border: 1px solid rgba(239,68,68,0.4); border-radius: 8px; padding: 32px; text-align: center; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 4px; background: rgba(239,68,68,0.12); color: #f87171; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 12px; }
    h1 { margin: 0 0 10px; font-size: 22px; text-transform: uppercase; letter-spacing: -0.01em; color: #fff; }
    p { margin: 0 0 22px; font-size: 13px; line-height: 1.5; color: #a3a3a3; font-family: system-ui, -apple-system, sans-serif; }
    a { display: inline-block; padding: 10px 18px; border-radius: 4px; background: #fbbf24; color: #0a0a0a; font-weight: 700; font-size: 12px; text-decoration: none; text-transform: uppercase; letter-spacing: 0.08em; }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge">Access Denied</div>
    <h1>403 Forbidden</h1>
    <p>This area is restricted to authorized District19 administrators. Customer accounts do not have permission to access /admin.</p>
    <a href="/">Return to Storefront</a>
  </main>
</body>
</html>`;

  return new NextResponse(html, {
    status: 403,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "no-store",
    },
  });
}

async function runCoreMiddleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  const rawHost =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "";

  const host = rawHost.split(",")[0].split(":")[0].trim().toLowerCase();
  const { pathname, search } = url;

  // 1. Decommission admin subdomain completely (admin.district19.in, admin.localhost, etc.) -> 404
  if (host === "admin.district19.in" || host.startsWith("admin.")) {
    return new NextResponse("404 Not Found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "no-store",
      },
    });
  }

  // 2. Canonicalize www.district19.in -> https://district19.in preserving path & query
  if (host === "www.district19.in") {
    const canonicalUrl = new URL(`https://district19.in${pathname}${search}`);
    return NextResponse.redirect(canonicalUrl, { status: 308 });
  }

  // 3. Skip internal paths, static assets, and Next.js internal calls
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // Legacy /returns or /refund paths permanently redirect (301) to home
  if (
    pathname === "/returns" ||
    pathname === "/return" ||
    pathname === "/refunds" ||
    pathname === "/refund" ||
    pathname === "/exchange"
  ) {
    url.pathname = "/";
    return NextResponse.redirect(url, { status: 301 });
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  // Refresh Supabase Auth SSR session cookies ONLY when a Supabase cookie actually exists
  // (avoids an unnecessary Supabase Auth network roundtrip on anonymous catalog requests)
  let supabaseUserPresent = false;
  let supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } });

  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-"));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY;
  if (hasSupabaseCookie && supabaseUrl && supabaseAnonKey) {
    try {
      const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
            supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } });
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            );
          },
        },
      });
      const {
        data: { user },
      } = await supabase.auth.getUser();
      supabaseUserPresent = Boolean(user);
    } catch {
      supabaseUserPresent = false;
    }
  }

  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAdminLogin =
    pathname === "/admin/login" || pathname.startsWith("/admin/login/");
  const isAdminInvite =
    pathname === "/admin/invite" || pathname.startsWith("/admin/invite/");
  const isAdminForgotPassword =
    pathname === "/admin/forgot-password" || pathname.startsWith("/admin/forgot-password/");
  const isTechRoute = pathname === "/tech" || pathname.startsWith("/tech/");
  const isTechLogin =
    pathname === "/tech/login" || pathname.startsWith("/tech/login/");
  const isAccountRoute =
    pathname === "/account" ||
    pathname.startsWith("/account/") ||
    pathname === "/wishlist" ||
    pathname.startsWith("/wishlist/");

  const isRouterPrefetch =
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch";

  if (isTechRoute) {
    const techToken = request.cookies.get("d19_tech_token")?.value;
    const techAuth = await verifyTechJwtEdge(techToken);

    if (pathname === "/tech") {
      url.search = "";
      url.pathname =
        techAuth.status === "authenticated" ? "/tech/overview" : "/tech/login";
      const res = NextResponse.redirect(url);
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.headers.set("X-Robots-Tag", "noindex, nofollow");
      return res;
    }

    if (!isTechLogin && techAuth.status === "unauthenticated") {
      url.pathname = "/tech/login";
      url.search = "";
      const res = NextResponse.redirect(url);
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.headers.set("X-Robots-Tag", "noindex, nofollow");
      return res;
    }

    if (isTechLogin && techAuth.status === "authenticated") {
      url.pathname = "/tech/overview";
      url.search = "";
      const res = NextResponse.redirect(url);
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.headers.set("X-Robots-Tag", "noindex, nofollow");
      return res;
    }
  }

  if (isAccountRoute && !supabaseUserPresent) {
    const token = request.cookies.get("d19_token")?.value;
    const auth = await verifyJwtEdge(token);
    if (auth.status === "unauthenticated") {
      // Never serve cached 307 redirects for background RSC prefetches
      if (isRouterPrefetch) {
        const res = NextResponse.next({ request: { headers: requestHeaders } });
        res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
        return res;
      }
      url.pathname = "/login";
      url.search = `?redirect=${encodeURIComponent(pathname)}`;
      const res = NextResponse.redirect(url);
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
      return res;
    }
  }

  if (isAdminRoute && !isAdminInvite && !isAdminForgotPassword) {
    const adminToken = request.cookies.get("d19_admin_token")?.value;
    const adminAuth = await verifyAdminJwtEdge(adminToken);

    if (pathname === "/admin") {
      url.search = "";
      url.pathname =
        adminAuth.status === "authenticated" ? "/admin/dashboard" : "/admin/login";
      const res = NextResponse.redirect(url);
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.headers.set("X-Robots-Tag", "noindex, nofollow");
      return res;
    }

    if (isAdminLogin) {
      if (adminAuth.status === "authenticated") {
        url.pathname = "/admin/dashboard";
        url.search = "";
        const res = NextResponse.redirect(url);
        res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
        res.headers.set("X-Robots-Tag", "noindex, nofollow");
        return res;
      }
      supabaseResponse.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      supabaseResponse.headers.set("X-Robots-Tag", "noindex, nofollow");
      return supabaseResponse;
    }

    if (adminAuth.status === "unauthenticated") {
      const storeToken = request.cookies.get("d19_token")?.value;
      const storeAuth = await verifyJwtEdge(storeToken);
      if (storeAuth.status === "authenticated" || supabaseUserPresent) {
        return forbiddenHtmlResponse();
      }
      url.pathname = "/admin/login";
      url.search = "";
      const res = NextResponse.redirect(url);
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.headers.set("X-Robots-Tag", "noindex, nofollow");
      return res;
    }

    if (
      ADMIN_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix)) &&
      adminAuth.role !== "ADMIN"
    ) {
      return forbiddenHtmlResponse();
    }
  }

  const isPrivatePersonalRoute =
    isAdminRoute ||
    isTechRoute ||
    isAccountRoute ||
    pathname === "/cart" ||
    pathname.startsWith("/cart/") ||
    pathname === "/checkout" ||
    pathname.startsWith("/checkout/") ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname.startsWith("/order-confirmation/") ||
    pathname === "/payment-status";

  if (isPrivatePersonalRoute) {
    supabaseResponse.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private"
    );
    supabaseResponse.headers.set("Pragma", "no-cache");
    if (isAdminRoute || isTechRoute) {
      supabaseResponse.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
  } else {
    supabaseResponse.headers.set("Cache-Control", "no-cache");
  }

  return supabaseResponse;
}

export async function middleware(
  request: NextRequest,
  _event?: NextFetchEvent
): Promise<NextResponse> {
  return runCoreMiddleware(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - static files (favicon.ico, robots.txt, images, etc.)
     */
    "/((?!_next/static|_next/image|.*\\..*).*)",
  ],
};
