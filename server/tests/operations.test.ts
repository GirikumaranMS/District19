import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { AuthRepository } from "../src/modules/auth/auth.repository.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import type { AddressRecord, ProfileRecord } from "../src/modules/auth/auth.types.js";
import {
  ALLOWED_JOB_TRANSITIONS,
  type ProductionJobRecord,
  type ProductionJobStatus,
  type ProductionRepository,
  ProductionService,
} from "../src/modules/production/production.service.js";
import {
  type ShipmentRecord,
  type ShipmentRepository,
  ShipmentService,
} from "../src/modules/shipments/shipments.routes.js";
import { AppError } from "../src/utils/api-response.js";

const JOB_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const ORDER_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

function createTestAuthService() {
  const now = new Date().toISOString();
  const users = new Map<string, ProfileRecord>([
    [
      "token-customer",
      {
        id: "11111111-1111-4111-8111-111111111111",
        email: "cust@district19.in",
        fullName: "Customer",
        phone: null,
        role: "customer",
        avatarUrl: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    [
      "token-prod",
      {
        id: "22222222-2222-4222-8222-222222222222",
        email: "prod@district19.in",
        fullName: "Prod Staff",
        phone: null,
        role: "production_staff",
        avatarUrl: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    [
      "token-order",
      {
        id: "33333333-3333-4333-8333-333333333333",
        email: "orders@district19.in",
        fullName: "Order Staff",
        phone: null,
        role: "order_staff",
        avatarUrl: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
  ]);

  const repo: AuthRepository = {
    async verifyToken(token) {
      const p = users.get(token);
      return p ? { userId: p.id, email: p.email } : null;
    },
    async signUpCustomer() {
      throw new Error("unused");
    },
    async signIn() {
      throw new Error("unused");
    },
    async signOut() {},
    async sendPasswordReset() {},
    async findProfileById(id) {
      for (const p of users.values()) if (p.id === id) return p;
      return null;
    },
    async updateProfile() {
      throw new Error("unused");
    },
    async setUserRole() {
      throw new Error("unused");
    },
    async listAddresses(): Promise<AddressRecord[]> {
      return [];
    },
    async createAddress() {
      throw new Error("unused");
    },
    async updateAddress() {
      throw new Error("unused");
    },
    async deleteAddress() {},
  };

  return new AuthService(repo);
}

describe("Production workflow, RBAC & Shipments", () => {
  it("enforces role permissions, validates manufacturing job state transitions, and creates manual shipments", async () => {
    const job: ProductionJobRecord = {
      id: JOB_ID,
      jobNumber: "JOB-2026-001001",
      orderId: ORDER_ID,
      orderItemId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      productId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      variantId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      sku: "D19-BOX-BLK-L",
      size: "L",
      colorName: "Obsidian Black",
      quantity: 1,
      printMethod: "DTG",
      frontPrintFile: "https://storage.local/production-exports/front.png",
      backPrintFile: null,
      sleevePrintFiles: {},
      productionNotes: null,
      assignedTo: null,
      status: "DESIGN_REVIEW",
      qualityStatus: "PENDING",
      startedAt: null,
      completedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const events: Array<Record<string, unknown>> = [];

    const prodRepo: ProductionRepository = {
      async listJobs() {
        return [job];
      },
      async findJobById(id) {
        return id === JOB_ID ? { job, events, materials: [] } : null;
      },
      async transitionJob(input) {
        const allowed = ALLOWED_JOB_TRANSITIONS[job.status] ?? [];
        if (!allowed.includes(input.toStatus)) {
          throw new AppError(409, "INVALID_JOB_TRANSITION", "Invalid transition");
        }
        events.push({ from_status: job.status, to_status: input.toStatus, notes: input.notes });
        job.status = input.toStatus;
        return job;
      },
      async recordMaterialUsage() {
        return {};
      },
    };

    const shipmentRepo: ShipmentRepository = {
      async listShipments(): Promise<ShipmentRecord[]> {
        return [];
      },
      async findByOrderId() {
        return null;
      },
      async getOrderSummary(id) {
        return id === ORDER_ID
          ? { id: ORDER_ID, orderNumber: "D19-2026-001001", userId: "11111111-1111-4111-8111-111111111111" }
          : null;
      },
      async upsertForOrder(input) {
        return {
          id: "99999999-1111-4111-8111-111111111111",
          orderId: input.orderId,
          provider: input.provider,
          carrierName: input.carrierName,
          trackingNumber: input.trackingNumber,
          awbCode: input.awbCode,
          status: input.status,
          trackingUrl: input.trackingUrl,
          shippedAt: new Date().toISOString(),
          deliveredAt: null,
          createdAt: new Date().toISOString(),
        };
      },
      async updateStatus(id, patch) {
        return {
          id,
          orderId: ORDER_ID,
          provider: "MANUAL",
          carrierName: "BlueDart",
          trackingNumber: patch.trackingNumber ?? null,
          awbCode: null,
          status: patch.status,
          trackingUrl: patch.trackingUrl ?? null,
          shippedAt: null,
          deliveredAt: null,
          createdAt: new Date().toISOString(),
        };
      },
    };

    const app = createApp({
      authService: createTestAuthService(),
      productionService: new ProductionService(prodRepo),
      shipmentService: new ShipmentService(shipmentRepo),
    });

    // Customer cannot access manufacturing queue
    const custRes = await request(app)
      .get("/api/v1/production/jobs")
      .set("Authorization", "Bearer token-customer");
    expect(custRes.status).toBe(403);

    // Order staff cannot transition production job state (requires admin or production_staff)
    const orderStaffRes = await request(app)
      .patch(`/api/v1/production/jobs/${JOB_ID}/transition`)
      .set("Authorization", "Bearer token-order")
      .send({ toStatus: "ALLOCATED" });
    expect(orderStaffRes.status).toBe(403);

    // Production staff cannot jump directly from DESIGN_REVIEW to DELIVERED
    const badJump = await request(app)
      .patch(`/api/v1/production/jobs/${JOB_ID}/transition`)
      .set("Authorization", "Bearer token-prod")
      .send({ toStatus: "DELIVERED" });
    expect(badJump.status).toBe(409);

    // Valid transition: DESIGN_REVIEW -> ALLOCATED -> PRINTING -> QUALITY_CHECK -> APPROVED -> PACKING
    for (const next of ["ALLOCATED", "PRINTING", "QUALITY_CHECK", "APPROVED", "PACKING"] as ProductionJobStatus[]) {
      const ok = await request(app)
        .patch(`/api/v1/production/jobs/${JOB_ID}/transition`)
        .set("Authorization", "Bearer token-prod")
        .send({ toStatus: next });
      expect(ok.status).toBe(200);
      expect(ok.body.data.job.status).toBe(next);
    }

    // Order staff creates manual courier dispatch
    const shipRes = await request(app)
      .post("/api/v1/shipments")
      .set("Authorization", "Bearer token-order")
      .send({
        orderId: ORDER_ID,
        provider: "MANUAL",
        carrierName: "BlueDart Express",
        trackingNumber: "BD99887766",
      });
    expect(shipRes.status).toBe(201);
    expect(shipRes.body.data.shipment.trackingNumber).toBe("BD99887766");
  });
});
