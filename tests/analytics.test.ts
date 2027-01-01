import { beforeAll, afterAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { signToken } from "@/lib/auth/jwt";
import { POST as ingestAnalyticsEvent } from "@/app/api/analytics/event/route";
import { GET as getAdminAnalytics } from "@/app/api/admin/analytics/route";

const TEST_DOMAIN = "district19-analytics-test.local";

function makeReq(
  url: string,
  opts: { method?: string; cookie?: string; body?: unknown } = {}
): Request {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    "x-forwarded-for": `10.10.22.${Math.floor(Math.random() * 200) + 1}`,
  };
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  return new Request(url, {
    method: opts.method || "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

describe("Storefront Analytics Telemetry & Admin Business Analytics API", () => {
  let adminCookie = "";
  let customerCookie = "";
  const createdSessionIds: string[] = [];
  const createdUserIds: string[] = [];
  const testVisitorSession = `vis-test-${Date.now()}`;

  beforeAll(async () => {
    const hash = await bcrypt.hash("AnalyticsPass123!", 10);

    const adminUser = await prisma.user.create({
      data: {
        name: "Analytics Admin",
        email: `admin-${Date.now()}@${TEST_DOMAIN}`,
        passwordHash: hash,
        role: "ADMIN",
        isActive: true,
        emailVerified: true,
      },
    });
    createdUserIds.push(adminUser.id);

    const adminSess = await prisma.session.create({
      data: {
        userId: adminUser.id,
        jti: `jti-admin-${Date.now()}`,
        expiresAt: new Date(Date.now() + 3600_000),
      },
    });
    createdSessionIds.push(adminSess.id);

    const adminJwt = signToken({
      userId: adminUser.id,
      email: adminUser.email,
      name: adminUser.name,
      role: adminUser.role,
      tokenVersion: adminUser.tokenVersion,
      jti: adminSess.jti,
    });
    adminCookie = `d19_token=${adminJwt}`;

    const custUser = await prisma.user.create({
      data: {
        name: "Analytics Customer",
        email: `cust-${Date.now()}@${TEST_DOMAIN}`,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });
    createdUserIds.push(custUser.id);

    const custSess = await prisma.session.create({
      data: {
        userId: custUser.id,
        jti: `jti-cust-${Date.now()}`,
        expiresAt: new Date(Date.now() + 3600_000),
      },
    });
    createdSessionIds.push(custSess.id);

    const custJwt = signToken({
      userId: custUser.id,
      email: custUser.email,
      name: custUser.name,
      role: custUser.role,
      tokenVersion: custUser.tokenVersion,
      jti: custSess.jti,
    });
    customerCookie = `d19_token=${custJwt}`;
  });

  afterAll(async () => {
    await prisma.storeAnalyticsEvent.deleteMany({
      where: { sessionId: testVisitorSession },
    });
    if (createdSessionIds.length > 0) {
      await prisma.session.deleteMany({ where: { id: { in: createdSessionIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  });

  it("ingests valid storefront events and ignores /admin paths", async () => {
    const pvRes = await ingestAnalyticsEvent(
      makeReq("http://localhost:3000/api/analytics/event", {
        method: "POST",
        body: {
          sessionId: testVisitorSession,
          eventType: "PAGE_VIEW",
          path: "/shop",
          deviceType: "mobile",
          referrerHost: "instagram.com",
        },
      })
    );
    expect(pvRes.status).toBe(200);

    const searchRes = await ingestAnalyticsEvent(
      makeReq("http://localhost:3000/api/analytics/event", {
        method: "POST",
        body: {
          sessionId: testVisitorSession,
          eventType: "SEARCH",
          path: "/search",
          searchQuery: "cyberpunk-unmatched-test",
          resultCount: 0,
          deviceType: "mobile",
        },
      })
    );
    expect(searchRes.status).toBe(200);

    const adminPathRes = await ingestAnalyticsEvent(
      makeReq("http://localhost:3000/api/analytics/event", {
        method: "POST",
        body: {
          sessionId: testVisitorSession,
          eventType: "PAGE_VIEW",
          path: "/admin/dashboard",
        },
      })
    );
    expect(adminPathRes.status).toBe(200);
    const adminBody = await adminPathRes.json();
    expect(adminBody.ignored).toBe(true);

    const saved = await prisma.storeAnalyticsEvent.findMany({
      where: { sessionId: testVisitorSession },
    });
    expect(saved.length).toBe(2);
  });

  it("enforces admin role on /api/admin/analytics and returns full business dimensions", async () => {
    const unauth = await getAdminAnalytics(makeReq("http://localhost:3000/api/admin/analytics?range=30d"));
    expect(unauth.status).toBe(401);

    const cust = await getAdminAnalytics(
      makeReq("http://localhost:3000/api/admin/analytics?range=30d", { cookie: customerCookie })
    );
    expect(cust.status).toBe(403);

    const okRes = await getAdminAnalytics(
      makeReq("http://localhost:3000/api/admin/analytics?range=30d", { cookie: adminCookie })
    );
    expect(okRes.status).toBe(200);
    const json = await okRes.json();

    expect(json.metrics).toBeDefined();
    expect(typeof json.metrics.totalRevenue).toBe("number");
    expect(typeof json.metrics.averageOrderValue).toBe("number");
    expect(json.funnel).toBeDefined();
    expect(json.funnel.uniqueVisitors).toBeGreaterThanOrEqual(1);
    expect(json.searchInsights.zeroResultSearches.some((z: any) => z.query === "cyberpunk-unmatched-test")).toBe(
      true
    );
    expect(Array.isArray(json.hourlyOrderPattern)).toBe(true);
    expect(json.hourlyOrderPattern.length).toBe(24);
    expect(Array.isArray(json.weekdayPattern)).toBe(true);
    expect(Array.isArray(json.sizeDistribution)).toBe(true);
    expect(Array.isArray(json.colorDistribution)).toBe(true);
    expect(json.customStudioVsReady).toBeDefined();
    expect(json.geoStats).toBeDefined();
    expect(json.customerInsights).toBeDefined();
    expect(json.feedbackPulse).toBeDefined();
    expect(Array.isArray(json.couponStats)).toBe(true);
    expect(json.paymentHealth).toBeDefined();
    expect(Array.isArray(json.recommendations)).toBe(true);
  });
});
