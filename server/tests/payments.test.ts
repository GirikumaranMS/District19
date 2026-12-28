import { createHmac, randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { RazorpayGateway } from "../src/integrations/razorpay/razorpay.client.js";
import type { AuthRepository } from "../src/modules/auth/auth.repository.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import type { AddressRecord, ProfileRecord } from "../src/modules/auth/auth.types.js";
import type { OrderRepository, VariantWithProduct } from "../src/modules/orders/orders.repository.js";
import type { OrderRecord } from "../src/modules/orders/orders.types.js";
import type { PaymentRecord, PaymentRepository } from "../src/modules/payments/payments.repository.js";
import { PaymentService } from "../src/modules/payments/payments.service.js";

const KEY_SECRET = "rzp_test_key_secret_123";
const WEBHOOK_SECRET = "rzp_test_webhook_secret_456";
const ORDER_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const ALICE_ID = "11111111-1111-4111-8111-111111111111";
const ADMIN_ID = "99999999-9999-4999-8999-999999999999";

function createTestAuthService() {
  const now = new Date().toISOString();
  const users = new Map<string, ProfileRecord>([
    [
      "token-alice",
      {
        id: ALICE_ID,
        email: "alice@district19.in",
        fullName: "Alice",
        phone: null,
        role: "customer",
        avatarUrl: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    [
      "token-admin",
      {
        id: ADMIN_ID,
        email: "ops@district19.in",
        fullName: "Admin Ops",
        phone: null,
        role: "admin",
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

describe("Razorpay Payment Verification & Idempotent Webhooks", () => {
  it("creates Razorpay order, verifies HMAC signatures, deduplicates webhooks, and restricts refunds to admin/staff", async () => {
    const order: OrderRecord = {
      id: ORDER_ID,
      orderNumber: "D19-2026-001001",
      userId: ALICE_ID,
      status: "PENDING_PAYMENT",
      paymentStatus: "PENDING",
      subtotalInr: 1299,
      discountInr: 0,
      shippingInr: 99,
      taxInr: 64.95,
      totalInr: 1462.95,
      couponCode: null,
      shippingAddress: {
        fullName: "Alice",
        phone: "9445377955",
        addressLine1: "12 Residency Rd",
        city: "Chennai",
        state: "Tamil Nadu",
        postalCode: "600001",
        country: "India",
      },
      notes: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const orderRepo: OrderRepository = {
      async getVariantsWithProducts(): Promise<VariantWithProduct[]> {
        return [];
      },
      async findCouponByCode() {
        return null;
      },
      async listCoupons() {
        return [];
      },
      async createCoupon() {
        throw new Error("unused");
      },
      async findAddressForUser() {
        return null;
      },
      async createOrderWithItems() {
        return order;
      },
      async listOrders() {
        return { orders: [order], total: 1 };
      },
      async findOrderById(id) {
        return id === ORDER_ID ? order : null;
      },
      async cancelOrderAndReleaseStock() {
        return order;
      },
      async updateOrderStatus() {
        return order;
      },
    };

    const payments = new Map<string, PaymentRecord>();
    const processedEvents = new Set<string>();

    const paymentRepo: PaymentRepository = {
      async createPaymentAttempt(input) {
        const rec: PaymentRecord = {
          id: randomUUID(),
          orderId: input.orderId,
          provider: "RAZORPAY",
          razorpayOrderId: input.razorpayOrderId,
          razorpayPaymentId: null,
          razorpaySignature: null,
          amountInr: input.amountInr,
          currency: "INR",
          status: "CREATED",
          refundId: null,
          refundAmountInr: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        payments.set(rec.id, rec);
        return rec;
      },
      async findByOrderId(orderId) {
        return Array.from(payments.values()).find((p) => p.orderId === orderId) ?? null;
      },
      async findByRazorpayOrderId(rzpOrderId) {
        return Array.from(payments.values()).find((p) => p.razorpayOrderId === rzpOrderId) ?? null;
      },
      async confirmOrderPaidAtomic(input) {
        if (input.eventId && processedEvents.has(input.eventId)) {
          return { alreadyProcessed: true, jobsCreated: 0 };
        }
        if (input.eventId) processedEvents.add(input.eventId);
        if (order.paymentStatus === "PAID") {
          return { alreadyProcessed: true, jobsCreated: 0 };
        }
        order.paymentStatus = "PAID";
        order.status = "CONFIRMED";
        for (const p of payments.values()) {
          if (p.orderId === input.orderId) {
            p.status = "CAPTURED";
            p.razorpayPaymentId = input.razorpayPaymentId;
            p.razorpaySignature = input.razorpaySignature ?? null;
          }
        }
        return { alreadyProcessed: false, jobsCreated: 1 };
      },
      async markPaymentFailed(orderId) {
        order.paymentStatus = "FAILED";
        for (const p of payments.values()) {
          if (p.orderId === orderId) p.status = "FAILED";
        }
      },
      async markRefundProcessed(input) {
        const rec = payments.get(input.paymentId)!;
        rec.status = "REFUNDED";
        rec.refundId = input.refundId;
        rec.refundAmountInr = input.refundAmountInr;
        order.status = "REFUNDED";
        order.paymentStatus = "REFUNDED";
        return rec;
      },
    };

    const gateway: RazorpayGateway = {
      isConfigured: () => true,
      getPublicKeyId: () => "rzp_test_public_id",
      async createOrder(params) {
        return {
          id: "order_rzp_123456",
          amount: params.amountPaise,
          currency: params.currency,
          receipt: params.receipt,
        };
      },
      async refundPayment(params) {
        return { id: "rfnd_rzp_999", amount: params.amountPaise, status: "processed" };
      },
    };

    const paymentService = new PaymentService(paymentRepo, orderRepo, gateway, {
      keySecret: KEY_SECRET,
      webhookSecret: WEBHOOK_SECRET,
    });

    const app = createApp({
      authService: createTestAuthService(),
      paymentService,
    });

    // 1. Create Razorpay Order
    const initRes = await request(app)
      .post("/api/v1/payments/create-order")
      .set("Authorization", "Bearer token-alice")
      .send({ orderId: ORDER_ID });
    expect(initRes.status).toBe(201);
    expect(initRes.body.data.amountPaise).toBe(146295);

    // 2. Tampered signature rejected
    const badVerify = await request(app)
      .post("/api/v1/payments/verify")
      .set("Authorization", "Bearer token-alice")
      .send({
        orderId: ORDER_ID,
        razorpayOrderId: "order_rzp_123456",
        razorpayPaymentId: "pay_rzp_777",
        razorpaySignature: "tampered_sig",
      });
    expect(badVerify.status).toBe(400);

    // Reset order back to PENDING for clean webhook test with valid HMAC
    order.paymentStatus = "PENDING";
    const webhookBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_rzp_777",
            order_id: "order_rzp_123456",
          },
        },
      },
    });
    const sig = createHmac("sha256", WEBHOOK_SECRET).update(webhookBody).digest("hex");

    // 3. Invalid webhook signature rejected
    const badHook = await request(app)
      .post("/api/v1/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", "bad_signature")
      .send(webhookBody);
    expect(badHook.status).toBe(401);

    // 4. Valid webhook captures order and creates production job
    const goodHook = await request(app)
      .post("/api/v1/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", sig)
      .set("x-razorpay-event-id", "evt_unique_1")
      .send(webhookBody);
    expect(goodHook.status).toBe(200);
    expect(goodHook.body.data.alreadyProcessed).toBe(false);
    expect(goodHook.body.data.jobsCreated).toBe(1);

    // 5. Duplicate webhook is deduplicated idempotently
    const dupHook = await request(app)
      .post("/api/v1/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", sig)
      .set("x-razorpay-event-id", "evt_unique_1")
      .send(webhookBody);
    expect(dupHook.status).toBe(200);
    expect(dupHook.body.data.alreadyProcessed).toBe(true);
    expect(dupHook.body.data.jobsCreated).toBe(0);

    // 6. Customer cannot refund own payment; Admin can
    const custRefund = await request(app)
      .post(`/api/v1/payments/${ORDER_ID}/refund`)
      .set("Authorization", "Bearer token-alice")
      .send({ reason: "Self refund attempt" });
    expect(custRefund.status).toBe(403);

    const adminRefund = await request(app)
      .post(`/api/v1/payments/${ORDER_ID}/refund`)
      .set("Authorization", "Bearer token-admin")
      .send({ reason: "Approved return" });
    expect(adminRefund.status).toBe(200);
    expect(adminRefund.body.data.payment.status).toBe("REFUNDED");
  });
});
