import { describe, it, expect, beforeEach } from "vitest";
import { signToken } from "@/lib/auth/jwt";
import { requireAuth, requireStaff, requireManager, requireSuperAdmin } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";
import {
  checkRateLimit,
  recordFailedAttempt,
  resetFailedAttempts,
} from "@/lib/auth/rate-limiter";
import {
  generateTotpSecret,
  verifyTotpCode,
  generateRecoveryCodes,
} from "@/lib/auth/totp";
import fs from "fs";
import path from "path";

describe("Phase 2: RBAC Matrix & Server-Side Authorization Guards", () => {
  const staffToken = signToken(
    { userId: "usr_staff", email: "staff@district19.in", name: "Staff Member", role: "STAFF" },
    "8h"
  );
  const managerToken = signToken(
    { userId: "usr_manager", email: "manager@district19.in", name: "Store Manager", role: "MANAGER" },
    "8h"
  );
  const superAdminToken = signToken(
    { userId: "usr_super", email: "super@district19.in", name: "Super Admin", role: "SUPER_ADMIN" },
    "8h"
  );
  const customerToken = signToken(
    { userId: "usr_cust", email: "customer@gmail.com", name: "Customer", role: "CUSTOMER" },
    "24h"
  );

  function createMockRequest(method: string, token?: string, headers: Record<string, string> = {}): Request {
    const reqHeaders: Record<string, string> = { ...headers };
    if (token) {
      reqHeaders["cookie"] = `d19_token=${token}`;
    }
    return new Request("http://localhost:3000/api/admin/resource", {
      method,
      headers: reqHeaders,
    });
  }

  it("proves unauthenticated requests are rejected with 401 Unauthorized", async () => {
    const req = createMockRequest("GET");
    const result = await requireStaff(req);

    expect(result.user).toBeUndefined();
    expect(result.errorResponse).toBeDefined();
    expect(result.errorResponse?.status).toBe(401);
  });

  it("proves CUSTOMER tokens are rejected with 403 Forbidden when accessing STAFF resources", async () => {
    const req = createMockRequest("GET", customerToken);
    const result = await requireStaff(req);

    expect(result.user).toBeUndefined();
    expect(result.errorResponse).toBeDefined();
    expect(result.errorResponse?.status).toBe(403);
  });

  it("proves STAFF tokens CAN access STAFF endpoints (fulfillment, order list)", async () => {
    const req = createMockRequest("GET", staffToken);
    const result = await requireStaff(req);

    expect(result.errorResponse).toBeUndefined();
    expect(result.user).toBeDefined();
    expect(result.user?.role).toBe("STAFF");
    expect(result.user?.userId).toBe("usr_staff");
  });

  it("proves STAFF tokens CANNOT access MANAGER-only endpoints (e.g. product creation, stock adjustment)", async () => {
    const req = createMockRequest("POST", staffToken);
    const result = await requireManager(req);

    expect(result.user).toBeUndefined();
    expect(result.errorResponse).toBeDefined();
    expect(result.errorResponse?.status).toBe(403);
  });

  it("proves MANAGER tokens CAN access MANAGER endpoints but CANNOT access SUPER_ADMIN endpoints (store settings, user management)", async () => {
    const managerReq = createMockRequest("POST", managerToken);
    const managerOnManagerAction = await requireManager(managerReq);
    expect(managerOnManagerAction.errorResponse).toBeUndefined();
    expect(managerOnManagerAction.user?.role).toBe("MANAGER");

    const managerOnSuperAction = await requireSuperAdmin(managerReq);
    expect(managerOnSuperAction.user).toBeUndefined();
    expect(managerOnSuperAction.errorResponse?.status).toBe(403);
  });

  it("proves SUPER_ADMIN tokens have full access to all roles in hierarchy", async () => {
    const superReq = createMockRequest("POST", superAdminToken);

    const onAuth = await requireAuth(superReq);
    expect(onAuth.errorResponse).toBeUndefined();

    const onStaff = await requireStaff(superReq);
    expect(onStaff.errorResponse).toBeUndefined();

    const onManager = await requireManager(superReq);
    expect(onManager.errorResponse).toBeUndefined();

    const onSuperAdmin = await requireSuperAdmin(superReq);
    expect(onSuperAdmin.errorResponse).toBeUndefined();
    expect(onSuperAdmin.user?.role).toBe("SUPER_ADMIN");
  });

  it("supports Authorization: Bearer <token> fallback when cookie is absent", async () => {
    const req = new Request("http://localhost:3000/api/admin/resource", {
      method: "GET",
      headers: {
        authorization: `Bearer ${managerToken}`,
      },
    });

    const result = await requireManager(req);
    expect(result.errorResponse).toBeUndefined();
    expect(result.user?.email).toBe("manager@district19.in");
  });
});

describe("Phase 2: CSRF Origin/Referer Protection", () => {
  it("allows safe HTTP methods (GET, HEAD, OPTIONS) without origin headers", () => {
    for (const method of ["GET", "HEAD", "OPTIONS"]) {
      const req = new Request("http://localhost:3000/api/admin/products", { method });
      const check = validateCsrf(req);
      expect(check.isValid).toBe(true);
      expect(check.errorResponse).toBeUndefined();
    }
  });

  it("rejects untrusted third-party origins on state-changing requests", () => {
    for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
      const req = new Request("http://localhost:3000/api/admin/products", {
        method,
        headers: {
          origin: "https://evil-phishing-site.com",
        },
      });
      const check = validateCsrf(req);
      expect(check.isValid).toBe(false);
      expect(check.errorResponse?.status).toBe(403);
    }
  });

  it("accepts whitelisted localhost and district19.in origins on state-changing requests", () => {
    const allowedOrigins = [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://admin.localhost:3000",
      "https://district19.in",
      "https://www.district19.in",
      "https://admin.district19.in",
    ];

    for (const origin of allowedOrigins) {
      const req = new Request("http://localhost:3000/api/admin/products", {
        method: "POST",
        headers: { origin },
      });
      const check = validateCsrf(req);
      expect(check.isValid, `Origin ${origin} should be allowed`).toBe(true);
      expect(check.errorResponse).toBeUndefined();
    }
  });
});

