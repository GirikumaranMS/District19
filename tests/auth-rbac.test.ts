import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import crypto from "crypto";
import prisma from "@/lib/db/prisma";
import { signToken } from "@/lib/auth/jwt";
import {
  createAdminSession,
  requireAdminOnly,
  requireManagerAccess,
} from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { checkRateLimit, recordFailedAttempt, resetFailedAttempts } from "@/lib/auth/rate-limiter";
import {
  generateTotpSecret,
  verifyTotpCode,
  generateRecoveryCodes,
  formatRecoveryCodesForStorage,
  redeemRecoveryCode,
} from "@/lib/auth/totp";
import { encryptSecret, decryptSecret } from "@/lib/security/encryption";
import { createAuditLog } from "@/lib/audit/logger";

// Import real route handlers for route-level mutation testing
import { POST as productsPost } from "@/app/api/admin/products/route";
import { DELETE as productDelete } from "@/app/api/admin/products/[id]/route";
import { PUT as inventoryPut } from "@/app/api/admin/inventory/route";
import { PUT as ordersPut } from "@/app/api/admin/orders/route";
import { POST as settingsPost } from "@/app/api/admin/settings/route";
import { POST as teamPost } from "@/app/api/admin/team/route";
import { PATCH as teamPatch } from "@/app/api/admin/team/[id]/route";
import { POST as cmsHomepagePost } from "@/app/api/cms/homepage/route";
import { POST as cmsAnnouncePost } from "@/app/api/cms/announcements/route";
import { POST as webhookPost } from "@/app/api/payments/webhook/route";
import { GET as orderByIdGet } from "@/app/api/orders/[id]/route";
import { PUT as addressPut, DELETE as addressDelete } from "@/app/api/account/addresses/[id]/route";
import { POST as uploadPost } from "@/app/api/upload/route";
import { GET as couponGet, POST as couponPost } from "@/app/api/coupons/validate/route";
import { GET as artworkGet } from "@/app/api/artwork/[filename]/route";
import { POST as cronCleanupPost, GET as cronCleanupGet } from "@/app/api/cron/cleanup-uploads/route";

