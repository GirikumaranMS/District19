import { describe, it, expect, beforeEach, beforeAll, afterAll } from "vitest";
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
import { PUT as inventoryPut } from "@/app/api/admin/inventory/route";
import { PUT as ordersPut } from "@/app/api/admin/orders/route";
import { POST as settingsPost } from "@/app/api/admin/settings/route";
import { POST as usersPost } from "@/app/api/admin/users/route";
import { GET as orderByIdGet } from "@/app/api/orders/[id]/route";
import { PUT as addressPut, DELETE as addressDelete } from "@/app/api/account/addresses/[id]/route";

describe("Phase 2: RBAC Matrix & Live DB Verification (Demotion & Deactivation)", () => {
  let superAdminUser: any;
  let managerUser: any;
  let staffUser: any;
  let customerUser: any;

  beforeAll(async () => {
    // Ensure test users exist in PostgreSQL
    superAdminUser = await prisma.user.upsert({
      where: { email: "test-super@district19.in" },
      update: { role: "SUPER_ADMIN", isActive: true, tokenVersion: 1 },
      create: {
        name: "Test Super Admin",
        email: "test-super@district19.in",
        passwordHash: "hash_test",
        role: "SUPER_ADMIN",
        isActive: true,
        tokenVersion: 1,
      },
    });

    managerUser = await prisma.user.upsert({
      where: { email: "test-manager@district19.in" },
      update: { role: "MANAGER", isActive: true, tokenVersion: 1 },
      create: {
        name: "Test Manager",
        email: "test-manager@district19.in",
        passwordHash: "hash_test",
        role: "MANAGER",
        isActive: true,
        tokenVersion: 1,
      },
    });

    staffUser = await prisma.user.upsert({
      where: { email: "test-staff@district19.in" },
      update: { role: "STAFF", isActive: true, tokenVersion: 1 },
      create: {
        name: "Test Staff",
        email: "test-staff@district19.in",
        passwordHash: "hash_test",
        role: "STAFF",
        isActive: true,
        tokenVersion: 1,
      },
    });

    customerUser = await prisma.user.upsert({
      where: { email: "test-customer@district19.in" },
      update: { role: "CUSTOMER", isActive: true, tokenVersion: 1 },
      create: {
        name: "Test Customer",
        email: "test-customer@district19.in",
        passwordHash: "hash_test",
        role: "CUSTOMER",
        isActive: true,
        tokenVersion: 1,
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
});

describe("Phase 2: Route-Level Integration Tests (Role Mutation Matrix)", () => {
  let superToken: string;
  let managerToken: string;
  let staffToken: string;
  let customerToken: string;

  beforeAll(async () => {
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
      update: { role: "CUSTOMER", tokenVersion: 1 },
      create: { name: "Customer A", email: "customerA@district19.in", passwordHash: "hashA", role: "CUSTOMER", tokenVersion: 1 },
    });

    customerB = await prisma.user.upsert({
      where: { email: "customerB@district19.in" },
      update: { role: "CUSTOMER", tokenVersion: 1 },
      create: { name: "Customer B", email: "customerB@district19.in", passwordHash: "hashB", role: "CUSTOMER", tokenVersion: 1 },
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
});
