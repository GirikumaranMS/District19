import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import siteConfig, { getInstagramDmLink, getWhatsAppUrl, INSTAGRAM_DM_MESSAGE } from "@/config/site";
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
import { getR2Config, resolveR2PublicUrl } from "@/lib/storage/r2";
import { isAllowedArtworkUrl } from "@/lib/customizer/design-schema";
import nextConfig from "../next.config.mjs";

describe("Phase 1: Foundation & Site Configuration", () => {
  it("exports correct District19 brand configuration", () => {
    expect(siteConfig.name).toBe("District19");
    expect(siteConfig.tagline).toBe("YOUR FIT. YOUR STORY. YOUR DISTRICT.");
    expect(siteConfig.contact.email).toBe("district19official@gmail.com");
    expect(siteConfig.contact.whatsappClean).toBe("919445377955");
    expect(siteConfig.policies.hasReturnsPolicy).toBe(false);
  });

  it("generates correct, URL-encoded WhatsApp click-to-chat links", () => {
    const defaultUrl = getWhatsAppUrl();
    expect(defaultUrl).toBe(
      "https://wa.me/919445377955?text=I%27m%20interested%20in%20your%20T-shirts%20and%20have%20an%20enquiry%20regarding%20an%20order.%20Could%20you%20please%20help%20me%3F"
    );

    const customMsg = "Custom inquiry for order D19-2026-001";
    const customUrl = getWhatsAppUrl(customMsg);
    expect(customUrl).toBe("https://wa.me/919445377955?text=Custom%20inquiry%20for%20order%20D19-2026-001");
  });

  it("calculates free shipping threshold correctly", () => {
    const threshold = siteConfig.shipping.freeShippingThreshold;
    expect(threshold).toBe(1);
    expect(siteConfig.shipping.flatShippingFee).toBe(200);
    expect(0 >= threshold).toBe(false);
    expect(1 >= threshold).toBe(true);
    expect(599 >= threshold).toBe(true);
    expect(800 >= threshold).toBe(true);
    expect(1200 >= threshold).toBe(true);
  });

  it("verifies single confirmed phone number and shipping rules across siteConfig", () => {
    expect(siteConfig.contact.phone).toBe("+91 94453 77955");
    expect(siteConfig.contact.phoneFormatted).toBe("+91 94453 77955");
    expect(siteConfig.contact.whatsappNumber).toBe("+91 94453 77955");
    expect(siteConfig.contact.whatsappClean).toBe("919445377955");
    expect(siteConfig.contact.email).toBe("district19official@gmail.com");
    expect(siteConfig.social.instagram).toBe("https://www.instagram.com/district19_official_2");
    expect(siteConfig.social.instagramHandle).toBe("@district19_official_2");
    expect(siteConfig.social.instagramDm).toBe("https://ig.me/m/district19_official_2");
    expect(getInstagramDmLink()).toBe("https://ig.me/m/district19_official_2");
    expect(INSTAGRAM_DM_MESSAGE).toBe(
      "I'm interested in your T-shirts and have an enquiry regarding an order. Could you please help me?"
    );

    expect(siteConfig.shipping.minDays).toBe(7);
    expect(siteConfig.shipping.maxDays).toBe(10);
    expect(siteConfig.pricing.defaultMinCustomPrice).toBe(500);

    // Defect notice policy has no hours/days deadline
    expect(siteConfig.policies.cancellationAndDefectsNotice).toContain(
      "If your order arrives damaged, defective or with a printing error, contact us on WhatsApp +91 94453 77955 or district19official@gmail.com with photos and your order ID, and we will review it."
    );
    expect(siteConfig.policies.cancellationAndDefectsNotice).not.toMatch(/48 hours|24 hours|unboxing video/i);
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
      path.join(rootDir, "app", "(store)", "(info)", "about", "page.tsx"),
      path.join(rootDir, "app", "(store)", "(info)", "faq", "page.tsx"),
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
      /48 hours/i,
      /unboxing video/i,
      /wash-tested/i,
      /printed in chennai/i,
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
    const roles: Role[] = ["SUPER_ADMIN", "ADMIN", "MANAGER", "STAFF", "CUSTOMER"];

    // Expected truth table: hasRequiredRole(userRole, requiredRole)
    const expectedMatrix: Record<Role, Record<Role, boolean>> = {
      SUPER_ADMIN: {
        SUPER_ADMIN: true,
        ADMIN: true,
        MANAGER: true,
        STAFF: true,
        CUSTOMER: true,
      },
      ADMIN: {
        SUPER_ADMIN: false,
        ADMIN: true,
        MANAGER: true,
        STAFF: true,
        CUSTOMER: true,
      },
      MANAGER: {
        SUPER_ADMIN: false,
        ADMIN: false,
        MANAGER: true,
        STAFF: true,
        CUSTOMER: true,
      },
      STAFF: {
        SUPER_ADMIN: false,
        ADMIN: false,
        MANAGER: false,
        STAFF: true,
        CUSTOMER: true,
      },
      CUSTOMER: {
        SUPER_ADMIN: false,
        ADMIN: false,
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
      { role: "ADMIN", isSuper: false, isManager: true, isStaff: true },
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

describe("Phase 5: Cloudflare R2 Storage Config & Artwork URL Validation", () => {
  it("supports both R2_BUCKET and R2_BUCKET_NAME and resolves R2 public or proxy URLs", () => {
    const prevEnv = { ...process.env };
    try {
      process.env.R2_ACCOUNT_ID = "acc_123";
      process.env.R2_ACCESS_KEY_ID = "key_123";
      process.env.R2_SECRET_ACCESS_KEY = "sec_123";
      delete process.env.R2_BUCKET_NAME;
      process.env.R2_BUCKET = "district19-media";
      process.env.R2_PUBLIC_URL = "https://media.district19.in/";

      const cfg = getR2Config();
      expect(cfg?.bucketName).toBe("district19-media");
      expect(cfg?.publicUrl).toBe("https://media.district19.in");
      expect(resolveR2PublicUrl("custom-artwork/2026-12-31/art.png")).toBe(
        "https://media.district19.in/custom-artwork/2026-12-31/art.png"
      );

      delete process.env.R2_PUBLIC_URL;
      expect(resolveR2PublicUrl("custom-artwork/2026-12-31/art.png")).toBe(
        "/api/artwork/r2?key=custom-artwork%2F2026-12-31%2Fart.png"
      );
    } finally {
      process.env = prevEnv;
    }
  });

  it("validates R2_PUBLIC_URL, r2.dev, local, and blocks SVG/untrusted artwork URLs", () => {
    const prevPublic = process.env.R2_PUBLIC_URL;
    try {
      process.env.R2_PUBLIC_URL = "https://media.district19.in";
      expect(isAllowedArtworkUrl("/api/artwork/sample.png")).toBe(true);
      expect(isAllowedArtworkUrl("/api/artwork/r2?key=custom-artwork%2Fabc.png")).toBe(true);
      expect(isAllowedArtworkUrl("https://pub-123.r2.dev/custom-artwork/art.webp")).toBe(true);
      expect(isAllowedArtworkUrl("https://media.district19.in/custom-artwork/art.png")).toBe(true);
      expect(isAllowedArtworkUrl("https://media.district19.in/custom-artwork/xss.svg")).toBe(false);
      expect(isAllowedArtworkUrl("https://evil.example.com/art.png")).toBe(false);
    } finally {
      if (prevPublic === undefined) delete process.env.R2_PUBLIC_URL;
      else process.env.R2_PUBLIC_URL = prevPublic;
    }
  });
});
