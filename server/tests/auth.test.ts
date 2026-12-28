import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { AppError } from "../src/utils/api-response.js";
import type { AuthRepository } from "../src/modules/auth/auth.repository.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import type { AddressRecord, ProfileRecord, UserRole } from "../src/modules/auth/auth.types.js";

function createInMemoryAuthRepo(): AuthRepository {
  const now = new Date().toISOString();
  const profiles = new Map<string, ProfileRecord>([
    [
      "cust-1",
      {
        id: "cust-1",
        email: "cust1@district19.in",
        fullName: "Customer One",
        phone: "+91 94453 77955",
        role: "customer",
        avatarUrl: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    [
      "admin-1",
      {
        id: "admin-1",
        email: "admin@district19.in",
        fullName: "District Admin",
        phone: null,
        role: "admin",
        avatarUrl: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
  ]);

  const addresses = new Map<string, AddressRecord[]>();

  return {
    async verifyToken(token) {
      if (token === "token-cust-1") return { userId: "cust-1", email: "cust1@district19.in" };
      if (token === "token-admin-1") return { userId: "admin-1", email: "admin@district19.in" };
      return null;
    },
    async signUpCustomer(input) {
      const profile: ProfileRecord = {
        id: `cust-${profiles.size + 1}`,
        email: input.email,
        fullName: input.fullName,
        phone: input.phone ?? null,
        role: "customer",
        avatarUrl: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      profiles.set(profile.id, profile);
      return { profile, verificationRequired: true };
    },
    async signIn({ email }) {
      const found = Array.from(profiles.values()).find((p) => p.email === email);
      if (!found) throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
      return {
        accessToken: found.role === "admin" ? "token-admin-1" : "token-cust-1",
        refreshToken: "refresh-1",
        expiresAt: null,
        user: found,
      };
    },
    async signOut() {},
    async sendPasswordReset() {},
    async findProfileById(userId) {
      return profiles.get(userId) ?? null;
    },
    async updateProfile(userId, patch) {
      const existing = profiles.get(userId);
      if (!existing) throw new AppError(404, "NOT_FOUND", "Profile missing");
      const updated = { ...existing, ...patch };
      profiles.set(userId, updated);
      return updated;
    },
    async setUserRole(targetUserId, role: UserRole) {
      const existing = profiles.get(targetUserId);
      if (!existing) throw new AppError(404, "USER_NOT_FOUND", "Target user not found");
      const updated = { ...existing, role };
      profiles.set(targetUserId, updated);
      return updated;
    },
    async listAddresses(userId) {
      return addresses.get(userId) ?? [];
    },
    async createAddress(userId, input) {
      const record: AddressRecord = {
        ...input,
        id: `addr-${Date.now()}`,
        userId,
        createdAt: now,
        updatedAt: now,
      };
      addresses.set(userId, [...(addresses.get(userId) ?? []), record]);
      return record;
    },
    async updateAddress(userId, addressId, patch) {
      const list = addresses.get(userId) ?? [];
      const idx = list.findIndex((a) => a.id === addressId);
      if (idx < 0) throw new AppError(404, "ADDRESS_NOT_FOUND", "Address not found.");
      const updated = { ...list[idx], ...patch };
      list[idx] = updated;
      return updated;
    },
    async deleteAddress(userId, addressId) {
      const list = addresses.get(userId) ?? [];
      const filtered = list.filter((a) => a.id !== addressId);
      if (filtered.length === list.length) {
        throw new AppError(404, "ADDRESS_NOT_FOUND", "Address not found.");
      }
      addresses.set(userId, filtered);
    },
  };
}

describe("Phase 3: Auth & Role-Based Authorization", () => {
  const app = createApp({ authService: new AuthService(createInMemoryAuthRepo()) });

  it("registers a new user always with customer role", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      email: "newbuyer@district19.in",
      password: "StrongPassword123",
      fullName: "New Buyer",
      role: "admin", // ignored server-side!
    });
    expect(res.status).toBe(201);
    expect(res.body.data.profile.role).toBe("customer");
  });

  it("rejects unauthenticated requests to /auth/me with 401", async () => {
    const res = await request(app).get("/api/v1/auth/me");
    expect(res.status).toBe(401);
  });

  it("blocks self role escalation in PATCH /auth/me via strict schema", async () => {
    const res = await request(app)
      .patch("/api/v1/auth/me")
      .set("Authorization", "Bearer token-cust-1")
      .send({ role: "admin" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("blocks non-admin role assignment (403) and allows admin role assignment (200)", async () => {
    const denied = await request(app)
      .patch("/api/v1/auth/users/cust-1/role")
      .set("Authorization", "Bearer token-cust-1")
      .send({ role: "production_staff" });
    expect(denied.status).toBe(403);

    const allowed = await request(app)
      .patch("/api/v1/auth/users/cust-1/role")
      .set("Authorization", "Bearer token-admin-1")
      .send({ role: "production_staff" });
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.user.role).toBe("production_staff");
  });

  it("isolates customer address mutations by ownership", async () => {
    const created = await request(app)
      .post("/api/v1/auth/addresses")
      .set("Authorization", "Bearer token-cust-1")
      .send({
        fullName: "Customer One",
        phone: "+91 94453 77955",
        addressLine1: "19 Streetway Lane",
        city: "Chennai",
        state: "Tamil Nadu",
        postalCode: "600001",
      });
    expect(created.status).toBe(201);
    const addrId = created.body.data.address.id;

    // Admin trying to delete Customer One's personal address via customer endpoint gets 404
    const crossDelete = await request(app)
      .delete(`/api/v1/auth/addresses/${addrId}`)
      .set("Authorization", "Bearer token-admin-1");
    expect(crossDelete.status).toBe(404);
  });
});
