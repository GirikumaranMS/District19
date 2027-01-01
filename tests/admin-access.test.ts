import { describe, it, expect, beforeAll, afterAll } from "vitest";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import prisma from "@/lib/db/prisma";
import { middleware } from "@/middleware";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { POST as adminLoginPost } from "@/app/api/admin/auth/login/route";
import { POST as adminLogoutPost } from "@/app/api/admin/auth/logout/route";
import { GET as adminMeGet } from "@/app/api/admin/auth/me/route";
import { GET as adminAnalyticsGet } from "@/app/api/admin/analytics/route";

describe("Admin Access, Dashboard Routing, Role Guards & Rate Limiting", () => {
  const unique = Date.now();
  const customerEmail = `cust-admin-check-${unique}@district19.in`;
  const adminEmail = `admin-check-${unique}@district19.in`;
  const password = "AdminSecure#2026!";

  let customerUser: any;
  let adminUser: any;
  let customerCookie = "";

  const testIp = "10.99.1.10";

  beforeAll(async () => {
    await prisma.rateLimitAttempt.deleteMany({
      where: { key: { in: [`admin:${customerEmail}`, `admin:${adminEmail}`, `admin_ip:${testIp}`] } },
    });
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
    adminUser = await prisma.adminUser.create({
      data: {
        name: "Platform Admin",
        email: adminEmail,
        passwordHash: hash,
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
      },
    });

    const custSession = await createAuthenticatedSession({ user: customerUser });
    customerCookie = `d19_token=${custSession.token}`;
  });

  afterAll(async () => {
    if (customerUser?.id) {
      await prisma.session.deleteMany({ where: { userId: customerUser.id } });
      await prisma.user.deleteMany({ where: { id: customerUser.id } });
    }
    if (adminUser?.id) {
      await prisma.adminSession.deleteMany({ where: { adminUserId: adminUser.id } });
      await prisma.adminUser.deleteMany({ where: { id: adminUser.id } });
    }
    await prisma.rateLimitAttempt.deleteMany({
      where: { key: { in: [`admin:${customerEmail}`, `admin:${adminEmail}`, `admin_ip:${testIp}`] } },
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

  it("signed-in customer: can open /admin/login without 403, /admin redirects to /admin/login, but receives 403/401 on /admin/dashboard and admin APIs", async () => {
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

    const apiRes = await adminAnalyticsGet(
      new Request("http://localhost:3000/api/admin/analytics", {
        headers: { cookie: customerCookie, "x-user-role": "ADMIN" },
      })
    );
    expect([401, 403]).toContain(apiRes.status);
  });

  it("rate limits admin login and returns generic error for wrong credentials or customer accounts", async () => {
    const custAttempt = await adminLoginPost(
      new Request("http://localhost:3000/api/admin/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
          "x-forwarded-for": testIp,
        },
        body: JSON.stringify({ email: customerEmail, password }),
      })
    );
    expect(custAttempt.status).toBe(401);
    expect((await custAttempt.json()).message).toBe("Invalid credentials or insufficient access");

    for (let i = 0; i < 4; i++) {
      const bad = await adminLoginPost(
        new Request("http://localhost:3000/api/admin/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            origin: "http://localhost:3000",
            "x-forwarded-for": testIp,
          },
          body: JSON.stringify({ email: adminEmail, password: "WrongPassword123!" }),
        })
      );
      expect(bad.status).toBe(401);
      expect((await bad.json()).message).toBe("Invalid credentials or insufficient access");
    }

    const locked = await adminLoginPost(
      new Request("http://localhost:3000/api/admin/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
          "x-forwarded-for": testIp,
        },
        body: JSON.stringify({ email: adminEmail, password: "WrongPassword123!" }),
      })
    );
    expect(locked.status).toBe(429);
    expect((await locked.json()).code).toBe("ACCOUNT_LOCKED");

    await prisma.rateLimitAttempt.deleteMany({
      where: { key: { in: [`admin:${adminEmail}`, `admin_ip:${testIp}`] } },
    });
  });

  it("admin: signs in via /api/admin/auth/login, redirects /admin -> /admin/dashboard, persists on refresh, and revokes on logout", async () => {
    const loginRes = await adminLoginPost(
      new Request("http://localhost:3000/api/admin/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
          "x-forwarded-for": testIp,
        },
        body: JSON.stringify({ email: adminEmail, password }),
      })
    );
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie") || "";
    expect(setCookie).toContain("d19_admin_token=");
    expect(setCookie).toContain("HttpOnly");
    const adminToken = decodeURIComponent(setCookie.match(/d19_admin_token=([^;]+)/)![1]);
    const adminCookie = `d19_admin_token=${adminToken}`;

    const redirectRes = await middleware(
      new NextRequest("http://localhost:3000/admin", {
        headers: { host: "localhost:3000", cookie: adminCookie },
      })
    );
    expect(redirectRes.status).toBe(307);
    expect(redirectRes.headers.get("location")).toContain("/admin/dashboard");

    const dashRes = await middleware(
      new NextRequest("http://localhost:3000/admin/dashboard", {
        headers: { host: "localhost:3000", cookie: adminCookie },
      })
    );
    expect(dashRes.status).toBe(200);

    const meRes = await adminMeGet(
      new Request("http://localhost:3000/api/admin/auth/me", { headers: { cookie: adminCookie } })
    );
    expect(meRes.status).toBe(200);
    expect((await meRes.json()).user?.role).toBe("ADMIN");

    const analyticsRes = await adminAnalyticsGet(
      new Request("http://localhost:3000/api/admin/analytics", { headers: { cookie: adminCookie } })
    );
    expect(analyticsRes.status).toBe(200);

    const logoutRes = await adminLogoutPost(
      new Request("http://localhost:3000/api/admin/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
          cookie: adminCookie,
        },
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