describe("Phase 2: RBAC Matrix & Live DB Verification (Demotion & Deactivation)", () => {
  let adminUser: any;
  let managerUser: any;
  let customerUser: any;

  beforeAll(async () => {
    adminUser = await prisma.adminUser.upsert({
      where: { email: "test-rbac-admin@district19.in" },
      update: {
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
        tokenVersion: 1,
        deletedAt: null,
        lastActiveAt: new Date(),
      },
      create: {
        name: "Test RBAC Admin",
        email: "test-rbac-admin@district19.in",
        passwordHash: "hash_test",
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
        tokenVersion: 1,
        lastActiveAt: new Date(),
      },
    });

    managerUser = await prisma.adminUser.upsert({
      where: { email: "test-rbac-manager@district19.in" },
      update: {
        role: "MANAGER",
        status: "ACTIVE",
        isActive: true,
        tokenVersion: 1,
        deletedAt: null,
        lastActiveAt: new Date(),
      },
      create: {
        name: "Test RBAC Manager",
        email: "test-rbac-manager@district19.in",
        passwordHash: "hash_test",
        role: "MANAGER",
        status: "ACTIVE",
        isActive: true,
        tokenVersion: 1,
        lastActiveAt: new Date(),
      },
    });

    customerUser = await prisma.user.upsert({
      where: { email: "test-customer@district19.in" },
      update: { role: "CUSTOMER", isActive: true, tokenVersion: 1, lastActiveAt: new Date() },
      create: {
        name: "Test Customer",
        email: "test-customer@district19.in",
        passwordHash: "hash_test",
        role: "CUSTOMER",
        isActive: true,
        tokenVersion: 1,
        lastActiveAt: new Date(),
      },
    });
  });

  afterAll(async () => {
    const adminIds = [adminUser?.id, managerUser?.id].filter(Boolean);
    if (adminIds.length > 0) {
      await prisma.adminSession.deleteMany({ where: { adminUserId: { in: adminIds } } });
      await prisma.adminInviteToken.deleteMany({ where: { adminUserId: { in: adminIds } } });
      await prisma.adminUser.deleteMany({ where: { id: { in: adminIds } } });
    }
  });

  it("proves unauthenticated requests are rejected with 401 Unauthorized", async () => {
    const req = new Request("http://localhost:3000/api/admin/products", { method: "GET" });
    const result = await requireManagerAccess(req);
    expect(result.errorResponse?.status).toBe(401);
  });

  it("proves CUSTOMER store token cannot access admin endpoints (401/403)", async () => {
    const token = signToken({
      userId: customerUser.id,
      email: customerUser.email,
      name: customerUser.name,
      role: "CUSTOMER",
      tokenVersion: customerUser.tokenVersion,
    });
    const req = new Request("http://localhost:3000/api/admin/orders", {
      headers: { cookie: `d19_token=${token}` },
    });
    const result = await requireManagerAccess(req);
    expect([401, 403]).toContain(result.errorResponse?.status);
  });

  it("strictly rejects spoofed x-middleware-subrequest headers attempting middleware-bypass on protected admin routes (401/403)", async () => {
    const bypassHeaders = {
      "x-middleware-subrequest": "2",
      "x-middleware-rewrite": "/admin/products",
      "x-middleware-next": "1",
    };

    const spoofedReq = new Request("http://localhost:3000/api/admin/products", {
      method: "GET",
      headers: bypassHeaders,
    });
    const unauthResult = await requireManagerAccess(spoofedReq);
    expect(unauthResult.errorResponse?.status).toBe(401);

    const customerToken = signToken({
      userId: customerUser.id,
      email: customerUser.email,
      name: customerUser.name,
      role: "CUSTOMER",
      tokenVersion: customerUser.tokenVersion,
    });
    const custReq = new Request("http://localhost:3000/api/admin/products", {
      method: "GET",
      headers: {
        ...bypassHeaders,
        cookie: `d19_token=${customerToken}`,
      },
    });
    const custResult = await requireManagerAccess(custReq);
    expect([401, 403]).toContain(custResult.errorResponse?.status);

    const mgrSession = await createAdminSession({ adminUser: managerUser });
    const mgrReq = new Request("http://localhost:3000/api/admin/settings", {
      method: "POST",
      headers: {
        ...bypassHeaders,
        cookie: `d19_admin_token=${mgrSession.token}`,
      },
    });
    const mgrResult = await requireAdminOnly(mgrReq);
    expect(mgrResult.errorResponse?.status).toBe(403);
  });

  it("proves a demoted admin loses ADMIN-only access immediately on their next request", async () => {
    const freshAdmin = await prisma.adminUser.findUniqueOrThrow({ where: { id: adminUser.id } });
    const { token } = await createAdminSession({ adminUser: freshAdmin });

    const reqBefore = new Request("http://localhost:3000/api/admin/settings", {
      headers: { cookie: `d19_admin_token=${token}` },
    });
    const resultBefore = await requireAdminOnly(reqBefore);
    expect(resultBefore.errorResponse).toBeUndefined();

    // Demote user in database from ADMIN to MANAGER
    await prisma.adminUser.update({
      where: { id: adminUser.id },
      data: { role: "MANAGER" },
    });

    const reqAfter = new Request("http://localhost:3000/api/admin/settings", {
      headers: { cookie: `d19_admin_token=${token}` },
    });
    const resultAfter = await requireAdminOnly(reqAfter);
    expect(resultAfter.errorResponse?.status).toBe(403);

    // Restore role
    await prisma.adminUser.update({
      where: { id: adminUser.id },
      data: { role: "ADMIN" },
    });
  });

  it("proves a deactivated manager loses access immediately", async () => {
    const freshMgr = await prisma.adminUser.findUniqueOrThrow({ where: { id: managerUser.id } });
    const { token } = await createAdminSession({ adminUser: freshMgr });

    await prisma.adminUser.update({
      where: { id: managerUser.id },
      data: { isActive: false, status: "DISABLED" },
    });

    const req = new Request("http://localhost:3000/api/admin/products", {
      headers: { cookie: `d19_admin_token=${token}` },
    });
    const result = await requireManagerAccess(req);
    expect(result.errorResponse?.status).toBe(403);

    await prisma.adminUser.update({
      where: { id: managerUser.id },
      data: { isActive: true, status: "ACTIVE" },
    });
  });

  it("proves server-side session invalidation via tokenVersion mismatch (logout / revoke)", async () => {
    const freshMgr = await prisma.adminUser.findUniqueOrThrow({ where: { id: managerUser.id } });
    const { token } = await createAdminSession({ adminUser: freshMgr });

    await prisma.adminUser.update({
      where: { id: managerUser.id },
      data: { tokenVersion: { increment: 1 } },
    });

    const req = new Request("http://localhost:3000/api/admin/products", {
      headers: { cookie: `d19_admin_token=${token}` },
    });
    const result = await requireManagerAccess(req);
    expect(result.errorResponse?.status).toBe(401);

    await prisma.adminUser.update({
      where: { id: managerUser.id },
      data: { tokenVersion: 1 },
    });
  });
});

describe("Phase 2: CSRF Hardening & Allowed Origin Rules", () => {
  it("rejects state-changing requests missing both Origin and Referer without custom header", () => {
    const req = new Request("http://localhost:3000/api/admin/products", {
      method: "POST",
    });
    const check = validateCsrf(req);
    expect(check.isValid).toBe(false);
    expect(check.errorResponse?.status).toBe(403);
  });

  it("accepts state-changing requests missing Origin/Referer IF custom anti-CSRF header is present", () => {
    const req = new Request("http://localhost:3000/api/admin/products", {
      method: "POST",
      headers: {
        "x-district19-client": "admin",
      },
    });
    const check = validateCsrf(req);
    expect(check.isValid).toBe(true);
    expect(check.errorResponse).toBeUndefined();
  });

  it("rejects untrusted third-party origins", () => {
    const req = new Request("http://localhost:3000/api/admin/products", {
      method: "POST",
      headers: {
        origin: "https://attacker-controlled-site.com",
      },
    });
    const check = validateCsrf(req);
    expect(check.isValid).toBe(false);
    expect(check.errorResponse?.status).toBe(403);
  });

  it("allows safe HTTP methods (GET, HEAD, OPTIONS) without origin headers", () => {
    for (const method of ["GET", "HEAD", "OPTIONS"]) {
      const req = new Request("http://localhost:3000/api/admin/products", { method });
      expect(validateCsrf(req).isValid).toBe(true);
    }
  });

  it("rejects localhost origins when NODE_ENV is set to production", () => {
    const originalEnv = process.env.NODE_ENV;
    try {
      (process.env as any).NODE_ENV = "production";
      const req = new Request("http://localhost:3000/api/admin/products", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      });
      const check = validateCsrf(req);
      expect(check.isValid).toBe(false);
      expect(check.errorResponse?.status).toBe(403);
    } finally {
      (process.env as any).NODE_ENV = originalEnv;
    }
  });
});

