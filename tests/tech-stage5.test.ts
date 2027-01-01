import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import prisma from "@/lib/db/prisma";
import { createTechSession, TECH_COOKIE_NAME } from "@/lib/tech/auth";
import { recordTechLog } from "@/lib/tech/logs";
import { GET as getSecurity, POST as refreshSecurity } from "@/app/api/tech/security/route";

const TEST_DOMAIN = "district19-tech-s5.local";

function makeReq(url: string, opts: { method?: string; cookie?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    "x-forwarded-for": "10.98.8.40",
  };
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  return new Request(url, {
    method: opts.method || "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

describe("Stage 5: Security Headers, Rate Limits, PII Masking & Searchable Logs", () => {
  let viewerCookie = "";
  const createdUserIds: string[] = [];
  const marker = `stage5-mask-check-${Date.now()}`;

  beforeAll(async () => {
    const hash = await bcrypt.hash("Stage5StrongPass#2027", 10);
    const viewer = await prisma.techUser.create({
      data: { name: "S5 Viewer", email: `s5-view-${Date.now()}@${TEST_DOMAIN}`, role: "VIEWER", passwordHash: hash, twoFactorEnabled: true, isActive: true },
    });
    createdUserIds.push(viewer.id);
    viewerCookie = `${TECH_COOKIE_NAME}=${(await createTechSession({ techUser: viewer, req: makeReq("http://localhost:3000") })).token}`;

    await recordTechLog({
      level: "SECURITY",
      category: "auth",
      message: `${marker} email customer.pii@example.com phone 9876543210`,
      ip: "203.0.113.77",
      actorEmail: "secret.user@district19.in",
      metadata: {
        secret: "SUPER_SECRET_NEVER_PRINT",
        token: "RAW_JWT_NEVER_PRINT",
        note: "ok",
      },
    });
  });

  afterAll(async () => {
    await prisma.techLogEntry.deleteMany({ where: { message: { contains: marker } } });
    if (createdUserIds.length > 0) {
      await prisma.techUser.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  });

  it("masks PII and secret keys in logs and enforces Viewer read-only guard on live header rescan", async () => {
    const unauth = await getSecurity(makeReq("http://localhost:3000/api/tech/security"));
    expect(unauth.status).toBe(401);

    const viewerRefresh = await refreshSecurity(
      makeReq("http://localhost:3000/api/tech/security", { method: "POST", cookie: viewerCookie, body: {} })
    );
    expect(viewerRefresh.status).toBe(403);

    const res = await getSecurity(
      makeReq(`http://localhost:3000/api/tech/security?q=${encodeURIComponent(marker)}`, {
        cookie: viewerCookie,
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();

    expect(Array.isArray(json.logs)).toBe(true);
    expect(json.logs.length).toBe(1);
    const log = json.logs[0];
    expect(log.message).not.toContain("customer.pii@example.com");
    expect(log.message).not.toContain("9876543210");
    expect(log.ipMasked).not.toBe("203.0.113.77");
    expect(log.actorMasked).not.toBe("secret.user@district19.in");
    expect(log.metadataJson).not.toContain("SUPER_SECRET_NEVER_PRINT");
    expect(log.metadataJson).not.toContain("RAW_JWT_NEVER_PRINT");
    expect(log.metadataJson).toContain("[REDACTED]");
    expect(json.headerCheck).toBeDefined();
  });
});
