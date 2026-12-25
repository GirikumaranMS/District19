import { describe, it, expect, beforeAll } from "vitest";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { sanitizeReturnUrl } from "@/lib/auth/safe-redirect";
import { POST as adminLoginPost } from "@/app/api/auth/admin-login/route";

describe("OAuth & Admin Auth Hardening", () => {
  it("sanitizeReturnUrl rejects open redirects and keeps safe relative paths", () => {
    expect(sanitizeReturnUrl("https://evil.example/phish")).toBe("/account");
    expect(sanitizeReturnUrl("//evil.example")).toBe("/account");
    expect(sanitizeReturnUrl("/\\evil.example")).toBe("/account");
    expect(sanitizeReturnUrl("/api/auth/me")).toBe("/account");
    expect(sanitizeReturnUrl("/checkout?step=2")).toBe("/checkout?step=2");
    expect(sanitizeReturnUrl("/customize")).toBe("/customize");
  });

  describe("POST /api/auth/admin-login", () => {
    const customerEmail = "security-test-customer@example.com";
    const adminEmail = "security-test-admin@example.com";
    const testPass = "TestStr0ngPass!99";

    beforeAll(async () => {
      const hash = await bcrypt.hash(testPass, 10);
      await prisma.user.upsert({
        where: { email: customerEmail },
        update: { passwordHash: hash, role: "CUSTOMER", isActive: true },
        create: {
          name: "Customer Test",
          email: customerEmail,
          passwordHash: hash,
          role: "CUSTOMER",
          isActive: true,
        },
      });
      await prisma.user.upsert({
        where: { email: adminEmail },
        update: { passwordHash: hash, role: "STAFF", isActive: true, twoFactorEnabled: false },
        create: {
          name: "Staff Test",
          email: adminEmail,
          passwordHash: hash,
          role: "STAFF",
          isActive: true,
          twoFactorEnabled: false,
        },
      });
    });

    it("rejects a non-admin customer with the generic message and sets no cookie", async () => {
      const req = new Request("http://localhost:3000/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email: customerEmail, password: testPass }),
      });

      const res = await adminLoginPost(req);
      const data = await res.json();
      expect(res.status).toBe(401);
      expect(data.message).toBe("Invalid credentials or insufficient access");
      expect(res.headers.get("set-cookie")).toBeNull();
    });

    it("rejects wrong password with the identical generic error", async () => {
      const req = new Request("http://localhost:3000/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email: adminEmail, password: "wrong-password" }),
      });

      const res = await adminLoginPost(req);
      const data = await res.json();
      expect(res.status).toBe(401);
      expect(data.message).toBe("Invalid credentials or insufficient access");
      expect(res.headers.get("set-cookie")).toBeNull();
    });

    it("allows verified staff/admin account and sets d19_token cookie", async () => {
      const req = new Request("http://localhost:3000/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email: adminEmail, password: testPass }),
      });

      const res = await adminLoginPost(req);
      const data = await res.json();
      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(res.headers.get("set-cookie")).toContain("d19_token=");
    });
  });

  it("contains no hardcoded admin/staff passwords in source, seed, or env templates", () => {
    const forbidden = ["district19admin", "district19mgr", "district19staff", "district19pass"];
    const targets = [
      "prisma/seed.ts",
      "app/admin/settings/page.tsx",
      "app/admin/login/page.tsx",
      "app/api/auth/login/route.ts",
      ".env.example",
      ".env.production.example",
      "README.md",
      "HOSTING_SETUP.md",
      "tests/smoke.spec.ts",
    ];
    for (const rel of targets) {
      const full = path.join(process.cwd(), rel);
      const content = fs.readFileSync(full, "utf8");
      for (const word of forbidden) {
        expect(content, `${rel} still contains ${word}`).not.toContain(word);
      }
    }
  });
});
