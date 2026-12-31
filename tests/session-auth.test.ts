import { describe, it, expect, beforeAll, afterAll } from "vitest";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import prisma from "@/lib/db/prisma";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { middleware } from "@/middleware";
import { verifyToken } from "@/lib/auth/jwt";

describe("Persistent Session Authentication & 7-Day Inactivity Flow", () => {
  const email = `session-user-${Date.now()}@district19.in`;
  const password = "SessionPass#2026!";
  let userId = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash(password, 10);
    const created = await prisma.user.create({
      data: {
        name: "Session Tester",
        email,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });
    userId = created.id;
  });

  afterAll(async () => {
    if (userId) {
      await prisma.session.deleteMany({ where: { userId } });
      await prisma.user.delete({ where: { id: userId } }).catch(() => {});
    }
  });

  it("issues HttpOnly SameSite=Lax cookie, regenerates jti at login, restores via /api/auth/me across restarts, and clears on logout", async () => {
    // 1. Unauthenticated /api/auth/me returns 401
    const unauthMe = await meGet(new Request("http://localhost:3000/api/auth/me"));
    expect(unauthMe.status).toBe(401);

    // 2. First login -> HttpOnly SameSite=Lax cookie + DB session
    const login1 = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email, password }),
      })
    );
    expect(login1.status).toBe(200);
    const setCookie1 = login1.headers.get("set-cookie") || "";
    expect(setCookie1).toContain("d19_token=");
    expect(setCookie1).toContain("HttpOnly");
    expect(setCookie1.toLowerCase()).toContain("samesite=lax");
    expect(setCookie1).toContain("Max-Age=604800"); // 7 days

    const token1 = decodeURIComponent(setCookie1.match(/d19_token=([^;]+)/)![1]);
    const payload1 = verifyToken(token1);
    expect(payload1?.jti).toBeTruthy();

    // 3. Second login -> regenerates a brand new session ID (jti)
    const login2 = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email, password }),
      })
    );
    expect(login2.status).toBe(200);
    const token2 = decodeURIComponent((login2.headers.get("set-cookie") || "").match(/d19_token=([^;]+)/)![1]);
    const payload2 = verifyToken(token2);
    expect(payload2?.jti).toBeTruthy();
    expect(payload2?.jti).not.toBe(payload1?.jti);

    // 4. Simulate server restart by clearing cached global Prisma reference and calling GET /api/auth/me
    (global as any).prisma = undefined;
    const restoredMe = await meGet(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { cookie: `d19_token=${token2}` },
      })
    );
    expect(restoredMe.status).toBe(200);
    const restoredBody = await restoredMe.json();
    expect(restoredBody.user?.email).toBe(email);

    // 5. Logout revokes server-side session and expires cookie
    const logoutRes = await logoutPost(
      new Request("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
          cookie: `d19_token=${token2}`,
        },
        body: JSON.stringify({}),
      })
    );
    expect(logoutRes.status).toBe(200);
    const logoutCookie = logoutRes.headers.get("set-cookie") || "";
    expect(logoutCookie).toContain("d19_token=;");

    const afterLogoutMe = await meGet(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { cookie: `d19_token=${token2}` },
      })
    );
    expect(afterLogoutMe.status).toBe(401);

    // 6. Protected route rejects logged-out user with redirect to /login
    const protectedRes = await middleware(
      new NextRequest("http://localhost:3000/account/orders", {
        headers: { host: "localhost:3000" },
      })
    );
    expect(protectedRes.status).toBe(307);
    expect(protectedRes.headers.get("location")).toContain("/login?redirect=%2Faccount%2Forders");
  });

  it("expires customer sessions after 7 days of inactivity", async () => {
    const loginRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email, password }),
      })
    );
    const token = decodeURIComponent((loginRes.headers.get("set-cookie") || "").match(/d19_token=([^;]+)/)![1]);

    // Backdate lastActiveAt beyond 7 days (7d + 1h ago)
    const eightDaysAgo = new Date(Date.now() - (7 * 24 + 1) * 60 * 60 * 1000);
    await prisma.user.update({
      where: { id: userId },
      data: { lastActiveAt: eightDaysAgo },
    });

    const expiredMe = await meGet(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { cookie: `d19_token=${token}` },
      })
    );
    expect(expiredMe.status).toBe(401);
  });

  it("enforces CSRF rejection on state-changing auth logout without valid Origin or custom header", async () => {
    const res = await logoutPost(
      new Request("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "https://evil-site.example",
        },
        body: JSON.stringify({}),
      })
    );
    expect(res.status).toBe(403);
  });
});
