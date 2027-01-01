import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { createAuthenticatedSession, getActiveSessionUser } from "@/lib/auth/session-server";
import { createAdminSession } from "@/lib/auth/admin-auth";
import { requireAuth } from "@/lib/auth/guards";
import { GET as adminAnalyticsGet } from "@/app/api/admin/analytics/route";
import { GET as couponValidateGet } from "@/app/api/coupons/validate/route";
import { POST as simulatePost } from "@/app/api/admin/demo/simulate/route";

describe("Bug Fixes & Realtime Mock Telemetry Verification", () => {
  const staffEmail = `bugfix-staff-${Date.now()}@district19.in`;
  const custEmail = `bugfix-cust-${Date.now()}@district19.in`;
  const createdOrderIds: string[] = [];
  const createdCouponCodes: string[] = [];
  const createdMsgIds: string[] = [];
  let staffUser: any;
  let custUser: any;

  beforeAll(async () => {
    const hash = await bcrypt.hash("BugfixTest#2026!", 10);
    staffUser = await prisma.adminUser.create({
      data: {
        name: "Bugfix Admin",
        email: staffEmail,
        passwordHash: hash,
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
        lastActiveAt: new Date(),
      },
    });
    custUser = await prisma.user.create({
      data: {
        name: "Bugfix Customer",
        email: custEmail,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        lastActiveAt: new Date(Date.now() - 10 * 60 * 60 * 1000), // 10 hours idle (<24h, >8h)
      },
    });
  });

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.stockMovement.deleteMany({
        where: { referenceId: { in: createdOrderIds } },
      });
      await prisma.order.deleteMany({
        where: { id: { in: createdOrderIds } },
      });
    }
    if (createdCouponCodes.length > 0) {
      await prisma.coupon.deleteMany({
        where: { code: { in: createdCouponCodes } },
      });
    }
    if (createdMsgIds.length > 0) {
      await prisma.contactMessage.deleteMany({
        where: { id: { in: createdMsgIds } },
      });
    }
    await prisma.user.deleteMany({
      where: { email: custEmail },
    });
    if (staffUser?.id) {
      await prisma.adminSession.deleteMany({ where: { adminUserId: staffUser.id } }).catch(() => {});
      await prisma.adminUser.deleteMany({ where: { id: staffUser.id } }).catch(() => {});
    }
  });

  it("Unifies CUSTOMER 24h vs STAFF 8h inactivity windows across getActiveSessionUser and requireAuth", async () => {
    const custSess = await createAuthenticatedSession({ user: custUser });
    const req = new Request("http://localhost:3000/api/auth/me", {
      headers: { cookie: `d19_token=${custSess.token}` },
    });
    const sessionUser = await getActiveSessionUser(req);
    const guardResult = await requireAuth(req, "CUSTOMER");
    expect(sessionUser?.id).toBe(custUser.id);
    expect(guardResult.errorResponse).toBeUndefined();
    expect(guardResult.user?.userId).toBe(custUser.id);
  });

  it("Analytics excludes CANCELLED orders across timeline/topProducts and filters by range", async () => {
    const staffSess = await createAdminSession({ adminUser: staffUser });

    const cancelledOrder = await prisma.order.create({
      data: {
        orderNumber: `D19-BF-CANC-${Date.now()}`,
        userId: custUser.id,
        guestEmail: custEmail,
        guestName: "Cancelled Buyer",
        guestPhone: "9898989898",
        status: "CANCELLED",
        subtotal: 9999,
        total: 9999,
        shippingAddress: "{}",
        items: {
          create: {
            productName: "CANCELLED-EXCLUSIVE-ITEM",
            color: "Black",
            size: "L",
            sku: "CANC-1",
            price: 9999,
            quantity: 1,
            total: 9999,
          },
        },
      },
    });
    createdOrderIds.push(cancelledOrder.id);

    const res = await adminAnalyticsGet(
      new Request("http://localhost:3000/api/admin/analytics?range=today", {
        headers: { cookie: `d19_admin_token=${staffSess.token}` },
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.range).toBe("today");
    expect(Array.isArray(json.revenueTimeline)).toBe(true);
    expect(json.revenueTimeline.length).toBe(6);
    expect(Array.isArray(json.liveActivity)).toBe(true);
    expect(
      (json.topProducts || []).some((p: any) => p.name === "CANCELLED-EXCLUSIVE-ITEM")
    ).toBe(false);
    for (const tp of json.topProducts || []) {
      expect(typeof tp.sold).toBe("number");
      expect(typeof tp.revenue).toBe("number");
    }
  });

  it("Coupons validate endpoint returns maxDiscountAmount and minOrderAmount for client parity", async () => {
    const code = `BFCAP${Date.now().toString().slice(-4)}`;
    createdCouponCodes.push(code);
    await prisma.coupon.create({
      data: {
        code,
        discountType: "PERCENTAGE",
        discountValue: 20,
        minOrderAmount: 1000,
        maxDiscountAmount: 250,
        isActive: true,
      },
    });

    const res = await couponValidateGet(
      new Request(`http://localhost:3000/api/coupons/validate?code=${code}&subtotal=3000`)
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.valid).toBe(true);
    expect(json.discountAmount).toBe(250);
    expect(json.coupon.maxDiscountAmount).toBe(250);
    expect(json.coupon.minOrderAmount).toBe(1000);
  });

  it("Live simulator endpoint injects dev events and blocks production mode", async () => {
    const staffSess = await createAdminSession({ adminUser: staffUser });

    const msgRes = await simulatePost(
      new Request("http://localhost:3000/api/admin/demo/simulate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
          cookie: `d19_admin_token=${staffSess.token}`,
        },
        body: JSON.stringify({ type: "message" }),
      })
    );
    expect(msgRes.status).toBe(200);
    const msgJson = await msgRes.json();
    expect(msgJson.success).toBe(true);
    if (msgJson.id) createdMsgIds.push(msgJson.id);

    const ordRes = await simulatePost(
      new Request("http://localhost:3000/api/admin/demo/simulate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
          cookie: `d19_admin_token=${staffSess.token}`,
        },
        body: JSON.stringify({ type: "custom_order" }),
      })
    );
    expect(ordRes.status).toBe(200);
    const ordJson = await ordRes.json();
    expect(ordJson.success).toBe(true);
    if (ordJson.id) createdOrderIds.push(ordJson.id);

    vi.stubEnv("NODE_ENV", "production");
    try {
      const prodRes = await simulatePost(
        new Request("http://localhost:3000/api/admin/demo/simulate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            origin: "http://localhost:3000",
            cookie: `d19_admin_token=${staffSess.token}`,
          },
          body: JSON.stringify({ type: "order" }),
        })
      );
      expect(prodRes.status).toBe(403);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
