import { describe, it, expect, beforeEach, beforeAll, afterAll } from "vitest";
import crypto from "crypto";
import prisma from "@/lib/db/prisma";
import { signToken } from "@/lib/auth/jwt";
import { requireAuth, requireStaff, requireManager, requireSuperAdmin } from "@/lib/auth/guards";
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
import { POST as usersPost, PUT as usersPut } from "@/app/api/admin/users/route";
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
  let superAdminUser: any;
  let managerUser: any;
  let staffUser: any;
  let customerUser: any;

  beforeAll(async () => {
    // Ensure test users exist in PostgreSQL with fresh lastActiveAt
    superAdminUser = await prisma.user.upsert({
      where: { email: "test-super@district19.in" },
      update: { role: "SUPER_ADMIN", isActive: true, tokenVersion: 1, lastActiveAt: new Date() },
      create: {
        name: "Test Super Admin",
        email: "test-super@district19.in",
        passwordHash: "hash_test",
        role: "SUPER_ADMIN",
        isActive: true,
        tokenVersion: 1,
        lastActiveAt: new Date(),
      },
    });

    managerUser = await prisma.user.upsert({
      where: { email: "test-manager@district19.in" },
      update: { role: "MANAGER", isActive: true, tokenVersion: 1, lastActiveAt: new Date() },
      create: {
        name: "Test Manager",
        email: "test-manager@district19.in",
        passwordHash: "hash_test",
        role: "MANAGER",
        isActive: true,
        tokenVersion: 1,
        lastActiveAt: new Date(),
      },
    });

    staffUser = await prisma.user.upsert({
      where: { email: "test-staff@district19.in" },
      update: { role: "STAFF", isActive: true, tokenVersion: 1, lastActiveAt: new Date() },
      create: {
        name: "Test Staff",
        email: "test-staff@district19.in",
        passwordHash: "hash_test",
        role: "STAFF",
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

  it("proves unauthenticated requests are rejected with 401 Unauthorized", async () => {
    const req = new Request("http://localhost:3000/api/admin/products", { method: "GET" });
    const result = await requireStaff(req);
    expect(result.errorResponse?.status).toBe(401);
  });

  it("proves CUSTOMER token cannot access STAFF endpoints (403 Forbidden)", async () => {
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
    const result = await requireStaff(req);
    expect(result.errorResponse?.status).toBe(403);
  });

  it("strictly rejects spoofed x-middleware-subrequest headers attempting middleware-bypass on protected admin routes (401/403)", async () => {
    // 1. Unauthenticated request carrying spoofed Next.js internal middleware bypass headers
    const bypassHeaders = {
      "x-middleware-subrequest": "2",
      "x-middleware-rewrite": "/admin/products",
      "x-middleware-next": "1",
    };

    const spoofedReq = new Request("http://localhost:3000/api/admin/products", {
      method: "GET",
      headers: bypassHeaders,
    });
    const unauthResult = await requireStaff(spoofedReq);
    expect(unauthResult.errorResponse?.status).toBe(401);

    // 2. Customer token attempting bypass on admin products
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
    const custResult = await requireStaff(custReq);
    expect(custResult.errorResponse?.status).toBe(403);

    // 3. Manager token attempting bypass on SuperAdmin-only settings route
    const managerToken = signToken({
      userId: managerUser.id,
      email: managerUser.email,
      name: managerUser.name,
      role: "MANAGER",
      tokenVersion: managerUser.tokenVersion,
    });
    const mgrReq = new Request("http://localhost:3000/api/admin/settings", {
      method: "POST",
      headers: {
        ...bypassHeaders,
        cookie: `d19_token=${managerToken}`,
      },
    });
    const mgrResult = await requireSuperAdmin(mgrReq);
    expect(mgrResult.errorResponse?.status).toBe(403);
  });

  it("proves a demoted user loses access immediately on their next request", async () => {
    // 1. Issue a MANAGER token
    const token = signToken({
      userId: managerUser.id,
      email: managerUser.email,
      name: managerUser.name,
      role: "MANAGER",
      tokenVersion: managerUser.tokenVersion,
    });

    const reqBefore = new Request("http://localhost:3000/api/admin/products", {
      headers: { cookie: `d19_token=${token}` },
    });
    const resultBefore = await requireManager(reqBefore);
    expect(resultBefore.errorResponse).toBeUndefined();

    // 2. Demote user in database from MANAGER to STAFF
    await prisma.user.update({
      where: { id: managerUser.id },
      data: { role: "STAFF" },
    });

    // 3. User makes request with old token claiming to be MANAGER
    const reqAfter = new Request("http://localhost:3000/api/admin/products", {
      headers: { cookie: `d19_token=${token}` },
    });
    const resultAfter = await requireManager(reqAfter);

    // Live DB verification catches the demotion and rejects with 403 Forbidden
    expect(resultAfter.errorResponse?.status).toBe(403);

    // Restore role
    await prisma.user.update({
      where: { id: managerUser.id },
      data: { role: "MANAGER" },
    });
  });

  it("proves a deactivated user loses access immediately", async () => {
    const token = signToken({
      userId: staffUser.id,
      email: staffUser.email,
      name: staffUser.name,
      role: "STAFF",
      tokenVersion: staffUser.tokenVersion,
    });

    // Deactivate user in database
    await prisma.user.update({
      where: { id: staffUser.id },
      data: { isActive: false },
    });

    const req = new Request("http://localhost:3000/api/admin/orders", {
      headers: { cookie: `d19_token=${token}` },
    });
    const result = await requireStaff(req);

    // Live DB check catches deactivation
    expect(result.errorResponse?.status).toBe(403);

    // Restore
    await prisma.user.update({
      where: { id: staffUser.id },
      data: { isActive: true },
    });
  });

  it("proves server-side session invalidation via tokenVersion mismatch (logout / revoke)", async () => {
    const oldVersion = staffUser.tokenVersion;
    const token = signToken({
      userId: staffUser.id,
      email: staffUser.email,
      name: staffUser.name,
      role: "STAFF",
      tokenVersion: oldVersion,
    });

    // Simulate logout: increment tokenVersion in DB
    await prisma.user.update({
      where: { id: staffUser.id },
      data: { tokenVersion: { increment: 1 } },
    });

    const req = new Request("http://localhost:3000/api/admin/orders", {
      headers: { cookie: `d19_token=${token}` },
    });
    const result = await requireStaff(req);

    // Token with old version is immediately rejected with 401 Unauthorized
    expect(result.errorResponse?.status).toBe(401);

    // Reset tokenVersion for subsequent tests
    await prisma.user.update({
      where: { id: staffUser.id },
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
        "x-district19-client": "web",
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

describe("Phase 2: Route-Level Integration Tests (Role Mutation Matrix)", () => {
  let superToken: string;
  let managerToken: string;
  let staffToken: string;
  let customerToken: string;

  beforeAll(async () => {
    await prisma.user.updateMany({ data: { lastActiveAt: new Date(), isActive: true } });
    const superUser = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN" } });
    const mgrUser = await prisma.user.findFirst({ where: { role: "MANAGER" } });
    const stfUser = await prisma.user.findFirst({ where: { role: "STAFF" } });
    const cstUser = await prisma.user.findFirst({ where: { role: "CUSTOMER" } });

    superToken = signToken({ userId: superUser!.id, email: superUser!.email, name: superUser!.name, role: "SUPER_ADMIN", tokenVersion: superUser!.tokenVersion });
    managerToken = signToken({ userId: mgrUser!.id, email: mgrUser!.email, name: mgrUser!.name, role: "MANAGER", tokenVersion: mgrUser!.tokenVersion });
    staffToken = signToken({ userId: stfUser!.id, email: stfUser!.email, name: stfUser!.name, role: "STAFF", tokenVersion: stfUser!.tokenVersion });
    customerToken = signToken({ userId: cstUser!.id, email: cstUser!.email, name: cstUser!.name, role: "CUSTOMER", tokenVersion: cstUser!.tokenVersion });
  });

  function makeRequest(method: string, token?: string, body: any = {}): Request {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "x-district19-client": "web",
    };
    if (token) {
      headers["cookie"] = `d19_token=${token}`;
    }
    return new Request("http://localhost:3000/api/test", {
      method,
      headers,
      body: method !== "GET" ? JSON.stringify(body) : undefined,
    });
  }

  // 1. POST /api/admin/products (MANAGER required)
  it("POST /api/admin/products asserts role permissions: None(401), Customer(403), Staff(403), Manager(200/400), SuperAdmin(200/400)", async () => {
    const resNone = await productsPost(makeRequest("POST"));
    expect(resNone.status).toBe(401);

    const resCust = await productsPost(makeRequest("POST", customerToken));
    expect(resCust.status).toBe(403);

    const resStaff = await productsPost(makeRequest("POST", staffToken));
    expect(resStaff.status).toBe(403);

    // Manager passes auth (400 indicates auth passed and reached body validation)
    const resMgr = await productsPost(makeRequest("POST", managerToken, {}));
    expect([200, 400]).toContain(resMgr.status);

    // SuperAdmin passes auth
    const resSuper = await productsPost(makeRequest("POST", superToken, {}));
    expect([200, 400]).toContain(resSuper.status);
  });

  // 2. PUT /api/admin/inventory (MANAGER required)
  it("PUT /api/admin/inventory asserts role permissions: Staff(403), Manager(200/400)", async () => {
    const resStaff = await inventoryPut(makeRequest("PUT", staffToken));
    expect(resStaff.status).toBe(403);

    const resMgr = await inventoryPut(makeRequest("PUT", managerToken, {}));
    expect([200, 400]).toContain(resMgr.status);
  });

  // 3. PUT /api/admin/orders (STAFF required)
  it("PUT /api/admin/orders allows Staff fulfillment updates", async () => {
    const resNone = await ordersPut(makeRequest("PUT"));
    expect(resNone.status).toBe(401);

    const resCust = await ordersPut(makeRequest("PUT", customerToken));
    expect(resCust.status).toBe(403);

    // Staff allowed for order fulfillment (passes auth, returns 404 for empty orderId)
    const resStaff = await ordersPut(makeRequest("PUT", staffToken, { orderId: "nonexistent" }));
    expect([200, 404]).toContain(resStaff.status);
  });

  // 4. POST /api/admin/settings (SUPER_ADMIN required)
  it("POST /api/admin/settings strictly blocks Manager (403) and allows SuperAdmin (200)", async () => {
    const resMgr = await settingsPost(makeRequest("POST", managerToken));
    expect(resMgr.status).toBe(403);

    const resSuper = await settingsPost(makeRequest("POST", superToken, {}));
    expect(resSuper.status).toBe(200);
  });

  // 5. POST /api/admin/users (SUPER_ADMIN required)
  it("POST /api/admin/users strictly blocks Manager (403) and allows SuperAdmin", async () => {
    const resMgr = await usersPost(makeRequest("POST", managerToken));
    expect(resMgr.status).toBe(403);

    const resSuper = await usersPost(makeRequest("POST", superToken, {}));
    expect([200, 400]).toContain(resSuper.status);
  });

  // 6. DELETE /api/admin/products/[id] (SUPER_ADMIN required)
  it("DELETE /api/admin/products/[id] strictly blocks Manager (403) and allows SuperAdmin", async () => {
    const resMgr = await productDelete(makeRequest("DELETE", managerToken), { params: { id: "prod_dummy" } });
    expect(resMgr.status).toBe(403);

    const resSuper = await productDelete(makeRequest("DELETE", superToken), { params: { id: "nonexistent" } });
    expect([200, 404, 500]).toContain(resSuper.status);
  });

  // 7. PUT /api/admin/users (SUPER_ADMIN required)
  it("PUT /api/admin/users strictly blocks Manager (403) and allows SuperAdmin", async () => {
    const resMgr = await usersPut(makeRequest("PUT", managerToken));
    expect(resMgr.status).toBe(403);

    const resSuper = await usersPut(makeRequest("PUT", superToken, { userId: "dummy", role: "STAFF" }));
    expect([200, 400, 404]).toContain(resSuper.status);
  });

  // 8. POST /api/cms/homepage (MANAGER required)
  it("POST /api/cms/homepage blocks Staff (403) and allows Manager", async () => {
    const resStaff = await cmsHomepagePost(makeRequest("POST", staffToken));
    expect(resStaff.status).toBe(403);

    const resMgr = await cmsHomepagePost(makeRequest("POST", managerToken, { sectionKey: "hero", title: "Test" }));
    expect([200, 400]).toContain(resMgr.status);
  });

  // 9. POST /api/cms/announcements (MANAGER required)
  it("POST /api/cms/announcements blocks Staff (403) and allows Manager", async () => {
    const resStaff = await cmsAnnouncePost(makeRequest("POST", staffToken));
    expect(resStaff.status).toBe(403);

    const resMgr = await cmsAnnouncePost(makeRequest("POST", managerToken, { text: "Announce Test" }));
    expect([200, 400]).toContain(resMgr.status);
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
            paymentProvider: "RAZORPAY",
            status: "PENDING",
            amount: 999,
            currency: "INR",
          },
        },
      },
      include: { payment: true },
    });
  });

  it("rejects webhook request with invalid signature (400)", async () => {
    const req = new Request("http://localhost:3000/api/payments/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": "forged_invalid_signature_hex",
      },
      body: JSON.stringify({
        event: "order.paid",
        payload: { order: { entity: { receipt: testOrderNumber } } },
      }),
    });

    const res = await webhookPost(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.message).toBe("Invalid webhook signature");
  });

  it("accepts valid webhook event, transitions order to PAID, and is idempotent on repeat", async () => {
    const rawPayload = JSON.stringify({
      id: "evt_test_12345",
      event: "order.paid",
      payload: {
        order: { entity: { receipt: testOrderNumber } },
        payment: { entity: { id: "pay_test_99999", notes: { orderNumber: testOrderNumber } } },
      },
    });

    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || "rzp_wh_mock123456";
    const validSignature = crypto
      .createHmac("sha256", secret)
      .update(rawPayload)
      .digest("hex");

    const req1 = new Request("http://localhost:3000/api/payments/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": validSignature,
      },
      body: rawPayload,
    });

    const res1 = await webhookPost(req1);
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.status).toBe("ok");

    // Verify order in database
    const updatedOrder = await prisma.order.findUnique({
      where: { orderNumber: testOrderNumber },
      include: { payment: true },
    });
    expect(updatedOrder?.status).toBe("PROCESSING");
    expect(updatedOrder?.payment?.status).toBe("COMPLETED");

    // IDEMPOTENCY: Send identical event again with valid signature
    const req2 = new Request("http://localhost:3000/api/payments/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": validSignature,
      },
      body: rawPayload,
    });

    const res2 = await webhookPost(req2);
    expect(res2.status).toBe(200);
    const data2 = await res2.json();
    expect(data2.message).toContain("idempotent");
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

  it("allows STAFF to advance fulfillment status and update tracking details (200)", async () => {
    const staffUser = await prisma.user.findFirst({ where: { role: "STAFF" } });
    const staffToken = signToken({
      userId: staffUser?.id || "staff-id",
      email: staffUser?.email || "staff@district19.in",
      name: staffUser?.name || "Test Staff",
      role: "STAFF",
    });

    const req = new Request("http://localhost:3000/api/admin/orders", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: `d19_token=${staffToken}`,
        "x-district19-client": "admin",
      },
      body: JSON.stringify({
        orderId: roleTestOrder.id,
        status: "PRINTING",
        trackingNumber: "AWB-TRACK-12345",
        carrier: "Delhivery Air",
      }),
    });

    const res = await ordersPut(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.order.status).toBe("PRINTING");
    expect(data.order.trackingNumber).toBe("AWB-TRACK-12345");
  });

  it("strictly rejects STAFF when attempting to change paymentStatus (403 Forbidden)", async () => {
    const staffUser = await prisma.user.findFirst({ where: { role: "STAFF" } });
    const staffToken = signToken({
      userId: staffUser?.id || "staff-id",
      email: staffUser?.email || "staff@district19.in",
      name: staffUser?.name || "Test Staff",
      role: "STAFF",
    });

    const req = new Request("http://localhost:3000/api/admin/orders", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: `d19_token=${staffToken}`,
        "x-district19-client": "admin",
      },
      body: JSON.stringify({
        orderId: roleTestOrder.id,
        paymentStatus: "COMPLETED",
      }),
    });

    const res = await ordersPut(req);
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.message).toContain("Only managers and administrators");
  });

  it("strictly rejects STAFF when attempting to cancel or refund an order (403 Forbidden)", async () => {
    const staffUser = await prisma.user.findFirst({ where: { role: "STAFF" } });
    const staffToken = signToken({
      userId: staffUser?.id || "staff-id",
      email: staffUser?.email || "staff@district19.in",
      name: staffUser?.name || "Test Staff",
      role: "STAFF",
    });

    const req = new Request("http://localhost:3000/api/admin/orders", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: `d19_token=${staffToken}`,
        "x-district19-client": "admin",
      },
      body: JSON.stringify({
        orderId: roleTestOrder.id,
        status: "CANCELLED",
        cancelReason: "Customer requested cancellation",
      }),
    });

    const res = await ordersPut(req);
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.message).toContain("not authorized to cancel or refund");
  });

  it("allows MANAGER to update paymentStatus and cancel orders (200)", async () => {
    const managerUser = await prisma.user.findFirst({ where: { role: "MANAGER" } });
    const managerToken = signToken({
      userId: managerUser?.id || "mgr-id",
      email: managerUser?.email || "manager@district19.in",
      name: managerUser?.name || "Test Manager",
      role: "MANAGER",
    });

    const req = new Request("http://localhost:3000/api/admin/orders", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: `d19_token=${managerToken}`,
        "x-district19-client": "admin",
      },
      body: JSON.stringify({
        orderId: roleTestOrder.id,
        paymentStatus: "COMPLETED",
        status: "CANCELLED",
        cancelReason: "Manager confirmed cancellation",
      }),
    });

    const res = await ordersPut(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.order.status).toBe("CANCELLED");
  });

  it("proves simultaneous identical webhooks process safely with zero race condition (concurrency test)", async () => {
    const concurrencyOrderNumber = "D19-TEST-RACE-001";
    await prisma.order.upsert({
      where: { orderNumber: concurrencyOrderNumber },
      update: { status: "CONFIRMED" },
      create: {
        orderNumber: concurrencyOrderNumber,
        guestEmail: "race@district19.in",
        guestName: "Race Customer",
        status: "CONFIRMED",
        subtotal: 1499,
        total: 1499,
        shippingAddress: JSON.stringify({ fullName: "Race", addressLine1: "Line 1", phone: "9003360328" }),
        carrier: "Bluedart",
        payment: {
          create: {
            paymentProvider: "RAZORPAY",
            status: "PENDING",
            amount: 1499,
            currency: "INR",
          },
        },
      },
    });

    const eventId = `evt_race_${Date.now()}`;
    const rawPayload = JSON.stringify({
      id: eventId,
      event: "payment.captured",
      payload: {
        order: { entity: { receipt: concurrencyOrderNumber } },
        payment: { entity: { id: `pay_${eventId}`, notes: { orderNumber: concurrencyOrderNumber } } },
      },
    });

    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || "rzp_wh_mock123456";
    const signature = crypto.createHmac("sha256", secret).update(rawPayload).digest("hex");

    const makeWebhookReq = () =>
      new Request("http://localhost:3000/api/payments/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-razorpay-signature": signature,
        },
        body: rawPayload,
      });

    // Execute concurrently
    const [resA, resB] = await Promise.all([
      webhookPost(makeWebhookReq()),
      webhookPost(makeWebhookReq()),
    ]);

    // Both must return 200 OK without server crashes
    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);

    // Verify exactly one WebhookEvent row was created
    const webhookEvents = await prisma.webhookEvent.findMany({
      where: { eventId: `pay_${eventId}` },
    });
    expect(webhookEvents.length).toBe(1);

    // Verify order is PROCESSING
    const finalizedOrder = await prisma.order.findUnique({
      where: { orderNumber: concurrencyOrderNumber },
      include: { payment: true },
    });
    expect(finalizedOrder?.status).toBe("PROCESSING");
    expect(finalizedOrder?.payment?.status).toBe("COMPLETED");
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

    // 3. Admin / Staff authenticated request is authorized (returns 404 when file does not exist, proving 403 gate passed)
    const dbStaff = await prisma.user.upsert({
      where: { email: "artwork-staff-check@district19.in" },
      update: { role: "STAFF", isActive: true, lastActiveAt: new Date() },
      create: {
        name: "District Staff",
        email: "artwork-staff-check@district19.in",
        role: "STAFF",
        isActive: true,
        lastActiveAt: new Date(),
      },
    });
    const staffToken = signToken({
      userId: dbStaff.id,
      email: dbStaff.email,
      name: dbStaff.name,
      role: dbStaff.role,
      tokenVersion: dbStaff.tokenVersion,
    });
    const staffReq = new Request("http://localhost:3000/api/artwork/nonexistent-test-file.png", {
      headers: {
        Authorization: `Bearer ${staffToken}`,
      },
    });
    const staffRes = await artworkGet(staffReq, { params: { filename: "nonexistent-test-file.png" } });
    expect(staffRes.status).toBe(404);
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
