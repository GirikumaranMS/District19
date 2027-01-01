import crypto from "crypto";
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import prisma from "@/lib/db/prisma";
import { signToken } from "@/lib/auth/jwt";
import {
  TECH_COOKIE_NAME,
  TECH_SETUP_COOKIE_NAME,
  requireTechRole,
  validateTechPasswordStrength,
} from "@/lib/tech/auth";
import { POST as techLogin } from "@/app/api/tech/auth/login/route";
import { POST as techEnroll2fa } from "@/app/api/tech/auth/enroll-2fa/route";
import { GET as techMe } from "@/app/api/tech/auth/me/route";
import { POST as techLogout } from "@/app/api/tech/auth/logout/route";

const TEST_DOMAIN = "district19-tech-test.local";

function computeTotp(base32Secret: string, stepOffset = 0): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = base32Secret.replace(/=+$/, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const key = Buffer.from(bytes);
  const counter = Math.floor(Date.now() / 1000 / 30) + stepOffset;
  const buf = Buffer.alloc(8);
  buf.writeBigInt64BE(BigInt(counter));
  const digest = crypto.createHmac("sha1", key).update(buf).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const bin =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(bin % 1_000_000).padStart(6, "0");
}

function extractSetCookies(res: Response): Record<string, string> {
  const map: Record<string, string> = {};
  const list =
    typeof (res.headers as any).getSetCookie === "function"
      ? (res.headers as any).getSetCookie()
      : res.headers.get("set-cookie")
        ? [res.headers.get("set-cookie")!]
        : [];
  for (const line of list) {
    const first = line.split(";")[0];
    const eq = first.indexOf("=");
    if (eq > 0) {
      map[first.slice(0, eq).trim()] = first.slice(eq + 1).trim();
    }
  }
  return map;
}

