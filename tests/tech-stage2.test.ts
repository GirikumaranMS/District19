import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import prisma from "@/lib/db/prisma";
import { createTechSession, TECH_COOKIE_NAME } from "@/lib/tech/auth";
import { GET as getOverview, POST as refreshOverview } from "@/app/api/tech/overview/route";
import { GET as getService, POST as refreshService } from "@/app/api/tech/services/[service]/route";

const TEST_DOMAIN = "district19-tech-s2.local";

function makeReq(url: string, opts: { method?: string; cookie?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    "x-forwarded-for": "10.98.5.12",
  };
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  return new Request(url, {
    method: opts.method || "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

describe("Stage 2: /tech Overview & Service Checks (RBAC, DB Caching, Safe Probes)", () => {
  let devCookie = "";
  let viewerCookie = "";
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const hash = await bcrypt.hash("Stage2StrongPass#2027", 10);
    const dev = await prisma.techUser.create({
      data: {
        name: "S2 Dev",
        email: `s2-dev-${Date.now()}@${TEST_DOMAIN}`,
        role: "DEVELOPER",
        passwordHash: hash,
        twoFactorEnabled: true,
        isActive: true,
      },
    });
    const viewer = await prisma.techUser.create({
      data: {
        name: "S2 Viewer",
        email: `s2-view-${Date.now()}@${TEST_DOMAIN}`,
        role: "VIEWER",
        passwordHash: hash,
        twoFactorEnabled: true,
        isActive: true,
      },
    });
    createdUserIds.push(dev.id, viewer.id);

    const req = makeReq("http://localhost:3000");
    const devSess = await createTechSession({ techUser: dev, req });
    const viewSess = await createTechSession({ techUser: viewer, req });
    devCookie = `${TECH_COOKIE_NAME}=${devSess.token}`;
    viewerCookie = `${TECH_COOKIE_NAME}=${viewSess.token}`;
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.techUser.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.rateLimitAttempt.deleteMany({
      where: { key: { startsWith: "tech-" } },
    });
  });

  it("rejects unauthenticated requests and prevents Viewer from triggering live refresh POSTs", async () => {
    const unauth = await getOverview(makeReq("http://localhost:3000/api/tech/overview"));
    expect(unauth.status).toBe(401);

    const viewerRead = await getOverview(
      makeReq("http://localhost:3000/api/tech/overview", { cookie: viewerCookie })
    );
    expect(viewerRead.status).toBe(200);
    const ovJson = await viewerRead.json();
    expect(ovJson.ok).toBe(true);
    expect(Array.isArray(ovJson.services)).toBe(true);
    expect(ovJson.services.some((s: any) => s.serviceKey === "database" && ["up", "degraded"].includes(s.status))).toBe(true);

    const viewerRefresh = await refreshOverview(
      makeReq("http://localhost:3000/api/tech/overview", { method: "POST", cookie: viewerCookie })
    );
    expect(viewerRefresh.status).toBe(403);
  });

  it("runs database & cashfree service checks safely with caching and returns 404 for unknown services", async () => {
    const unknownRes = await getService(
      makeReq("http://localhost:3000/api/tech/services/unknown", { cookie: devCookie }),
      { params: { service: "unknown" } }
    );
    expect(unknownRes.status).toBe(404);

    const dbFresh = await refreshService(
      makeReq("http://localhost:3000/api/tech/services/database", {
        method: "POST",
        cookie: devCookie,
        body: {},
      }),
      { params: { service: "database" } }
    );
    expect(dbFresh.status).toBe(200);
    const dbFreshJson = await dbFresh.json();
    expect(dbFreshJson.check.cached).toBe(false);
    expect(["up", "degraded"]).toContain(dbFreshJson.check.status);
    expect(dbFreshJson.check.checkedAt).toBeTruthy();

    const dbCached = await getService(
      makeReq("http://localhost:3000/api/tech/services/database", { cookie: viewerCookie }),
      { params: { service: "database" } }
    );
    expect(dbCached.status).toBe(200);
    const dbCachedJson = await dbCached.json();
    expect(dbCachedJson.check.cached).toBe(true);

    const cfRes = await getService(
      makeReq("http://localhost:3000/api/tech/services/cashfree", { cookie: devCookie }),
      { params: { service: "cashfree" } }
    );
    expect(cfRes.status).toBe(200);
    const cfJson = await cfRes.json();
    expect(["up", "degraded", "down", "not_configured"]).toContain(cfJson.check.status);
    expect(cfJson.check.data.mode).toBeTruthy();
  });
});
