import { randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { AuthRepository } from "../src/modules/auth/auth.repository.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import type { AddressRecord, ProfileRecord } from "../src/modules/auth/auth.types.js";
import type { OrderRepository, VariantWithProduct } from "../src/modules/orders/orders.repository.js";
import { OrderService } from "../src/modules/orders/orders.service.js";
import type {
  CouponRecord,
  OrderRecord,
  OrderStatus,
  PricedQuoteLine,
  ShippingAddressSnapshot,
} from "../src/modules/orders/orders.types.js";

const VARIANT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PRODUCT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ALICE_ID = "11111111-1111-4111-8111-111111111111";
const BOB_ID = "22222222-2222-4222-8222-222222222222";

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
      "token-bob",
      {
        id: BOB_ID,
        email: "bob@district19.in",
        fullName: "Bob",
        phone: null,
        role: "customer",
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

class MemoryOrderRepository implements OrderRepository {
  public stock = 5;
  public orders = new Map<string, OrderRecord>();
  public coupons: CouponRecord[] = [
    {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      code: "DISTRICT10",
      discountType: "PERCENTAGE",
      discountValue: 10,
      minOrderInr: 1000,
      maxDiscountInr: 300,
      maxUses: 100,
      usedCount: 0,
      validFrom: new Date(Date.now() - 86400_000).toISOString(),
      validUntil: null,
      isActive: true,
    },
  ];

  async getVariantsWithProducts(variantIds: string[]): Promise<VariantWithProduct[]> {
    if (!variantIds.includes(VARIANT_ID)) return [];
    return [
      {
        variantId: VARIANT_ID,
        productId: PRODUCT_ID,
        productName: "Heavyweight Boxy Tee",
        slug: "heavyweight-boxy-tee",
        sku: "D19-BOX-BLK-L",
        productType: "READY_MADE",
        isPublished: true,
        basePriceInr: 1299,
        priceOverrideInr: null,
        colorName: "Obsidian Black",
        colorHex: "#111111",
        size: "L",
        gsm: 260,
        material: "100% Combed Cotton",
        fit: "Oversized Boxy",
        availableStock: this.stock,
        isActive: true,
        primaryImageUrl: "/assets/garments/tee-black.png",
      },
    ];
  }

  async findCouponByCode(code: string): Promise<CouponRecord | null> {
    return this.coupons.find((c) => c.code === code.toUpperCase()) ?? null;
  }

  async listCoupons(): Promise<CouponRecord[]> {
    return this.coupons;
  }

  async createCoupon(input: Omit<CouponRecord, "id" | "usedCount">): Promise<CouponRecord> {
    const rec = { ...input, id: randomUUID(), usedCount: 0 };
    this.coupons.push(rec);
    return rec;
  }

  async findAddressForUser(): Promise<ShippingAddressSnapshot | null> {
    return null;
  }

  async createOrderWithItems(input: {
    userId: string;
    shippingAddress: ShippingAddressSnapshot;
    notes: string | null;
    couponId: string | null;
    couponCode: string | null;
    subtotalInr: number;
    discountInr: number;
    shippingInr: number;
    taxInr: number;
    totalInr: number;
    lines: PricedQuoteLine[];
  }): Promise<OrderRecord> {
    const now = new Date().toISOString();
    const orderId = randomUUID();
    this.stock -= input.lines.reduce((s, l) => s + l.quantity, 0);

    const record: OrderRecord = {
      id: orderId,
      orderNumber: `D19-2026-00${this.orders.size + 1}`,
      userId: input.userId,
      status: "PENDING_PAYMENT",
      paymentStatus: "PENDING",
      subtotalInr: input.subtotalInr,
      discountInr: input.discountInr,
      shippingInr: input.shippingInr,
      taxInr: input.taxInr,
      totalInr: input.totalInr,
      couponCode: input.couponCode,
      shippingAddress: input.shippingAddress,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
      items: input.lines.map((l) => ({
        id: randomUUID(),
        orderId,
        productId: l.productId,
        variantId: l.variantId,
        designId: l.designId,
        designVersionId: l.designVersionId,
        itemType: l.itemType,
        quantity: l.quantity,
        unitPriceInr: l.unitPriceInr,
        lineTotalInr: l.lineTotalInr,
        productSnapshot: l.productSnapshot,
        designSnapshot: l.designSnapshot,
        createdAt: now,
      })),
    };
    this.orders.set(orderId, record);
    return record;
  }

  async listOrders(filters: { userId?: string; status?: OrderStatus; page: number; limit: number }) {
    const all = Array.from(this.orders.values()).filter(
      (o) => (!filters.userId || o.userId === filters.userId) && (!filters.status || o.status === filters.status)
    );
    return { orders: all, total: all.length };
  }

  async findOrderById(orderId: string): Promise<OrderRecord | null> {
    return this.orders.get(orderId) ?? null;
  }

  async cancelOrderAndReleaseStock(orderId: string): Promise<OrderRecord> {
    const order = this.orders.get(orderId)!;
    this.stock += (order.items ?? []).reduce((s, i) => s + i.quantity, 0);
    order.status = "CANCELLED";
    return order;
  }

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<OrderRecord> {
    const order = this.orders.get(orderId)!;
    order.status = status;
    return order;
  }
}

describe("Orders, INR Pricing & Coupons APIs", () => {
  it("computes authoritative server totals with coupon discount, creates order reserving stock, isolates ownership, and releases stock on cancel", async () => {
    const repo = new MemoryOrderRepository();
    const orderService = new OrderService(repo);
    const app = createApp({
      authService: createTestAuthService(),
      orderService,
    });

    // Authoritative quote (2 x 1299 = 2598, 10% coupon = 259.80, taxable = 2338.20, 5% GST = 116.91, shipping = 0)
    const quoteRes = await request(app)
      .post("/api/v1/orders/quote")
      .send({
        items: [{ variantId: VARIANT_ID, quantity: 2, itemType: "READY_MADE" }],
        couponCode: "DISTRICT10",
      });
    expect(quoteRes.status).toBe(200);
    expect(quoteRes.body.data.quote.subtotalInr).toBe(2598);
    expect(quoteRes.body.data.quote.discountInr).toBe(259.8);
    expect(quoteRes.body.data.quote.shippingInr).toBe(0);
    expect(quoteRes.body.data.quote.taxInr).toBe(116.91);
    expect(quoteRes.body.data.quote.totalInr).toBe(2455.11);

    // Reject ordering more than available stock (stock=5)
    const overStockRes = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", "Bearer token-alice")
      .send({
        items: [{ variantId: VARIANT_ID, quantity: 10, itemType: "READY_MADE" }],
        shippingAddress: {
          fullName: "Alice",
          phone: "9445377955",
          addressLine1: "12 Residency Rd",
          city: "Chennai",
          state: "Tamil Nadu",
          postalCode: "600001",
          country: "India",
        },
      });
    expect(overStockRes.status).toBe(409);

    // Create valid order
    const orderRes = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", "Bearer token-alice")
      .send({
        items: [{ variantId: VARIANT_ID, quantity: 2, itemType: "READY_MADE" }],
        couponCode: "DISTRICT10",
        shippingAddress: {
          fullName: "Alice",
          phone: "9445377955",
          addressLine1: "12 Residency Rd",
          city: "Chennai",
          state: "Tamil Nadu",
          postalCode: "600001",
          country: "India",
        },
      });
    expect(orderRes.status).toBe(201);
    expect(repo.stock).toBe(3);
    const orderId = orderRes.body.data.order.id;

    // Ownership isolation: Bob cannot read Alice's order
    const bobRes = await request(app)
      .get(`/api/v1/orders/${orderId}`)
      .set("Authorization", "Bearer token-bob");
    expect(bobRes.status).toBe(403);

    // Cancel releases stock back
    const cancelRes = await request(app)
      .post(`/api/v1/orders/${orderId}/cancel`)
      .set("Authorization", "Bearer token-alice")
      .send({ reason: "Changed size" });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.order.status).toBe("CANCELLED");
    expect(repo.stock).toBe(5);
  });
});