describe("Stage 1: /tech Auth, 2FA, Recovery Codes, Lockout, 30m Idle Timeout & RBAC", () => {
  const devEmail = `dev-${Date.now()}@${TEST_DOMAIN}`;
  const viewerEmail = `viewer-${Date.now()}@${TEST_DOMAIN}`;
  const lockEmail = `lock-${Date.now()}@${TEST_DOMAIN}`;
  const strongPassword = "D19!TechStrong#2027";
  const createdEmails = [devEmail, viewerEmail, lockEmail];
  let createdCustomerId = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash(strongPassword, 10);
    await prisma.techUser.createMany({
      data: [
        { name: "Dev Lead", email: devEmail, role: "DEVELOPER", passwordHash: hash, isActive: true },
        { name: "Ops Viewer", email: viewerEmail, role: "VIEWER", passwordHash: hash, isActive: true },
        { name: "Lock Target", email: lockEmail, role: "VIEWER", passwordHash: hash, isActive: true },
      ],
    });
    const cust = await prisma.user.create({
      data: {
        name: "Store Customer",
        email: `cust-tech-iso-${Date.now()}@${TEST_DOMAIN}`,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
      },
    });
    createdCustomerId = cust.id;
  });

  afterAll(async () => {
    await prisma.techUser.deleteMany({ where: { email: { in: createdEmails } } });
    await prisma.rateLimitAttempt.deleteMany({
      where: {
        OR: [
          ...createdEmails.map((e) => ({ key: `tech_email:${e}` })),
          { key: { startsWith: "tech_ip:10.99." } },
        ],
      },
    });
    await prisma.techLogEntry.deleteMany({
      where: { actorMasked: { contains: TEST_DOMAIN } },
    });
    if (createdCustomerId) {
      await prisma.user.deleteMany({ where: { id: createdCustomerId } });
    }
  });

  it("enforces strong password rules for CLI bootstrapping", () => {
    expect(validateTechPasswordStrength("short")).not.toBeNull();
    expect(validateTechPasswordStrength("alllowercase1234!")).not.toBeNull();
    expect(validateTechPasswordStrength("NoDigitsHere!!!!")).not.toBeNull();
    expect(validateTechPasswordStrength(strongPassword)).toBeNull();
  });

  it("blocks cross-origin CSRF, locks out after 5 failed logins, and writes masked security logs", async () => {
    const csrfBlocked = await techLogin(
      new Request("http://localhost:3000/api/tech/auth/login", {
        method: "POST",
        headers: {
          origin: "https://evil.example.com",
          "content-type": "application/json",
        },
        body: JSON.stringify({ email: lockEmail, password: "WrongPassword1!" }),
      })
    );
    expect(csrfBlocked.status).toBe(403);

    const ip = `10.99.${Math.floor(Math.random() * 200) + 1}.5`;
    let lastStatus = 0;
    for (let i = 0; i < 5; i++) {
      const res = await techLogin(
        new Request("http://localhost:3000/api/tech/auth/login", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            "x-forwarded-for": ip,
            "content-type": "application/json",
          },
          body: JSON.stringify({ email: lockEmail, password: "WrongPassword1!" }),
        })
      );
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);

    const blockedEvenValid = await techLogin(
      new Request("http://localhost:3000/api/tech/auth/login", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "x-forwarded-for": ip,
          "content-type": "application/json",
        },
        body: JSON.stringify({ email: lockEmail, password: strongPassword }),
      })
    );
    expect(blockedEvenValid.status).toBe(429);

    const logs = await prisma.techLogEntry.findMany({
      where: { category: "auth", level: "SECURITY" },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].ipHash).not.toBe(ip);
  });

  it("enforces mandatory 2FA enrollment, recovery code login, 30-min idle timeout, RBAC, and logout", async () => {
    const devIp = `10.99.10.${Math.floor(Math.random() * 200) + 1}`;
    // 1. First login prompts mandatory 2FA enrollment without issuing session cookie
    const step1 = await techLogin(
      new Request("http://localhost:3000/api/tech/auth/login", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "x-forwarded-for": devIp,
          "content-type": "application/json",
        },
        body: JSON.stringify({ email: devEmail, password: strongPassword }),
      })
    );
    expect(step1.status).toBe(200);
    const step1Json = await step1.json();
    expect(step1Json.requires2FASetup).toBe(true);
    expect(step1Json.manualSecret).toBeTruthy();
    const setupCookies = extractSetCookies(step1);
    expect(setupCookies[TECH_COOKIE_NAME]).toBeUndefined();
    expect(setupCookies[TECH_SETUP_COOKIE_NAME]).toBeTruthy();

    // 2. Enroll 2FA using live TOTP code -> returns 8 recovery codes + sets session cookie
    const code1 = computeTotp(step1Json.manualSecret, 0);
    const enrollRes = await techEnroll2fa(
      new Request("http://localhost:3000/api/tech/auth/enroll-2fa", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "x-forwarded-for": devIp,
          cookie: `${TECH_SETUP_COOKIE_NAME}=${setupCookies[TECH_SETUP_COOKIE_NAME]}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ code: code1 }),
      })
    );
    expect(enrollRes.status).toBe(200);
    const enrollJson = await enrollRes.json();
    expect(enrollJson.success).toBe(true);
    expect(enrollJson.recoveryCodes.length).toBe(8);
    const sessionCookies = extractSetCookies(enrollRes);
    const devSessionCookie = `${TECH_COOKIE_NAME}=${sessionCookies[TECH_COOKIE_NAME]}`;

    // 3. Reusing the exact same TOTP code immediately should fail (anti-replay), while recovery code works
    const replayLogin = await techLogin(
      new Request("http://localhost:3000/api/tech/auth/login", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "x-forwarded-for": devIp,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          email: devEmail,
          password: strongPassword,
          twoFactorCode: code1,
        }),
      })
    );
    expect(replayLogin.status).toBe(401);

    const recoveryLogin = await techLogin(
      new Request("http://localhost:3000/api/tech/auth/login", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "x-forwarded-for": devIp,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          email: devEmail,
          password: strongPassword,
          recoveryCode: enrollJson.recoveryCodes[0],
        }),
      })
    );
    expect(recoveryLogin.status).toBe(200);
    const recoveryJson = await recoveryLogin.json();
    expect(recoveryJson.user.remainingRecoveryCodes).toBe(7);

    // 4. Verify DEVELOPER RBAC passes both VIEWER and DEVELOPER guards; /me returns active user
    const meOk = await techMe(
      new Request("http://localhost:3000/api/tech/auth/me", {
        headers: { cookie: devSessionCookie },
      })
    );
    expect(meOk.status).toBe(200);
    const rbacDev = await requireTechRole(
      "DEVELOPER",
      new Request("http://localhost:3000/api/tech/test", { headers: { cookie: devSessionCookie } })
    );
    expect(rbacDev.errorResponse).toBeNull();

    // 5. Storefront customer token is rejected by /tech RBAC
    const customerJwt = signToken({
      userId: createdCustomerId,
      email: "cust@district19.in",
      name: "Customer",
      role: "CUSTOMER",
    });
    const fakeTechFromCustomer = await requireTechRole(
      "VIEWER",
      new Request("http://localhost:3000/api/tech/test", {
        headers: { cookie: `${TECH_COOKIE_NAME}=${customerJwt}` },
      })
    );
    expect(fakeTechFromCustomer.errorResponse?.status).toBe(401);

    // 6. Test 30-minute idle timeout enforcement
    const devUserDb = await prisma.techUser.findUnique({ where: { email: devEmail } });
    await prisma.techSession.updateMany({
      where: { techUserId: devUserDb!.id },
      data: { lastActiveAt: new Date(Date.now() - 31 * 60 * 1000) },
    });
    const idleExpiredRes = await techMe(
      new Request("http://localhost:3000/api/tech/auth/me", {
        headers: { cookie: devSessionCookie },
      })
    );
    expect(idleExpiredRes.status).toBe(401);
    const idleJson = await idleExpiredRes.json();
    expect(idleJson.reason).toBe("idle_timeout");

    // 7. Enroll VIEWER & verify VIEWER passes VIEWER guard but gets 403 on DEVELOPER guard + logout revokes
    const viewerIp = `10.99.20.${Math.floor(Math.random() * 200) + 1}`;
    const vStep1 = await techLogin(
      new Request("http://localhost:3000/api/tech/auth/login", {
        method: "POST",
        headers: { origin: "http://localhost:3000", "x-forwarded-for": viewerIp, "content-type": "application/json" },
        body: JSON.stringify({ email: viewerEmail, password: strongPassword }),
      })
    );
    const vStep1Json = await vStep1.json();
    const vSetupCookies = extractSetCookies(vStep1);
    const vEnroll = await techEnroll2fa(
      new Request("http://localhost:3000/api/tech/auth/enroll-2fa", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "x-forwarded-for": viewerIp,
          cookie: `${TECH_SETUP_COOKIE_NAME}=${vSetupCookies[TECH_SETUP_COOKIE_NAME]}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ code: computeTotp(vStep1Json.manualSecret, 0) }),
      })
    );
    const vCookie = `${TECH_COOKIE_NAME}=${extractSetCookies(vEnroll)[TECH_COOKIE_NAME]}`;

    const viewerOk = await requireTechRole(
      "VIEWER",
      new Request("http://localhost:3000/api/tech/test", { headers: { cookie: vCookie } })
    );
    expect(viewerOk.errorResponse).toBeNull();

    const viewerForbidden = await requireTechRole(
      "DEVELOPER",
      new Request("http://localhost:3000/api/tech/test", { headers: { cookie: vCookie } })
    );
    expect(viewerForbidden.errorResponse?.status).toBe(403);

    const outRes = await techLogout(
      new Request("http://localhost:3000/api/tech/auth/logout", {
        method: "POST",
        headers: { origin: "http://localhost:3000", cookie: vCookie },
      })
    );
    expect(outRes.status).toBe(200);

    const afterLogout = await techMe(
      new Request("http://localhost:3000/api/tech/auth/me", {
        headers: { cookie: vCookie },
      })
    );
    expect(afterLogout.status).toBe(401);
  });
});