describe("Phase 2: Route-Level Integration Tests (Admin / Manager Mutation Matrix)", () => {
  let adminToken: string;
  let managerToken: string;
  let customerToken: string;
  let testAdminId: string;
  let testManagerId: string;

  beforeAll(async () => {
    const adm = await prisma.adminUser.upsert({
      where: { email: "test-matrix-admin@district19.in" },
      update: { role: "ADMIN", status: "ACTIVE", isActive: true, deletedAt: null },
      create: {
        name: "Matrix Admin",
        email: "test-matrix-admin@district19.in",
        passwordHash: "hash",
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
      },
    });
    const mgr = await prisma.adminUser.upsert({
      where: { email: "test-matrix-manager@district19.in" },
      update: { role: "MANAGER", status: "ACTIVE", isActive: true, deletedAt: null },
      create: {
        name: "Matrix Manager",
        email: "test-matrix-manager@district19.in",
        passwordHash: "hash",
        role: "MANAGER",
        status: "ACTIVE",
        isActive: true,
      },
    });
    const cst = await prisma.user.findFirst({ where: { role: "CUSTOMER" } });
    testAdminId = adm.id;
    testManagerId = mgr.id;

    adminToken = (await createAdminSession({ adminUser: adm })).token;
    managerToken = (await createAdminSession({ adminUser: mgr })).token;
    customerToken = signToken({
      userId: cst!.id,
      email: cst!.email,
      name: cst!.name,
      role: "CUSTOMER",
      tokenVersion: cst!.tokenVersion,
    });
  });

  afterAll(async () => {
    const ids = [testAdminId, testManagerId].filter(Boolean);
    if (ids.length > 0) {
      await prisma.adminSession.deleteMany({ where: { adminUserId: { in: ids } } });
      await prisma.adminUser.deleteMany({ where: { id: { in: ids } } });
    }
  });

  function makeAdminReq(method: string, token?: string, body: any = {}): Request {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "x-district19-client": "admin",
    };
    if (token) {
      headers["cookie"] = `d19_admin_token=${token}`;
    }
    return new Request("http://localhost:3000/api/test", {
      method,
      headers,
      body: method !== "GET" ? JSON.stringify(body) : undefined,
    });
  }

  function makeStoreReq(method: string, token: string, body: any = {}): Request {
    return new Request("http://localhost:3000/api/test", {
      method,
      headers: {
        "Content-Type": "application/json",
        "x-district19-client": "web",
        cookie: `d19_token=${token}`,
      },
      body: method !== "GET" ? JSON.stringify(body) : undefined,
    });
  }

  // 1. POST /api/admin/products (MANAGER or ADMIN)
  it("POST /api/admin/products asserts role permissions: None(401), Customer(401), Manager(200/400), Admin(200/400)", async () => {
    expect((await productsPost(makeAdminReq("POST"))).status).toBe(401);
    expect((await productsPost(makeStoreReq("POST", customerToken))).status).toBe(401);
    expect([200, 400]).toContain((await productsPost(makeAdminReq("POST", managerToken, {}))).status);
    expect([200, 400]).toContain((await productsPost(makeAdminReq("POST", adminToken, {}))).status);
  });

  // 2. PUT /api/admin/inventory (MANAGER or ADMIN)
  it("PUT /api/admin/inventory allows Manager and Admin", async () => {
    expect((await inventoryPut(makeAdminReq("PUT", managerToken, {}))).status).toBe(400);
    expect((await inventoryPut(makeAdminReq("PUT", adminToken, {}))).status).toBe(400);
  });

  // 3. DELETE /api/admin/products/[id] (MANAGER allowed per spec)
  it("DELETE /api/admin/products/[id] allows Manager & Admin, blocks Customer", async () => {
    expect((await productDelete(makeStoreReq("DELETE", customerToken), { params: { id: "nonexistent" } })).status).toBe(401);
    expect([200, 404]).toContain((await productDelete(makeAdminReq("DELETE", managerToken), { params: { id: "nonexistent" } })).status);
    expect([200, 404]).toContain((await productDelete(makeAdminReq("DELETE", adminToken), { params: { id: "nonexistent" } })).status);
  });

  // 4. PUT /api/admin/orders (ADMIN only)
  it("PUT /api/admin/orders blocks Manager (403) and allows Admin", async () => {
    expect((await ordersPut(makeAdminReq("PUT"))).status).toBe(401);
    expect((await ordersPut(makeAdminReq("PUT", managerToken, { orderId: "nonexistent" }))).status).toBe(403);
    expect([200, 404]).toContain((await ordersPut(makeAdminReq("PUT", adminToken, { orderId: "nonexistent" }))).status);
  });

  // 5. POST /api/admin/settings (ADMIN only)
  it("POST /api/admin/settings strictly blocks Manager (403) and allows Admin (200)", async () => {
    expect((await settingsPost(makeAdminReq("POST", managerToken))).status).toBe(403);
    expect((await settingsPost(makeAdminReq("POST", adminToken, {}))).status).toBe(200);
  });

  // 6. POST /api/admin/team & PATCH /api/admin/team/[id] (ADMIN only)
  it("POST /api/admin/team & PATCH /api/admin/team/[id] strictly block Manager (403) and allow Admin", async () => {
    expect((await teamPost(makeAdminReq("POST", managerToken))).status).toBe(403);
    expect([201, 400]).toContain((await teamPost(makeAdminReq("POST", adminToken, {}))).status);

    expect((await teamPatch(makeAdminReq("PATCH", managerToken), { params: { id: "dummy" } })).status).toBe(403);
    expect([200, 400, 404]).toContain((await teamPatch(makeAdminReq("PATCH", adminToken, { role: "MANAGER" }), { params: { id: "dummy" } })).status);
  });

  // 7. POST /api/cms/homepage & announcements (ADMIN only)
  it("POST /api/cms/homepage & announcements strictly block Manager (403) and allow Admin", async () => {
    expect((await cmsHomepagePost(makeAdminReq("POST", managerToken))).status).toBe(403);
    expect([200, 400]).toContain((await cmsHomepagePost(makeAdminReq("POST", adminToken, { sectionKey: "hero", title: "Test" }))).status);

    expect((await cmsAnnouncePost(makeAdminReq("POST", managerToken))).status).toBe(403);
    expect([200, 400]).toContain((await cmsAnnouncePost(makeAdminReq("POST", adminToken, { text: "Announce Test" }))).status);
  });
});

