import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import prisma from "@/lib/db/prisma";
import { createTechSession, TECH_COOKIE_NAME } from "@/lib/tech/auth";
import { GET as getReleases, POST as refreshReleases } from "@/app/api/tech/releases/route";
import { GET as getVersions } from "@/app/api/tech/versions/route";
import { GET as getHealth } from "@/app/api/tech/health/route";

const TEST_DOMAIN = "district19-tech-s3.local";

function makeReq(url: string, opts: { method?: string; cookie?: string } = {}) {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    "x-forwarded-for": "10.98.6.20",
  };
  if (opts.cookie) headers.cookie = opts.cookie;
  return new Request(url, { method: opts.method || "GET", headers });
}

describe("Stage 3: Git Releases, Package Versions/CVEs & Health Checks", () => {
  let devCookie = "";
  let viewerCookie = "";
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const hash = await bcrypt.hash("Stage3StrongPass#2027", 10);
    const dev = await prisma.techUser.create({
      data: { name: "S3 Dev", email: `s3-dev-${Date.now()}@${TEST_DOMAIN}`, role: "DEVELOPER", passwordHash: hash, twoFactorEnabled: true, isActive: true },
    });
    const viewer = await prisma.techUser.create({
      data: { name: "S3 Viewer", email: `s3-view-${Date.now()}@${TEST_DOMAIN}`, role: "VIEWER", passwordHash: hash, twoFactorEnabled: true, isActive: true },
    });
    createdUserIds.push(dev.id, viewer.id);
    const req = makeReq("http://localhost:3000");
    devCookie = `${TECH_COOKIE_NAME}=${(await createTechSession({ techUser: dev, req })).token}`;
    viewerCookie = `${TECH_COOKIE_NAME}=${(await createTechSession({ techUser: viewer, req })).token}`;
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.techUser.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.rateLimitAttempt.deleteMany({ where: { key: { startsWith: "tech-" } } });
  });

  it("checks releases parity, package versions/OSV audit, and health telemetry while enforcing RBAC", async () => {
    const unauth = await getReleases(makeReq("http://localhost:3000/api/tech/releases"));
    expect(unauth.status).toBe(401);

    const viewerRefresh = await refreshReleases(
      makeReq("http://localhost:3000/api/tech/releases", { method: "POST", cookie: viewerCookie })
    );
    expect(viewerRefresh.status).toBe(403);

    const relRes = await getReleases(
      makeReq("http://localhost:3000/api/tech/releases", { cookie: devCookie })
    );
    expect(relRes.status).toBe(200);
    const relJson = await relRes.json();
    expect(relJson.check.data.repo).toBeTruthy();

    const verRes = await getVersions(
      makeReq("http://localhost:3000/api/tech/versions", { cookie: viewerCookie })
    );
    expect(verRes.status).toBe(200);
    const verJson = await verRes.json();
    expect(Array.isArray(verJson.check.data.packages)).toBe(true);
    expect(verJson.check.data.packages.length).toBeGreaterThan(5);
    expect(verJson.check.data.nodeVersion).toBeTruthy();

    const hRes = await getHealth(
      makeReq("http://localhost:3000/api/tech/health", { cookie: viewerCookie })
    );
    expect(hRes.status).toBe(200);
    const hJson = await hRes.json();
    expect(["up", "degraded"]).toContain(hJson.check.data.database.status);
    expect(Array.isArray(hJson.check.data.backgroundJobs)).toBe(true);
  });
});
