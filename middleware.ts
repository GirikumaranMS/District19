import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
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

  // -------------------------------------------------------------
  // Scenario 1: User is on the Admin Subdomain (admin.district19.in / admin.localhost)
  // -------------------------------------------------------------
  if (isAdminSubdomain) {
    // Keep authentication routes accessible (route /login on admin subdomain to /admin/login)
    if (pathname === "/login") {
      url.pathname = "/admin/login";
      return NextResponse.rewrite(url);
    }
    if (pathname === "/admin/login" || pathname.startsWith("/admin/login")) {
      return NextResponse.next();
    }

    // Visiting "/" on admin subdomain directly renders the admin dashboard
    if (pathname === "/" || pathname === "") {
      url.pathname = "/admin";
      return NextResponse.rewrite(url);
    }

    // If path already starts with /admin or /admin/...
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      return NextResponse.next();
    }

    // Any other admin path (e.g. /products, /orders, /customers, /settings, /inventory)
    // rewrites to /admin/products, /admin/orders, etc.
    url.pathname = `/admin${pathname}`;
    return NextResponse.rewrite(url);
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

  // -------------------------------------------------------------
  // Scenario 3: Storefront (localhost:3000, district19.in, dev.district19.in)
  // -------------------------------------------------------------
  return NextResponse.next();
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