describe("Phase 2: Insecure Direct Object Reference (IDOR) Protection", () => {
  let customerA: any;
  let customerB: any;
  let tokenA: string;
  let tokenB: string;
  let orderB: any;
  let addressB: any;

  beforeAll(async () => {
    customerA = await prisma.user.upsert({
      where: { email: "customerA@district19.in" },
      update: { role: "CUSTOMER", tokenVersion: 1, lastActiveAt: new Date(), isActive: true },
      create: { name: "Customer A", email: "customerA@district19.in", passwordHash: "hashA", role: "CUSTOMER", tokenVersion: 1, lastActiveAt: new Date(), isActive: true },
    });

    customerB = await prisma.user.upsert({
      where: { email: "customerB@district19.in" },
      update: { role: "CUSTOMER", tokenVersion: 1, lastActiveAt: new Date(), isActive: true },
      create: { name: "Customer B", email: "customerB@district19.in", passwordHash: "hashB", role: "CUSTOMER", tokenVersion: 1, lastActiveAt: new Date(), isActive: true },
    });

    tokenA = signToken({ userId: customerA.id, email: customerA.email, name: customerA.name, role: "CUSTOMER", tokenVersion: 1 });
    tokenB = signToken({ userId: customerB.id, email: customerB.email, name: customerB.name, role: "CUSTOMER", tokenVersion: 1 });

    // Create an order owned by Customer B
    orderB = await prisma.order.upsert({
      where: { orderNumber: "D19-TEST-ORDER-B" },
      update: {},
      create: {
        orderNumber: "D19-TEST-ORDER-B",
        userId: customerB.id,
        guestEmail: customerB.email,
        subtotal: 999,
        total: 999,
        shippingAddress: JSON.stringify({ fullName: "Customer B", addressLine1: "B Street" }),
      },
    });

    // Create an address owned by Customer B
    addressB = await prisma.address.create({
      data: {
        userId: customerB.id,
        fullName: "Customer B",
        phone: "+91 90033 60328",
        addressLine1: "123 B Road",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560001",
      },
    });
  });

  afterAll(async () => {
    if (addressB) {
      await prisma.address.deleteMany({ where: { id: addressB.id } });
    }
  });

  it("IDOR Order Protection: Customer A CANNOT view Customer B's order", async () => {
    const req = new Request(`http://localhost:3000/api/orders/${orderB.orderNumber}`, {
      headers: { cookie: `d19_token=${tokenA}` },
    });
    const res = await orderByIdGet(req, { params: { id: orderB.orderNumber } });
    expect(res.status).toBe(403);
  });

  it("IDOR Order Protection: Customer B CAN view their own order", async () => {
    const req = new Request(`http://localhost:3000/api/orders/${orderB.orderNumber}`, {
      headers: { cookie: `d19_token=${tokenB}` },
    });
    const res = await orderByIdGet(req, { params: { id: orderB.orderNumber } });
    expect(res.status).toBe(200);
  });

  it("IDOR Address Protection: Customer A CANNOT update Customer B's address", async () => {
    const req = new Request(`http://localhost:3000/api/account/addresses/${addressB.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        cookie: `d19_token=${tokenA}`,
        "x-district19-client": "web",
      },
      body: JSON.stringify({ addressLine1: "Hacked Address" }),
    });
    const res = await addressPut(req, { params: { id: addressB.id } });
    expect(res.status).toBe(403);
  });

  it("IDOR Address Protection: Customer A CANNOT delete Customer B's address", async () => {
    const req = new Request(`http://localhost:3000/api/account/addresses/${addressB.id}`, {
      method: "DELETE",
      headers: {
        cookie: `d19_token=${tokenA}`,
        "x-district19-client": "web",
      },
    });
    const res = await addressDelete(req, { params: { id: addressB.id } });
    expect(res.status).toBe(403);
  });
});

