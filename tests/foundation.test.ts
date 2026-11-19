import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import siteConfig, { getWhatsAppUrl } from "@/config/site";
import {
  signToken,
  verifyToken,
  hasRequiredRole,
  isStaffOrAbove,
  isManagerOrAbove,
  isSuperAdmin,
  ROLE_HIERARCHY,
  Role,
} from "@/lib/auth/jwt";
import nextConfig from "../next.config.mjs";

describe("Phase 1: Foundation & Site Configuration", () => {
  it("exports correct District19 brand configuration", () => {
    expect(siteConfig.name).toBe("District19");
    expect(siteConfig.tagline).toBe("Your fit. Your story. Your district.");
    expect(siteConfig.contact.email).toBe("district19@gmail.com");
    expect(siteConfig.contact.whatsappClean).toBe("919003360328");
    expect(siteConfig.policies.hasReturnsPolicy).toBe(false);
  });

  it("generates correct, URL-encoded WhatsApp click-to-chat links", () => {
    const defaultUrl = getWhatsAppUrl();
    expect(defaultUrl).toContain("https://wa.me/919003360328?text=");
    expect(defaultUrl).toContain("District19");

    const customMsg = "Custom inquiry for order D19-2026-001";
    const customUrl = getWhatsAppUrl(customMsg);
    expect(customUrl).toBe("https://wa.me/919003360328?text=Custom%20inquiry%20for%20order%20D19-2026-001");
  });

  it("calculates free shipping threshold correctly", () => {
    const threshold = siteConfig.shipping.freeShippingThreshold;
    expect(threshold).toBe(999);
    expect(850 >= threshold).toBe(false);
    expect(1200 >= threshold).toBe(true);
  });
});

describe("Phase 1: Redirects & Complete Removal of Return Policy", () => {
  it("asserts permanent 301 redirects for /returns, /return, /refund(s), /refund, /exchange to / in next.config.mjs", async () => {
    const redirectsFn = nextConfig.redirects;
    expect(redirectsFn).toBeDefined();
    if (!redirectsFn) {
      throw new Error("nextConfig.redirects is not defined");
    }
    const redirects = await redirectsFn();

    const expectedRedirects = [
      { source: "/returns", destination: "/", permanent: true },
      { source: "/return", destination: "/", permanent: true },
      { source: "/refunds", destination: "/", permanent: true },
      { source: "/refund", destination: "/", permanent: true },
      { source: "/exchange", destination: "/", permanent: true },
    ];

    for (const expected of expectedRedirects) {
      const match = redirects.find((r: any) => r.source === expected.source);
      expect(match, `Redirect for ${expected.source} must exist`).toBeDefined();
      expect(match?.destination).toBe(expected.destination);
      expect(match?.permanent).toBe(true);
    }
  });

  it("asserts no returns or refund policy text exists in Footer, Terms, Shipping, and Product pages", () => {
    const rootDir = process.cwd();
    const filesToCheck = [
      path.join(rootDir, "components", "layout", "Footer.tsx"),
      path.join(rootDir, "app", "(store)", "(info)", "terms", "page.tsx"),
      path.join(rootDir, "app", "(store)", "(info)", "shipping-policy", "page.tsx"),
      path.join(rootDir, "app", "(store)", "product", "[slug]", "page.tsx"),
      path.join(rootDir, "components", "product", "ProductDetailsClient.tsx"),
    ];

    const bannedPatterns = [
      /return policy/i,
      /returns policy/i,
      /refund policy/i,
      /easy return/i,
      /easy returns/i,
      /7-day/i,
      /30-day/i,
      /exchange policy/i,
      /custom drip/i,
    ];

    for (const filePath of filesToCheck) {
      expect(fs.existsSync(filePath), `File must exist: ${filePath}`).toBe(true);
      const content = fs.readFileSync(filePath, "utf-8");

      for (const pattern of bannedPatterns) {
        const matches = content.match(pattern);
        expect(
          matches,
          `File ${path.basename(filePath)} contains banned phrase matching ${pattern}`
        ).toBeNull();
      }
    }
  });
});

describe("Phase 1: Hardened Custom JWT & Exhaustive RBAC Matrix", () => {
  it("signs and verifies JWT tokens with complete payload", () => {
    const payload = {
      userId: "usr_test_123",
      email: "staff@district19.in",
      name: "District Operator",
      role: "STAFF",
    };

    const token = signToken(payload, "1h");
    expect(token).toBeTruthy();
    expect(typeof token).toBe("string");

    const decoded = verifyToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.userId).toBe(payload.userId);
    expect(decoded?.email).toBe(payload.email);
    expect(decoded?.name).toBe(payload.name);
    expect(decoded?.role).toBe(payload.role);
  });

  it("rejects invalid or tampered tokens", () => {
    const badToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalid.signature";
    expect(verifyToken(badToken)).toBeNull();
  });

  it("exhaustively tests all role combinations against hasRequiredRole", () => {
    const roles: Role[] = ["SUPER_ADMIN", "MANAGER", "STAFF", "CUSTOMER"];

    // Expected truth table: hasRequiredRole(userRole, requiredRole)
    const expectedMatrix: Record<Role, Record<Role, boolean>> = {
      SUPER_ADMIN: {
        SUPER_ADMIN: true,
        MANAGER: true,
        STAFF: true,
        CUSTOMER: true,
      },
      MANAGER: {
        SUPER_ADMIN: false,
        MANAGER: true,
        STAFF: true,
        CUSTOMER: true,
      },
      STAFF: {
        SUPER_ADMIN: false,
        MANAGER: false,
        STAFF: true,
        CUSTOMER: true,
      },
      CUSTOMER: {
        SUPER_ADMIN: false,
        MANAGER: false,
        STAFF: false,
        CUSTOMER: true,
      },
    };

    for (const userRole of roles) {
      for (const requiredRole of roles) {
        const expected = expectedMatrix[userRole][requiredRole];
        const actual = hasRequiredRole(userRole, requiredRole);
        expect(
          actual,
          `hasRequiredRole('${userRole}', '${requiredRole}') should be ${expected}`
        ).toBe(expected);
      }
    }
  });

  it("exhaustively tests role helper functions (isSuperAdmin, isManagerOrAbove, isStaffOrAbove)", () => {
    const testCases: Array<{
      role: string;
      isSuper: boolean;
      isManager: boolean;
      isStaff: boolean;
    }> = [
      { role: "SUPER_ADMIN", isSuper: true, isManager: true, isStaff: true },
      { role: "MANAGER", isSuper: false, isManager: true, isStaff: true },
      { role: "STAFF", isSuper: false, isManager: false, isStaff: true },
      { role: "CUSTOMER", isSuper: false, isManager: false, isStaff: false },
      { role: "GUEST", isSuper: false, isManager: false, isStaff: false },
      { role: "", isSuper: false, isManager: false, isStaff: false },
      { role: "UNKNOWN_ROLE", isSuper: false, isManager: false, isStaff: false },
    ];

    for (const tc of testCases) {
      expect(isSuperAdmin(tc.role), `isSuperAdmin('${tc.role}')`).toBe(tc.isSuper);
      expect(isManagerOrAbove(tc.role), `isManagerOrAbove('${tc.role}')`).toBe(tc.isManager);
      expect(isStaffOrAbove(tc.role), `isStaffOrAbove('${tc.role}')`).toBe(tc.isStaff);
    }
  });
});
