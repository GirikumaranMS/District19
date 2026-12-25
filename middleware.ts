import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "MANAGER", "STAFF"]);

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

async function verifyAdminJwtEdge(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const secret = getEdgeSecret();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [headerB64, payloadB64, sigB64] = parts;

  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return false;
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
    if (!valid) return false;

    const payloadJson = new TextDecoder().decode(decodeBase64UrlToUint8Array(payloadB64));
    const payload = JSON.parse(payloadJson) as {
      role?: string;
      exp?: number;
      type?: string;
      userId?: string;
    };
    if (!payload.userId || payload.type) return false;
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) return false;
    if (!payload.role || !ADMIN_ROLES.has(payload.role)) return false;
    return true;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  const rawHost =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "";

  // Clean host (strip port number e.g. admin.localhost:3000 -> admin.localhost)
  const host = rawHost.split(":")[0].toLowerCase();
  const { pathname, search } = url;

  // 1. Skip internal paths, static assets, and Next.js internal calls
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // Check for legacy /returns or /refund paths and permanently redirect (301) to home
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

  // Forward normalized pathname header for Server Component layout guards
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  // Detect admin subdomain (e.g. admin.district19.in, admin.localhost)
  const isAdminSubdomain = host.startsWith("admin.");

  // Detect dev / PR preview subdomain (e.g. dev.district19.in, pr-*.district19.in)
  const isDevSubdomain =
    host.startsWith("dev.") ||
    host.includes(".dev.") ||
    host.startsWith("pr-");

  // Detect localhost development
  const isLocalhost =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".localhost");

  // Helper to verify Edge JWT signature + admin role on protected /admin pages before SSR/rendering
  const requireAdminCookieOrRedirect = async (loginPath: string) => {
    const token = request.cookies.get("d19_token")?.value;
    const ok = await verifyAdminJwtEdge(token);
    if (!ok) {
      url.pathname = loginPath;
      url.search = "";
      return NextResponse.redirect(url);
    }
    return null;
  };

  // -------------------------------------------------------------
  // Scenario 1: User is on the Admin Subdomain (admin.district19.in / admin.localhost)
  // -------------------------------------------------------------
  if (isAdminSubdomain) {
    // Keep authentication routes accessible (route /login on admin subdomain to /admin/login)
    if (pathname === "/login") {
      url.pathname = "/admin/login";
      requestHeaders.set("x-pathname", "/admin/login");
      return NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    }
    if (pathname === "/admin/login" || pathname.startsWith("/admin/login")) {
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    const blocked = await requireAdminCookieOrRedirect("/login");
    if (blocked) return blocked;

    // Visiting "/" on admin subdomain directly renders the admin dashboard
    if (pathname === "/" || pathname === "") {
      url.pathname = "/admin";
      requestHeaders.set("x-pathname", "/admin");
      return NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    }

    // If path already starts with /admin or /admin/...
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    // Any other admin path (e.g. /products, /orders, /customers, /settings, /inventory)
    // rewrites to /admin/products, /admin/orders, etc.
    url.pathname = `/admin${pathname}`;
    requestHeaders.set("x-pathname", url.pathname);
    return NextResponse.rewrite(url, { request: { headers: requestHeaders } });
  }

  // -------------------------------------------------------------
  // Scenario 2: Main Storefront in Production (e.g. district19.in)
  // If someone explicitly navigates to /admin on the main storefront,
  // redirect them to the dedicated admin subdomain in production.
  // (In localhost, we keep /admin accessible so developers can test either way!)
  // -------------------------------------------------------------
  if (!isLocalhost && !isDevSubdomain && (pathname === "/admin" || pathname.startsWith("/admin/"))) {
    const rootDomain = process.env.ROOT_DOMAIN || host.replace(/^www\./, "");
    const adminDomain = process.env.ADMIN_DOMAIN || `admin.${rootDomain}`;
    const proto = request.headers.get("x-forwarded-proto") || "https";

    const adminRedirectUrl = new URL(
      `${proto}://${adminDomain}${pathname}${search}`
    );
    return NextResponse.redirect(adminRedirectUrl, { status: 308 });
  }

  // Enforce fast server-side admin cookie guard on localhost / dev /admin routes
  if (
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    pathname !== "/admin/login" &&
    !pathname.startsWith("/admin/login/")
  ) {
    const blocked = await requireAdminCookieOrRedirect("/admin/login");
    if (blocked) return blocked;
  }

  // -------------------------------------------------------------
  // Scenario 3: Storefront (localhost:3000, district19.in, dev.district19.in)
  // -------------------------------------------------------------
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - api routes
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - static files (favicon.ico, robots.txt, images, etc.)
     */
    "/((?!api|_next/static|_next/image|.*\\..*).*)",
  ],
};