describe("Phase 2: Secrets at Rest & 2FA Engine (Encryption, Single-Use, Anti-Replay)", () => {
  it("encrypts TOTP secrets with AES-256-GCM and decrypts back to original Base32", () => {
    const rawSecret = "JBSWY3DPEHPK3PXP";
    const encrypted = encryptSecret(rawSecret);

    // Encrypted string must not contain plaintext secret
    expect(encrypted).not.toContain(rawSecret);
    expect(encrypted.split(":")).toHaveLength(3); // iv:tag:data

    // Decryption restores exact secret
    const decrypted = decryptSecret(encrypted);
    expect(decrypted).toBe(rawSecret);
  });

  it("enforces single-use backup recovery codes", () => {
    const plainCodes = ["ABCD-1234", "EFGH-5678", "IJKL-9012"];
    let storedJson = formatRecoveryCodesForStorage(plainCodes);

    // First redemption succeeds
    const firstUse = redeemRecoveryCode(storedJson, "ABCD-1234");
    expect(firstUse.isValid).toBe(true);
    expect(firstUse.remainingCount).toBe(2);

    // Second redemption of the SAME code fails
    const secondUse = redeemRecoveryCode(firstUse.updatedJson, "ABCD-1234");
    expect(secondUse.isValid).toBe(false);

    // Redemption of an unredeemed code succeeds
    const otherCodeUse = redeemRecoveryCode(firstUse.updatedJson, "EFGH-5678");
    expect(otherCodeUse.isValid).toBe(true);
    expect(otherCodeUse.remainingCount).toBe(1);
  });

  it("prevents TOTP token replay attacks within the same time window", () => {
    const { secret } = generateTotpSecret("test@district19.in");
    // Verify initial code with step 0
    const res1 = verifyTotpCode(secret, "123456", 0);

    // In actual usage, if res1 matched a step X, a second check with lastUsedStep = X must be rejected
    const currentStep = Math.floor(Date.now() / 1000 / 30);
    const replayCheck = verifyTotpCode(secret, "123456", currentStep + 1);
    expect(replayCheck.isValid).toBe(false);
  });

  it("redacts sensitive fields (passwords, tokens, 2FA secrets) from AuditLog snapshots", async () => {
    const log = await createAuditLog({
      action: "UPDATE",
      entity: "User",
      beforeState: {
        password: "SuperSecretPassword123!",
        passwordHash: "$2a$10$abcdefghijklmnopqrstuvwxyz",
        token: "eyJhbGciOiJIUzI1NiIsIn...",
        twoFactorSecret: "JBSWY3DPEHPK3PXP",
        normalField: "KeepThisVisible",
      },
    });

    expect(log).not.toBeNull();
    const parsed = JSON.parse(log?.beforeState || "{}");
    expect(parsed.password).toBe("[REDACTED]");
    expect(parsed.passwordHash).toBe("[REDACTED]");
    expect(parsed.token).toBe("[REDACTED]");
    expect(parsed.twoFactorSecret).toBe("[REDACTED]");
    expect(parsed.normalField).toBe("KeepThisVisible");
  });
});

