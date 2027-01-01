import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import prisma from "@/lib/db/prisma";
import { cleanupLeakedTestArtifacts } from "@/lib/demo/realtime-mock";
import { middleware } from "@/middleware";
import { signToken } from "@/lib/auth/jwt";
import { verifyTotpCode } from "@/lib/auth/totp";
import {
  resolveOrCreateOAuthUser,
  verifyGoogleIdTokenClaims,
} from "@/lib/auth/oauth";
import { createAuthenticatedSession, getActiveSessionUser } from "@/lib/auth/session-server";
import { createAdminSession, signAdminJwt } from "@/lib/auth/admin-auth";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as changePasswordPost } from "@/app/api/auth/change-password/route";
import { GET as verifyEmailGet } from "@/app/api/auth/verify-email/route";
import { PUT as addressPut } from "@/app/api/account/addresses/[id]/route";
import { GET as trackOrderGet } from "@/app/api/orders/track/route";
import { POST as contactPost } from "@/app/api/contact/route";
import { GET as adminCouponsGet, POST as adminCouponsPost } from "@/app/api/admin/coupons/route";
import { POST as settingsPost, GET as settingsGet } from "@/app/api/admin/settings/route";
import { getCashfreeBaseUrl, isCashfreeConfigured } from "@/lib/cashfree/client";
import { POST as ordersPost } from "@/app/api/orders/route";

