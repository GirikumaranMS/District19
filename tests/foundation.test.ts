import { describe, it, expect } from "vitest";
import siteConfig, { getWhatsAppUrl } from "@/config/site";
import {
  signToken,
  verifyToken,
  hasRequiredRole,
  isStaffOrAbove,
  isManagerOrAbove,
  isSuperAdmin,
  ROLE_HIERARCHY,
} from "@/lib/auth/jwt";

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

describe("Phase 1: Hardened Custom JWT & RBAC Matrix", () => {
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

  it("enforces strict RBAC role hierarchy", () => {
    expect(ROLE_HIERARCHY.SUPER_ADMIN).toBeGreaterThan(ROLE_HIERARCHY.MANAGER);
    expect(ROLE_HIERARCHY.MANAGER).toBeGreaterThan(ROLE_HIERARCHY.STAFF);
    expect(ROLE_HIERARCHY.STAFF).toBeGreaterThan(ROLE_HIERARCHY.CUSTOMER);

    // Super Admin permissions
    expect(isSuperAdmin("SUPER_ADMIN")).toBe(true);
    expect(isManagerOrAbove("SUPER_ADMIN")).toBe(true);
    expect(isStaffOrAbove("SUPER_ADMIN")).toBe(true);

    // Manager permissions
    expect(isSuperAdmin("MANAGER")).toBe(false);
    expect(isManagerOrAbove("MANAGER")).toBe(true);
    expect(isStaffOrAbove("MANAGER")).toBe(true);

    // Staff permissions
    expect(isSuperAdmin("STAFF")).toBe(false);
    expect(isManagerOrAbove("STAFF")).toBe(false);
    expect(isStaffOrAbove("STAFF")).toBe(true);

    // Customer permissions
    expect(isStaffOrAbove("CUSTOMER")).toBe(false);
    expect(isManagerOrAbove("CUSTOMER")).toBe(false);
    expect(isSuperAdmin("CUSTOMER")).toBe(false);

    // Custom role check helper
    expect(hasRequiredRole("MANAGER", "STAFF")).toBe(true);
    expect(hasRequiredRole("STAFF", "MANAGER")).toBe(false);
  });
});
