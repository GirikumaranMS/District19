import { describe, it, expect, beforeAll, afterAll } from "vitest";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import prisma from "@/lib/db/prisma";
import { middleware } from "@/middleware";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { POST as adminLoginPost } from "@/app/api/auth/admin-login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as adminAnalyticsGet } from "@/app/api/admin/analytics/route";
import { GET as meGet } from "@/app/api/auth/me/route";

describe("Admin Access, Dashboard Routing, Role Guards & Rate Limiting", () => {
  const unique = Date.now();
  const customerEmail = `cust-admin-check-${unique}@district19.in`;
  const adminEmail = `admin-check-${unique}@district19.in`;
  const password = "AdminSecure#2026!";

  let customerUser: any;
  let adminUser: any;
  let customerCookie = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash(password, 10);
    customerUser = await prisma.user.create({
      data: {
        name: "Regular Customer",
        email: customerEmail,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });
    adminUser = await prisma.user.create({
      data: {
        name: "Platform Admin",
        email: adminEmail,
        passwordHash: hash,
        role: "ADMIN",
        isActive: true,
        emailVerified: true,
      },
    });

    const custSession = await createAuthenticatedSession({ user: customerUser });
    customerCookie = `d19_token=${custSession.token}`;
  });

  afterAll(async () => {
    const ids = [customerUser?.id, adminUser?.id].filter(Boolean);
    if (ids.length > 0) {
      await prisma.session.deleteMany({ where: { userId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.rateLimitAttempt.deleteMany({
      where: { key: { in: [`admin:${customerEmail}`, `admin:${adminEmail}`, "admin_ip:127.0.0.1"] } },
    });
  });

  it("logged-out visitor: allows /admin/login, redirects /admin and /admin/dashboard to /admin/login, and rejects admin APIs (401)", async () => {
    const loginPageRes = await middleware(
      new NextRequest("http://localhost:3000/admin/login", { headers: { host: "localhost:3000" } })
    );
    expect(loginPageRes.status).toBe(200);

    const adminRootRes = await middleware(
      new NextRequest("http://localhost:3000/admin", { headers: { host: "localhost:3000" } })
    );
    expect(adminRootRes.status).toBe(307);
    expect(adminRootRes.headers.get("location")).toContain("/admin/login");

    const dashboardRes = await middleware(
      new NextRequest("http://localhost:3000/admin/dashboard", { headers: { host: "localhost:3000" } })
    );
    expect(dashboardRes.status).toBe(307);
    expect(dashboardRes.headers.get("location")).toContain("/admin/login");

    const apiRes = await adminAnalyticsGet(new Request("http://localhost:3000/api/admin/analytics"));
    expect(apiRes.status).toBe(401);
  });

  it("signed-in customer: can open /admin/login without 403, /admin redirects to /admin/login, but receives 403 on /admin/dashboard and admin APIs", async () => {
    const loginPageRes = await middleware(
      new NextRequest("http://localhost:3000/admin/login", {
        headers: { host: "localhost:3000", cookie: customerCookie },
      })
    );
    expect(loginPageRes.status).toBe(200);

    const adminRootRes = await middleware(
      new NextRequest("http://localhost:3000/admin", {
        headers: { host: "localhost:3000", cookie: customerCookie },
      })
    );
    expect(adminRootRes.status).toBe(307);
    expect(adminRootRes.headers.get("location")).toContain("/admin/login");

    const dashboardRes = await middleware(
      new NextRequest("http://localhost:3000/admin/dashboard", {
        headers: { host: "localhost:3000", cookie: customerCookie },
      })
    );
    expect(dashboardRes.status).toBe(403);

    // Even if client spoofs role header, server enforces PostgreSQL role
    const apiRes = await adminAnalyticsGet(
      new Request("http://localhost:3000/api/admin/analytics", {
        headers: { cookie: customerCookie, "x-user-role": "SUPER_ADMIN" },
      })
    );
    expect(apiRes.status).toBe(403);
  });

  it("rate limits admin login and returns generic error for wrong credentials or customer accounts", async () => {
    // Customer trying to sign into admin portal gets generic error (does not leak role)
    const custAttempt = await adminLoginPost(
      new Request("http://localhost:3000/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email: customerEmail, password }),
      })
    );
    expect(custAttempt.status).toBe(401);
    expect((await custAttempt.json()).message).toBe("Invalid credentials or insufficient access");

    // Wrong password on admin account returns identical generic error and locks after 5 attempts
    for (let i = 0; i < 4; i++) {
      const bad = await adminLoginPost(
        new Request("http://localhost:3000/api/auth/admin-login", {
          method: "POST",
          headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
          body: JSON.stringify({ email: adminEmail, password: "WrongPassword123!" }),
        })
      );
      expect(bad.status).toBe(401);
      expect((await bad.json()).message).toBe("Invalid credentials or insufficient access");
    }

    const locked = await adminLoginPost(
      new Request("http://localhost:3000/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email: adminEmail, password: "WrongPassword123!" }),
      })
    );
    expect(locked.status).toBe(429);
    expect((await locked.json()).code).toBe("ACCOUNT_LOCKED");

    // Clear rate-limit lock before testing valid login
    await prisma.rateLimitAttempt.deleteMany({
      where: { key: { in: [`admin:${adminEmail}`, "admin_ip:127.0.0.1"] } },
    });
  });

  it("admin: signs in via /api/auth/admin-login, redirects /admin -> /admin/dashboard, persists on refresh, and revokes on logout", async () => {
    const loginRes = await adminLoginPost(
      new Request("http://localhost:3000/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email: adminEmail, password }),
      })
    );
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie") || "";
    expect(setCookie).toContain("d19_token=");
    expect(setCookie).toContain("HttpOnly");
    const adminToken = decodeURIComponent(setCookie.match(/d19_token=([^;]+)/)![1]);
    const adminCookie = `d19_token=${adminToken}`;

    // /admin redirects to /admin/dashboard
    const redirectRes = await middleware(
      new NextRequest("http://localhost:3000/admin", {
        headers: { host: "localhost:3000", cookie: adminCookie },
      })
    );
    expect(redirectRes.status).toBe(307);
    expect(redirectRes.headers.get("location")).toContain("/admin/dashboard");

    // /admin/dashboard passes middleware
    const dashRes = await middleware(
      new NextRequest("http://localhost:3000/admin/dashboard", {
        headers: { host: "localhost:3000", cookie: adminCookie },
      })
    );
    expect(dashRes.status).toBe(200);

    // Persists across refresh (/api/auth/me + /api/admin/analytics)
    const meRes = await meGet(
      new Request("http://localhost:3000/api/auth/me", { headers: { cookie: adminCookie } })
    );
    expect(meRes.status).toBe(200);
    expect((await meRes.json()).user?.role).toBe("ADMIN");

    const analyticsRes = await adminAnalyticsGet(
      new Request("http://localhost:3000/api/admin/analytics", { headers: { cookie: adminCookie } })
    );
    expect(analyticsRes.status).toBe(200);

    // Logout destroys session and blocks subsequent admin access
    const logoutRes = await logoutPost(
      new Request("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000", cookie: adminCookie },
        body: JSON.stringify({}),
      })
    );
    expect(logoutRes.status).toBe(200);

    const afterLogoutApi = await adminAnalyticsGet(
      new Request("http://localhost:3000/api/admin/analytics", { headers: { cookie: adminCookie } })
    );
    expect(afterLogoutApi.status).toBe(401);
  });
});