describe("DB, Backend API Parity, Multi-Device Sessions & SSO Hardening", () => {
  const pass = "StrongPass#2026!";
  const customerEmail = "parity-cust@district19.in";
  const adminEmail = "parity-superadmin@district19.in";
  let customerUser: any;
  let adminUser: any;

  beforeAll(async () => {
    const hash = await bcrypt.hash(pass, 10);
    customerUser = await prisma.user.upsert({
      where: { email: customerEmail },
      update: { passwordHash: hash, role: "CUSTOMER", isActive: true, emailVerified: true },
      create: {
        name: "Parity Customer",
        email: customerEmail,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });
    adminUser = await prisma.adminUser.upsert({
      where: { email: adminEmail },
      update: { passwordHash: hash, role: "ADMIN", status: "ACTIVE", isActive: true, twoFactorEnabled: false, deletedAt: null },
      create: {
        name: "Parity Admin",
        email: adminEmail,
        passwordHash: hash,
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
        twoFactorEnabled: false,
      },
    });
  });

  it("Edge middleware redirects unauthenticated visitors to /admin/login, returns 403 to customers, blocks admin subdomain with 404, canonicalizes www, and permits verified staff JWT", async () => {
    const unauthReq = new NextRequest("http://localhost:3000/admin/orders", {
      headers: { host: "localhost:3000" },
    });
    const unauthRes = await middleware(unauthReq);
    expect(unauthRes.status).toBe(307);
    expect(unauthRes.headers.get("location")).toContain("/admin/login");

    const customerToken = signToken({
      userId: customerUser.id,
      email: customerUser.email,
      name: customerUser.name,
      role: "CUSTOMER",
      tokenVersion: customerUser.tokenVersion,
    });
    const custReq = new NextRequest("http://localhost:3000/admin/orders", {
      headers: { host: "localhost:3000", cookie: `d19_token=${customerToken}` },
    });
    const custRes = await middleware(custReq);
    expect(custRes.status).toBe(403);
    expect(await custRes.text()).toContain("403 Forbidden");

    const oldSubdomainRes = await middleware(
      new NextRequest("http://admin.district19.in/login", {
        headers: { host: "admin.district19.in" },
      })
    );
    expect(oldSubdomainRes.status).toBe(404);

    const wwwRes = await middleware(
      new NextRequest("http://www.district19.in/admin/orders?tab=1", {
        headers: { host: "www.district19.in" },
      })
    );
    expect(wwwRes.status).toBe(308);
    expect(wwwRes.headers.get("location")).toBe("https://district19.in/admin/orders?tab=1");

    const adminEdgeToken = signAdminJwt({
      adminUserId: adminUser.id,
      email: adminUser.email,
      name: adminUser.name,
      role: "ADMIN",
      tokenVersion: adminUser.tokenVersion,
      jti: "parity-edge-jti",
    });
    const adminReq = new NextRequest("https://district19.in/admin/orders", {
      headers: { host: "district19.in", cookie: `d19_admin_token=${adminEdgeToken}` },
    });
    const adminRes = await middleware(adminReq);
    expect(adminRes.status).toBe(200);
  });

  it("Multi-device Sessions support independent revocation and change-password keeps current session alive", async () => {
    const reqLogin = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ email: customerEmail, password: pass }),
    });
    const loginRes = await loginPost(reqLogin);
    expect(loginRes.status).toBe(200);
    const cookieHeader1 = loginRes.headers.get("set-cookie") || "";
    const token1Match = cookieHeader1.match(/d19_token=([^;]+)/);
    expect(token1Match).toBeTruthy();

    // Second device session
    const sess2 = await createAuthenticatedSession({
      user: customerUser,
      loginMethod: "password",
    });

    // Verify both tokens work initially
    const u1 = await getActiveSessionUser(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { cookie: `d19_token=${token1Match![1]}` },
      })
    );
    const u2 = await getActiveSessionUser(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { cookie: `d19_token=${sess2.token}` },
      })
    );
    expect(u1?.id).toBe(customerUser.id);
    expect(u2?.id).toBe(customerUser.id);

    // Change password -> issues refreshed session cookie while revoking previous sessions
    const cpReq = new Request("http://localhost:3000/api/auth/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        origin: "http://localhost:3000",
        cookie: `d19_token=${token1Match![1]}`,
      },
      body: JSON.stringify({ currentPassword: pass, newPassword: pass }),
    });
    const cpRes = await changePasswordPost(cpReq);
    expect(cpRes.status).toBe(200);
    const refreshedCookie = cpRes.headers.get("set-cookie") || "";
    const refreshedMatch = refreshedCookie.match(/d19_token=([^;]+)/);
    expect(refreshedMatch).toBeTruthy();

    // Previous session token must now be invalid; refreshed cookie must be active
    const oldCheck = await getActiveSessionUser(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { cookie: `d19_token=${sess2.token}` },
      })
    );
    expect(oldCheck).toBeNull();

    const newCheck = await getActiveSessionUser(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { cookie: `d19_token=${refreshedMatch![1]}` },
      })
    );
    expect(newCheck?.id).toBe(customerUser.id);
    customerUser = await prisma.user.findUniqueOrThrow({ where: { id: customerUser.id } });
  });

  it("TOTP rejects 6 multi-byte UTF-8 characters safely without throwing RangeError", () => {
    const res = verifyTotpCode("JBSWY3DPEHPK3PXP", "€€", 0);
    expect(res.isValid).toBe(false);
  });

  it("Google OIDC nonce/claims helper validates accurately", () => {
    const header = Buffer.from(JSON.stringify({ alg: "RS256" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: "https://accounts.google.com",
        aud: "test-client-id",
        nonce: "abc123",
        exp: Math.floor(Date.now() / 1000) + 300,
      })
    ).toString("base64url");
    const fakeIdToken = `${header}.${payload}.sig`;
    expect(verifyGoogleIdTokenClaims(fakeIdToken, "abc123", "test-client-id")).toBe(true);
    expect(verifyGoogleIdTokenClaims(fakeIdToken, "wrong-nonce", "test-client-id")).toBe(false);
  });

  it("OAuth with unverified email does not auto-claim guest orders until email verification completes", async () => {
    const unverifiedEmail = `unverified-sso-${Date.now()}@district19.in`;
    const orphanOrder = await prisma.order.create({
      data: {
        orderNumber: `D19-UNVERIFIED-${Date.now()}`,
        guestEmail: unverifiedEmail,
        guestName: "Victim Guest",
        guestPhone: "9876500001",
        status: "PROCESSING",
        subtotal: 500,
        total: 500,
        shippingAddress: JSON.stringify({ fullName: "Victim", addressLine1: "Road 1", phone: "9876500001" }),
      },
    });

    const oauthRes = await resolveOrCreateOAuthUser({
      provider: "google",
      providerAccountId: `goog_${Date.now()}`,
      email: unverifiedEmail,
      emailVerified: false,
      name: "Unverified User",
    });
    expect(oauthRes.status).toBe("ok");
    const createdUserId = (oauthRes as any).userId;

    // Order must remain unclaimed while emailVerified === false
    const beforeVerify = await prisma.order.findUnique({ where: { id: orphanOrder.id } });
    expect(beforeVerify?.userId).toBeNull();

    // Now verify email via signed verify-email token
    const vToken = signToken(
      {
        userId: createdUserId,
        email: unverifiedEmail,
        name: "Unverified User",
        role: "CUSTOMER",
        tokenVersion: 1,
        type: "email-verify",
      },
      "1h"
    );
    const vRes = await verifyEmailGet(
      new Request(`http://localhost:3000/api/auth/verify-email?token=${encodeURIComponent(vToken)}`)
    );
    expect(vRes.status).toBe(307);

    const afterVerify = await prisma.order.findUnique({ where: { id: orphanOrder.id } });
    expect(afterVerify?.userId).toBe(createdUserId);
  });

  it("Address PUT blocks mass-assignment of userId (400)", async () => {
    const addr = await prisma.address.create({
      data: {
        userId: customerUser.id,
        fullName: "Original Name",
        phone: "9998887776",
        addressLine1: "123 District St",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560001",
      },
    });
    const custSess = await createAuthenticatedSession({ user: customerUser });
    const req = new Request(`http://localhost:3000/api/account/addresses/${addr.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        origin: "http://localhost:3000",
        cookie: `d19_token=${custSess.token}`,
      },
      body: JSON.stringify({ fullName: "Hack", userId: adminUser.id }),
    });
    const res = await addressPut(req, { params: { id: addr.id } });
    expect(res.status).toBe(400);
    const check = await prisma.address.findUnique({ where: { id: addr.id } });
    expect(check?.userId).toBe(customerUser.id);
  });

  it("Cashfree helper resolves base URL cleanly and checks key config", () => {
    expect(getCashfreeBaseUrl("sandbox")).toBe("https://sandbox.cashfree.com/pg");
    expect(getCashfreeBaseUrl("production")).toBe("https://api.cashfree.com/pg");
    vi.stubEnv("CASHFREE_CLIENT_ID", "");
    vi.stubEnv("CASHFREE_APP_ID", "");
    vi.stubEnv("CASHFREE_CLIENT_SECRET", "");
    vi.stubEnv("CASHFREE_SECRET_KEY", "");
    expect(isCashfreeConfigured()).toBe(false);
    vi.unstubAllEnvs();
  });

  it("Orders create online payment as PENDING, block variant oversell, and support Track Order & Admin Coupons", async () => {
    const custSess = await createAuthenticatedSession({ user: customerUser });
    const adminSess = await createAdminSession({ adminUser });

    // Create product with stock=1
    const prod = await prisma.product.create({
      data: {
        name: "Stock Race Test Tee",
        slug: `stock-race-tee-${Date.now()}`,
        sku: `SRT-${Date.now()}`,
        description: "Test",
        price: 799,
        variants: {
          create: {
            sku: `SRT-V-${Date.now()}`,
            colorName: "Black",
            colorHex: "#000000",
            size: "M",
            price: 799,
            stock: 1,
          },
        },
      },
      include: { variants: true },
    });
    const variantId = prod.variants[0].id;

    // Attempt to order qty=2 when stock=1 -> 409 Conflict (stock untouched)
    const oversellReq = new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        origin: "http://localhost:3000",
        cookie: `d19_token=${custSess.token}`,
      },
      body: JSON.stringify({
        items: [{ productId: prod.id, variantId, quantity: 2 }],
        shippingAddress: {
          fullName: "Parity Customer",
          email: customerEmail,
          phone: "9000011111",
          addressLine1: "Line 1",
          city: "Chennai",
          state: "TN",
          postalCode: "600001",
        },
        paymentMethod: "UPI",
      }),
    });
    const oversellRes = await ordersPost(oversellReq);
    expect(oversellRes.status).toBe(409);

    // Order qty=1 -> PENDING order + PENDING payment + StockMovement created
    const validOrderReq = new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        origin: "http://localhost:3000",
        cookie: `d19_token=${custSess.token}`,
      },
      body: JSON.stringify({
        items: [{ productId: prod.id, variantId, quantity: 1 }],
        shippingAddress: {
          fullName: "Parity Customer",
          email: customerEmail,
          phone: "9000011111",
          addressLine1: "Line 1",
          city: "Chennai",
          state: "TN",
          postalCode: "600001",
        },
        paymentMethod: "UPI",
      }),
    });
    const validOrderRes = await ordersPost(validOrderReq);
    expect(validOrderRes.status).toBe(200);
    const ordJson = await validOrderRes.json();
    expect(ordJson.order.status).toBe("PENDING");
    expect(ordJson.order.payment.status).toBe("PENDING");

    const movement = await prisma.stockMovement.findFirst({
      where: { referenceId: ordJson.orderId, itemId: variantId },
    });
    expect(movement?.type).toBe("ORDER_DEDUCTION");
    expect(movement?.quantity).toBe(-1);

    // Track Order lookup with verified phone
    const trackRes = await trackOrderGet(
      new Request(
        `http://localhost:3000/api/orders/track?order=${encodeURIComponent(ordJson.orderNumber)}&contact=9000011111`
      )
    );
    expect(trackRes.status).toBe(200);
    const trackData = await trackRes.json();
    expect(trackData.tracking.orderNumber).toBe(ordJson.orderNumber);

    // Admin Coupons CRUD
    const cCode = `PARITY${Date.now().toString().slice(-4)}`;
    const createCpnRes = await adminCouponsPost(
      new Request("http://localhost:3000/api/admin/coupons", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
          cookie: `d19_admin_token=${adminSess.token}`,
        },
        body: JSON.stringify({
          code: cCode,
          discountType: "FREE_SHIPPING",
          discountValue: 0,
        }),
      })
    );
    expect(createCpnRes.status).toBe(200);
    const listCpnRes = await adminCouponsGet(
      new Request("http://localhost:3000/api/admin/coupons", {
        headers: { cookie: `d19_admin_token=${adminSess.token}` },
      })
    );
    const listCpnJson = await listCpnRes.json();
    expect(listCpnJson.coupons.some((c: any) => c.code === cCode)).toBe(true);

    // Contact form persists to ContactMessage
    const ctcRes = await contactPost(
      new Request("http://localhost:3000/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({
          fullName: "Parity Tester",
          email: "tester@district19.in",
          subject: "Order Inquiry",
          message: "Testing real ContactMessage DB persistence.",
        }),
      })
    );
    expect(ctcRes.status).toBe(200);

    // Store settings persist to DB & mask secret passwords on GET (restore original setting afterwards)
    const prevMaster = await prisma.storeSetting.findUnique({
      where: { key: "district19_store_settings_master" },
    });
    try {
      const setRes = await settingsPost(
        new Request("http://localhost:3000/api/admin/settings", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            origin: "http://localhost:3000",
            cookie: `d19_admin_token=${adminSess.token}`,
          },
          body: JSON.stringify({
            storeName: "DISTRICT19 TEST LAB",
            smtpHost: "smtp.example.com",
            smtpPassword: "super-secret-smtp-pass",
          }),
        })
      );
      expect(setRes.status).toBe(200);

      const getSetRes = await settingsGet(
        new Request("http://localhost:3000/api/admin/settings", {
          headers: { cookie: `d19_admin_token=${adminSess.token}` },
        })
      );
      const getSetJson = await getSetRes.json();
      expect(getSetJson.settings.storeName).toBe("DISTRICT19 TEST LAB");
      expect(getSetJson.settings.smtpPassword).toBe("••••••••");
    } finally {
      if (prevMaster) {
        await prisma.storeSetting.update({
          where: { key: "district19_store_settings_master" },
          data: { value: prevMaster.value },
        });
      } else {
        await prisma.storeSetting.deleteMany({
          where: { key: "district19_store_settings_master" },
        });
      }
    }
  }, 60000);

  afterAll(async () => {
    await prisma.contactMessage.deleteMany({
      where: { email: "tester@district19.in" },
    });
    await prisma.stockMovement.deleteMany({
      where: { itemName: { contains: "Stock Race Test Tee" } },
    });
    await cleanupLeakedTestArtifacts(prisma);
  });
});
