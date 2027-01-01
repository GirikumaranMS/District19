import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import prisma from "@/lib/db/prisma";
import { createTechSession, TECH_COOKIE_NAME } from "@/lib/tech/auth";
import { openOrDeduplicateIncident, resolveIncidentsByFingerprint } from "@/lib/tech/alerts";
import { GET as getAlerts, POST as postAlertAction } from "@/app/api/tech/alerts/route";
import { GET as getUptimePing, POST as postUptimePing } from "@/app/api/tech/uptime-ping/route";

const TEST_DOMAIN = "district19-tech-s4.local";

function makeReq(url: string, opts: { method?: string; cookie?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    "x-forwarded-for": "10.98.7.30",
    ...(opts.headers || {}),
  };
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  return new Request(url, {
    method: opts.method || "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

describe("Stage 4: Alerts Lifecycle, RBAC & External Uptime Ping", () => {
  let devCookie = "";
  let viewerCookie = "";
  const createdUserIds: string[] = [];
  const testFp = `test:stage4:${Date.now()}`;

  beforeAll(async () => {
    const hash = await bcrypt.hash("Stage4StrongPass#2027", 10);
    const dev = await prisma.techUser.create({
      data: { name: "S4 Dev", email: `s4-dev-${Date.now()}@${TEST_DOMAIN}`, role: "DEVELOPER", passwordHash: hash, twoFactorEnabled: true, isActive: true },
    });
    const viewer = await prisma.techUser.create({
      data: { name: "S4 Viewer", email: `s4-view-${Date.now()}@${TEST_DOMAIN}`, role: "VIEWER", passwordHash: hash, twoFactorEnabled: true, isActive: true },
    });
    createdUserIds.push(dev.id, viewer.id);
    const req = makeReq("http://localhost:3000");
    devCookie = `${TECH_COOKIE_NAME}=${(await createTechSession({ techUser: dev, req })).token}`;
    viewerCookie = `${TECH_COOKIE_NAME}=${(await createTechSession({ techUser: viewer, req })).token}`;
  });

  afterAll(async () => {
    await prisma.techIncident.deleteMany({
      where: { fingerprint: { in: [testFp, "external:uptime"] } },
    });
    await prisma.techLogEntry.deleteMany({
      where: {
        OR: [
          { category: "uptime", message: { contains: "test-runner" } },
          { message: { contains: testFp } },
        ],
      },
    });
    if (createdUserIds.length > 0) {
      await prisma.techUser.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  });

  it("deduplicates incidents, restricts acknowledge/resolve to Developer, and authenticates uptime ping", async () => {
    const first = await openOrDeduplicateIncident({
      fingerprint: testFp,
      service: "domain",
      severity: "WARNING",
      title: `SSL warning ${testFp}`,
      message: "14 days left",
    });
    expect(first.created).toBe(true);

    const dup = await openOrDeduplicateIncident({
      fingerprint: testFp,
      service: "domain",
      severity: "WARNING",
      title: `SSL warning ${testFp}`,
      message: "14 days left",
    });
    expect(dup.created).toBe(false);

    // Viewer can read alerts but gets 403 trying to acknowledge/resolve
    const viewerList = await getAlerts(
      makeReq("http://localhost:3000/api/tech/alerts", { cookie: viewerCookie })
    );
    expect(viewerList.status).toBe(200);
    const viewerAck = await postAlertAction(
      makeReq("http://localhost:3000/api/tech/alerts", {
        method: "POST",
        cookie: viewerCookie,
        body: { action: "acknowledge", id: first.incident.id },
      })
    );
    expect(viewerAck.status).toBe(403);

    // Developer acknowledges then resolves
    const devAck = await postAlertAction(
      makeReq("http://localhost:3000/api/tech/alerts", {
        method: "POST",
        cookie: devCookie,
        body: { action: "acknowledge", id: first.incident.id },
      })
    );
    expect(devAck.status).toBe(200);
    const ackJson = await devAck.json();
    expect(ackJson.incident.status).toBe("ACKNOWLEDGED");

    const resolvedCount = await resolveIncidentsByFingerprint(testFp, "test-suite");
    expect(resolvedCount).toBe(1);

    // Uptime ping endpoint: GET rejected (405), missing/bad secret rejected (401/503)
    const getPing = await getUptimePing();
    expect(getPing.status).toBe(405);

    const badSecretPing = await postUptimePing(
      makeReq("http://localhost:3000/api/tech/uptime-ping", {
        method: "POST",
        headers: { "x-uptime-secret": "wrong-secret" },
        body: { status: "up", httpStatus: 200, latencyMs: 50, source: "test-runner" },
      })
    );
    expect([401, 503]).toContain(badSecretPing.status);
  });
});