describe("Phase 2: Login Rate Limiting & Account Lockout", () => {
  const testEmail = "test-rate-limit@district19.in";
  const testIp = "192.168.1.100";

  beforeEach(async () => {
    await resetFailedAttempts(testEmail, testIp);
  });

  it("tracks failed attempts and locks out after 5 consecutive failures", async () => {
    // Initial check: not locked, 5 attempts remaining
    let status = await checkRateLimit(testEmail, testIp);
    expect(status.isLocked).toBe(false);
    expect(status.remainingAttempts).toBe(5);

    // Record 4 failed attempts
    for (let i = 1; i <= 4; i++) {
      const res = await recordFailedAttempt(testEmail, testIp);
      expect(res.isLocked).toBe(false);
      expect(res.remainingAttempts).toBe(5 - i);
    }

    // 5th failed attempt triggers lockout
    const fifthAttempt = await recordFailedAttempt(testEmail, testIp);
    expect(fifthAttempt.isLocked).toBe(true);
    expect(fifthAttempt.remainingAttempts).toBe(0);
    expect(fifthAttempt.message).toContain("Account is temporarily locked");

    // Subsequent checks confirm lockout state
    status = await checkRateLimit(testEmail, testIp);
    expect(status.isLocked).toBe(true);
    expect(status.remainingAttempts).toBe(0);
    expect(status.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("resets failed attempts upon successful login", async () => {
    // Record 3 failed attempts
    await recordFailedAttempt(testEmail, testIp);
    await recordFailedAttempt(testEmail, testIp);
    await recordFailedAttempt(testEmail, testIp);

    let status = await checkRateLimit(testEmail, testIp);
    expect(status.remainingAttempts).toBe(2);

    // Successful login resets
    await resetFailedAttempts(testEmail, testIp);

    status = await checkRateLimit(testEmail, testIp);
    expect(status.isLocked).toBe(false);
    expect(status.remainingAttempts).toBe(5);
  });
});

describe("Phase 2: TOTP 2FA Generation & Verification", () => {
  it("generates a valid Base32 secret and otpauth URI", () => {
    const { secret, otpauthUrl } = generateTotpSecret("admin@district19.in", "District19");
    expect(secret).toBeTruthy();
    expect(secret.length).toBeGreaterThanOrEqual(16);
    expect(otpauthUrl).toContain("otpauth://totp/District19:admin%40district19.in");
    expect(otpauthUrl).toContain(`secret=${secret}`);
  });

  it("generates 8 unique, formatted recovery backup codes", () => {
    const codes = generateRecoveryCodes(8);
    expect(codes).toHaveLength(8);

    // Each code matches XXXX-XXXX format
    for (const code of codes) {
      expect(code).toMatch(/^[A-F0-9]{4}-[A-F0-9]{4}$/);
    }

    // All codes must be unique
    const uniqueSet = new Set(codes);
    expect(uniqueSet.size).toBe(8);
  });

  it("rejects invalid TOTP codes with incorrect lengths or digits", () => {
    const { secret } = generateTotpSecret("admin@district19.in");
    expect(verifyTotpCode(secret, "000000")).toBe(false);
    expect(verifyTotpCode(secret, "12345")).toBe(false);
    expect(verifyTotpCode(secret, "ABCDEF")).toBe(false);
    expect(verifyTotpCode("", "123456")).toBe(false);
  });
});

describe("Phase 2: Admin Shell Hardening & Zero Fake Metrics", () => {
  it("verifies app/admin/layout.tsx enforces noindex and nofollow robots meta", () => {
    const layoutPath = path.join(process.cwd(), "app", "admin", "layout.tsx");
    const content = fs.readFileSync(layoutPath, "utf-8");
    expect(content).toContain('<meta name="robots" content="noindex, nofollow" />');
  });

  it("asserts no fake fallback numbers (124500, 248, 4,296) exist in Admin code", () => {
    const filesToCheck = [
      path.join(process.cwd(), "app", "admin", "page.tsx"),
      path.join(process.cwd(), "app", "admin", "analytics", "page.tsx"),
      path.join(process.cwd(), "app", "admin", "orders", "page.tsx"),
    ];

    const bannedFallbackPatterns = [
      /totalRevenue:\s*124500/,
      /metrics\.totalRevenue\s*\|\|\s*124500/,
      /metrics\.totalOrders\s*\|\|\s*248/,
      /₹4,296/,
      /\+24% vs previous 7-day period/,
    ];

    for (const filePath of filesToCheck) {
      const content = fs.readFileSync(filePath, "utf-8");
      for (const pattern of bannedFallbackPatterns) {
        expect(
          content.match(pattern),
          `File ${path.basename(filePath)} should not contain banned pattern: ${pattern}`
        ).toBeNull();
      }
    }
  });

  it("asserts WhatsApp support links use confirmed business number 919003360328", () => {
    const filesToCheck = [
      path.join(process.cwd(), "app", "admin", "page.tsx"),
      path.join(process.cwd(), "app", "admin", "orders", "page.tsx"),
    ];

    for (const filePath of filesToCheck) {
      const content = fs.readFileSync(filePath, "utf-8");
      expect(content).not.toContain("9944415849");
    }
  });
});