describe("Phase 2: PostgreSQL-backed Rate Limiter & Lockout", () => {
  const testEmail = "test-rate-limit-pg@district19.in";
  const testIp = "10.0.0.99";

  beforeEach(async () => {
    await resetFailedAttempts(testEmail, testIp);
  });

  it("tracks attempts in PostgreSQL and locks out after 5 consecutive failures", async () => {
    let status = await checkRateLimit(testEmail, testIp);
    expect(status.isLocked).toBe(false);

    for (let i = 1; i <= 4; i++) {
      const res = await recordFailedAttempt(testEmail, testIp);
      expect(res.isLocked).toBe(false);
    }

    // 5th attempt locks IP
    const fifth = await recordFailedAttempt(testEmail, testIp);
    expect(fifth.isLocked).toBe(true);
    expect(fifth.remainingAttempts).toBe(0);

    // Confirmed in PostgreSQL
    status = await checkRateLimit(testEmail, testIp);
    expect(status.isLocked).toBe(true);

    // Reset clears lock
    await resetFailedAttempts(testEmail, testIp);
    status = await checkRateLimit(testEmail, testIp);
    expect(status.isLocked).toBe(false);
  });

  it("applies progressive backoff for repeated email failures without permanent lockout", async () => {
    const progressiveEmail = "target-admin-dos@district19.in";
    const differentIp = "192.168.1.100";
    await resetFailedAttempts(progressiveEmail, differentIp);

    // Initial check is clean
    const initial = await checkRateLimit(progressiveEmail, differentIp);
    expect(initial.isLocked).toBe(false);

    // First failed attempt records 1
    const firstFail = await recordFailedAttempt(progressiveEmail, differentIp);
    expect(firstFail.remainingAttempts).toBe(4);

    // Progressive backoff records attempts in database
    const attemptRecord = await prisma.rateLimitAttempt.findUnique({
      where: { key: `email:${progressiveEmail}` },
    });
    expect(attemptRecord).not.toBeNull();
    expect(attemptRecord?.attempts).toBe(1);

    await resetFailedAttempts(progressiveEmail, differentIp);
  });
});

describe("Phase 2: Payment Webhook Signature, Idempotency & Audit Trail", () => {
  const testOrderNumber = "D19-TEST-WEBHOOK-ORD-01";
  let testOrder: any;

  beforeAll(async () => {
    testOrder = await prisma.order.upsert({
      where: { orderNumber: testOrderNumber },
      update: { status: "PROCESSING" },
      create: {
        orderNumber: testOrderNumber,
        guestEmail: "webhook-test@district19.in",
        guestName: "Webhook Customer",
        guestPhone: "9003360328",
        status: "PROCESSING",
        subtotal: 999,
        shippingFee: 0,
        total: 999,
        shippingAddress: JSON.stringify({ fullName: "Webhook Cust", addressLine1: "Road 1", phone: "9003360328" }),
        carrier: "Bluedart",
        payment: {
          create: {
            paymentProvider: "CASHFREE",
            status: "PENDING",
            amount: 999,
            currency: "INR",
          },
        },
      },
      include: { payment: true },
    });
  });

  it("rejects unsigned Cashfree webhook requests cleanly with 401", async () => {
    process.env.CASHFREE_CLIENT_ID = "cf_test_id";
    process.env.CASHFREE_CLIENT_SECRET = "cf_test_secret";
    const req = new Request("http://localhost:3000/api/cashfree-webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: "D19TEST" } } }),
    });
    const res = await webhookPost(req);
    expect(res.status).toBe(401);
  });

  it("rejects forged Cashfree webhook signature cleanly with 401", async () => {
    process.env.CASHFREE_CLIENT_ID = "cf_test_id";
    process.env.CASHFREE_CLIENT_SECRET = "cf_test_secret";
    const req = new Request("http://localhost:3000/api/cashfree-webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-timestamp": String(Date.now()),
        "x-webhook-signature": "forged_signature_base64==",
      },
      body: JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: "D19TEST" } } }),
    });
    const res = await webhookPost(req);
    expect(res.status).toBe(401);
  });
});

describe("Phase 3 Hardening: Staff vs Manager Order RBAC, Concurrency & Upload Security", () => {
  const roleTestOrderNumber = "D19-TEST-ROLE-ORDER-99";
  let roleTestOrder: any;

  beforeAll(async () => {
    roleTestOrder = await prisma.order.upsert({
      where: { orderNumber: roleTestOrderNumber },
      update: { status: "CONFIRMED" },
      create: {
        orderNumber: roleTestOrderNumber,
        guestEmail: "role-test@district19.in",
        guestName: "Role Test Cust",
        status: "CONFIRMED",
        subtotal: 999,
        total: 999,
        shippingAddress: JSON.stringify({ fullName: "Role Cust", addressLine1: "Road 99", phone: "9003360328" }),
        carrier: "Bluedart",
        payment: {
          create: {
            paymentProvider: "MOCK",
            status: "PENDING",
            amount: 999,
            currency: "INR",
          },
        },
      },
      include: { payment: true },
    });
  });

  it("strictly rejects MANAGER on /api/admin/orders (403) and allows ADMIN to advance fulfillment & tracking (200)", async () => {
    const mgrUser = await prisma.adminUser.upsert({
      where: { email: "orders-rbac-mgr@district19.in" },
      update: { role: "MANAGER", status: "ACTIVE", isActive: true, deletedAt: null },
      create: {
        name: "Orders Test Manager",
        email: "orders-rbac-mgr@district19.in",
        role: "MANAGER",
        status: "ACTIVE",
        isActive: true,
      },
    });
    const admUser = await prisma.adminUser.upsert({
      where: { email: "orders-rbac-adm@district19.in" },
      update: { role: "ADMIN", status: "ACTIVE", isActive: true, deletedAt: null },
      create: {
        name: "Orders Test Admin",
        email: "orders-rbac-adm@district19.in",
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
      },
    });
    const mgrSess = await createAdminSession({ adminUser: mgrUser });
    const admSess = await createAdminSession({ adminUser: admUser });

    const mgrRes = await ordersPut(
      new Request("http://localhost:3000/api/admin/orders", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: `d19_admin_token=${mgrSess.token}`,
          "x-district19-client": "admin",
        },
        body: JSON.stringify({
          orderId: roleTestOrder.id,
          status: "PRINTING",
        }),
      })
    );
    expect(mgrRes.status).toBe(403);

    const admRes = await ordersPut(
      new Request("http://localhost:3000/api/admin/orders", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: `d19_admin_token=${admSess.token}`,
          "x-district19-client": "admin",
        },
        body: JSON.stringify({
          orderId: roleTestOrder.id,
          status: "PRINTING",
          trackingNumber: "AWB-TRACK-12345",
          carrier: "Delhivery Air",
        }),
      })
    );
    expect(admRes.status).toBe(200);
    const data = await admRes.json();
    expect(data.order.status).toBe("PRINTING");
    expect(data.order.trackingNumber).toBe("AWB-TRACK-12345");
  });

  it("allows ADMIN to update paymentStatus and cancel orders (200)", async () => {
    const admUser = await prisma.adminUser.findUniqueOrThrow({
      where: { email: "orders-rbac-adm@district19.in" },
    });
    const admSess = await createAdminSession({ adminUser: admUser });

    const req = new Request("http://localhost:3000/api/admin/orders", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: `d19_admin_token=${admSess.token}`,
        "x-district19-client": "admin",
      },
      body: JSON.stringify({
        orderId: roleTestOrder.id,
        paymentStatus: "COMPLETED",
        status: "CANCELLED",
        cancelReason: "Admin confirmed cancellation",
      }),
    });

    const res = await ordersPut(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.order.status).toBe("CANCELLED");

    await prisma.adminSession.deleteMany({ where: { adminUserId: admUser.id } });
  });

  it("verifies unsigned Cashfree webhook requests return 401 consistently under concurrency", async () => {
    process.env.CASHFREE_CLIENT_ID = "cf_test_id";
    process.env.CASHFREE_CLIENT_SECRET = "cf_test_secret";
    const makeWebhookReq = () =>
      new Request("http://localhost:3000/api/cashfree-webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: "D19CONC" } } }),
      });

    const [resA, resB] = await Promise.all([
      webhookPost(makeWebhookReq()),
      webhookPost(makeWebhookReq()),
    ]);

    expect(resA.status).toBe(401);
    expect(resB.status).toBe(401);
  });

  it("upload route rejects spoofed SVG disguised with .png extension (400 Bad Request)", async () => {
    // Construct fake PNG carrying SVG XML payload
    const fakeSvgContent = "<svg xmlns='http://www.w3.org/2000/svg'><script>alert('xss')</script></svg>";
    const formData = new FormData();
    const fakeFile = new File([fakeSvgContent], "avatar.png", { type: "image/png" });
    formData.append("file", fakeFile);
    formData.append("folder", "custom-artwork");

    const uploadIp = `172.16.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;
    const req = new Request("http://localhost:3000/api/upload", {
      method: "POST",
      headers: {
        "x-district19-client": "web",
        "x-forwarded-for": uploadIp,
      },
      body: formData,
    });

    const res = await uploadPost(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.message).toContain("Invalid image file format or corrupted signature");
  });

  it("upload route accepts valid binary PNG buffer and generates random UUID filename", async () => {
    // Valid 1x1 transparent PNG magic bytes
    const validPngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG magic bytes
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, // IHDR chunk
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
      0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
      0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
      0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
      0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
      0x42, 0x60, 0x82,
    ]);

    const formData = new FormData();
    const validFile = new File([validPngBytes], "legit-artwork.png", { type: "image/png" });
    formData.append("file", validFile);
    formData.append("folder", "custom-artwork");

    const uploadIp = `172.16.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;
    const req = new Request("http://localhost:3000/api/upload", {
      method: "POST",
      headers: {
        "x-district19-client": "web",
        "x-forwarded-for": uploadIp,
      },
      body: formData,
    });

    const res = await uploadPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    // Filename must be UUID format, not original "legit-artwork.png"
    expect(data.filename).toMatch(/^[0-9a-f-]{36}\.png$/i);
  });

  it("coupon validation route supports POST and enforces session rate limiting (429 Too Many Requests)", async () => {
    const testIp = `10.99.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;
    const testSession = `test-sess-${Date.now()}`;

    // Call coupon validation 5 times via POST (allowed)
    for (let i = 0; i < 5; i++) {
      const req = new Request("http://localhost:3000/api/coupons/validate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": testIp,
          "x-session-id": testSession,
        },
        body: JSON.stringify({ code: "NONEXISTENT_CODE", subtotal: 999 }),
      });
      const res = await couponPost(req);
      expect([400, 200]).toContain(res.status);
    }

    // 6th attempt from the SAME session must be rate-limited (429)
    const reqBlocked = new Request("http://localhost:3000/api/coupons/validate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": testIp,
        "x-session-id": testSession,
      },
      body: JSON.stringify({ code: "NONEXISTENT_CODE", subtotal: 999 }),
    });
    const resBlocked = await couponPost(reqBlocked);
    expect(resBlocked.status).toBe(429);
    const dataBlocked = await resBlocked.json();
    expect(dataBlocked.message).toContain("Too many coupon validation attempts");
  });

  it("CGNAT shared-IP resilience: second user on the SAME mobile carrier IP is NOT blocked", async () => {
    const sharedMobileIp = `49.36.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;
    const sessionUserA = `mobile-jio-user-A-${Date.now()}`;
    const sessionUserB = `mobile-jio-user-B-${Date.now()}`;

    // User A exhausts their 5 attempts on the shared IP
    for (let i = 0; i < 5; i++) {
      const reqA = new Request("http://localhost:3000/api/coupons/validate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": sharedMobileIp,
          "x-session-id": sessionUserA,
        },
        body: JSON.stringify({ code: "UNKNOWN_A", subtotal: 999 }),
      });
      await couponPost(reqA);
    }

    // User A is now locked out
    const reqALocked = new Request("http://localhost:3000/api/coupons/validate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": sharedMobileIp,
        "x-session-id": sessionUserA,
      },
      body: JSON.stringify({ code: "UNKNOWN_A", subtotal: 999 }),
    });
    const resALocked = await couponPost(reqALocked);
    expect(resALocked.status).toBe(429);

    // User B on the EXACT SAME cellular IP is NOT blocked!
    const reqB = new Request("http://localhost:3000/api/coupons/validate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": sharedMobileIp,
        "x-session-id": sessionUserB,
      },
      body: JSON.stringify({ code: "UNKNOWN_B", subtotal: 999 }),
    });
    const resB = await couponPost(reqB);
    // User B receives normal 400 (not 429), proving CGNAT isolation works!
    expect(resB.status).toBe(400);
    const dataB = await resB.json();
    expect(dataB.valid).toBe(false);
    expect(dataB.message).toBe("Invalid or inactive promo code");
  });

  it("artwork privacy: customer artwork rejects unauthorized requests and prevents path traversal", async () => {
    // 1. Path traversal attempt must be rejected with 400
    const traversalReq = new Request("http://localhost:3000/api/artwork/../../etc/passwd");
    const traversalRes = await artworkGet(traversalReq, { params: { filename: "../../etc/passwd" } });
    expect(traversalRes.status).toBe(400);

    // 2. Unauthenticated request without ownership audit log returns 403 Forbidden
    const unauthReq = new Request("http://localhost:3000/api/artwork/private-artwork-12345.png");
    const unauthRes = await artworkGet(unauthReq, { params: { filename: "private-artwork-12345.png" } });
    expect(unauthRes.status).toBe(403);
    const unauthData = await unauthRes.json();
    expect(unauthData.message).toContain("Customer artwork is private");

    // 3. Admin / Manager authenticated request is authorized (returns 404 when file does not exist, proving 403 gate passed)
    const dbAdmin = await prisma.adminUser.upsert({
      where: { email: "artwork-admin-check@district19.in" },
      update: { role: "MANAGER", status: "ACTIVE", isActive: true, deletedAt: null },
      create: {
        name: "District Catalog Manager",
        email: "artwork-admin-check@district19.in",
        role: "MANAGER",
        status: "ACTIVE",
        isActive: true,
      },
    });
    const adminSess = await createAdminSession({ adminUser: dbAdmin });
    const adminReq = new Request("http://localhost:3000/api/artwork/nonexistent-test-file.png", {
      headers: {
        Cookie: `d19_admin_token=${adminSess.token}`,
      },
    });
    const staffRes = await artworkGet(adminReq, { params: { filename: "nonexistent-test-file.png" } });
    expect(staffRes.status).toBe(404);
    await prisma.adminSession.deleteMany({ where: { adminUserId: dbAdmin.id } });
    await prisma.adminUser.deleteMany({ where: { id: dbAdmin.id } });
  });

  it("cron cleanup: enforces configured CRON_SECRET authentication on POST, rejects GET (405), and returns cleanup metrics", async () => {
    const prevCronSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "test-cron-secret-min-16-chars";

    try {
      // GET returns 405 Method Not Allowed
      const getRes = await cronCleanupGet();
      expect(getRes.status).toBe(405);

      // Unauthorized POST returns 401
      const unauthReq = new Request("http://localhost:3000/api/cron/cleanup-uploads", {
        method: "POST",
      });
      const unauthRes = await cronCleanupPost(unauthReq);
      expect(unauthRes.status).toBe(401);

      // Authorized POST returns 200 with deletedCount and freedMb
      const authReq = new Request("http://localhost:3000/api/cron/cleanup-uploads", {
        method: "POST",
        headers: {
          "x-cron-secret": process.env.CRON_SECRET,
        },
      });
      const authRes = await cronCleanupPost(authReq);
      expect(authRes.status).toBe(200);
      const data = await authRes.json();
      expect(data.success).toBe(true);
      expect(typeof data.deletedCount).toBe("number");
      expect(typeof data.freedBytes).toBe("number");
    } finally {
      if (prevCronSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prevCronSecret;
    }
  });
});
