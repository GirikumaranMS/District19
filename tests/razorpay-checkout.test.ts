import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import prisma from "@/lib/db/prisma";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { POST as checkoutPost } from "@/app/api/checkout/route";
import { POST as verifyPost } from "@/app/api/payments/verify/route";
import { POST as razorpayWebhookPost } from "@/app/api/webhooks/razorpay/route";
import { POST as ordersPost } from "@/app/api/orders/route";

describe("Phase 4: Razorpay Standard Checkout, COD Removal & Webhook Fulfillment", () => {
  const testEmail = `rzp-cust-${Date.now()}@district19.in`;
  let user: any;
  let product: any;
  let variant: any;
  let cookieHeader = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash("RazorpayPass#2026!", 10);
    user = await prisma.user.create({
      data: {
        name: "Razorpay Buyer",
        email: testEmail,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });

    const session = await createAuthenticatedSession({ user });
    cookieHeader = `d19_token=${session.token}`;

    product = await prisma.product.create({
      data: {
        name: "Razorpay Verified Boxy Tee",
        slug: `rzp-boxy-tee-${Date.now()}`,
        sku: `RZP-${Date.now()}`,
        description: "Test tee for Razorpay Checkout",
        price: 1299,
        isPublished: true,
        variants: {
          create: {
            sku: `RZP-BLK-L-${Date.now()}`,
            colorName: "Obsidian Black",
            colorHex: "#111111",
            size: "L",
            price: 1299,
            stock: 6,
          },
        },
      },
      include: { variants: true },
    });
    variant = product.variants[0];

    await prisma.cart.create({
      data: {
        userId: user.id,
        items: {
          create: {
            productId: product.id,
            variantId: variant.id,
            productName: product.name,
            slug: product.slug,
            color: variant.colorName,
            size: variant.size,
            quantity: 2,
            price: 1299,
          },
        },
      },
    });
  }, 25000);

  afterAll(async () => {
    if (product?.id) {
      await prisma.orderItem.deleteMany({ where: { productId: product.id } }).catch(() => {});
      await prisma.product.delete({ where: { id: product.id } }).catch(() => {});
    }
    if (user?.id) {
      await prisma.order.deleteMany({ where: { userId: user.id } }).catch(() => {});
      await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
    }
    vi.restoreAllMocks();
  }, 25000);

  it("hides technical env key errors when Razorpay keys are missing and rejects COD orders", async () => {
    vi.stubEnv("RAZORPAY_KEY_ID", "");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "");

    const missingKeyRes = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          items: [{ productId: product.id, variantId: variant.id, quantity: 1 }],
          paymentMethod: "UPI",
          shippingAddress: {
            fullName: "Razorpay Buyer",
            email: testEmail,
            phone: "9445377955",
            addressLine1: "19 District Ave",
            city: "Chennai",
            state: "Tamil Nadu",
            postalCode: "600001",
            country: "India",
            shippingMethod: "standard",
          },
        }),
      })
    );
    expect(missingKeyRes.status).toBe(503);
    const missingData = await missingKeyRes.json();
    expect(missingData.message).not.toMatch(/RAZORPAY_|STRIPE_|\.env/i);

    // Explicitly reject COD on both /api/checkout and /api/orders
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_mock_id");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "rzp_test_mock_secret");

    const codCheckout = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          items: [{ productId: product.id, variantId: variant.id, quantity: 1 }],
          paymentMethod: "COD",
          shippingAddress: {
            fullName: "Razorpay Buyer",
            email: testEmail,
            phone: "9445377955",
            addressLine1: "19 District Ave",
            city: "Chennai",
            state: "Tamil Nadu",
            postalCode: "600001",
            country: "India",
            shippingMethod: "standard",
          },
        }),
      })
    );
    expect(codCheckout.status).toBe(400);

    const codOrderRes = await ordersPost(
      new Request("http://localhost:3000/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          items: [{ productId: product.id, variantId: variant.id, quantity: 1 }],
          paymentMethod: "COD",
          shippingAddress: {
            fullName: "Razorpay Buyer",
            email: testEmail,
            phone: "9445377955",
            addressLine1: "19 District Ave",
            city: "Chennai",
            state: "Tamil Nadu",
            postalCode: "600001",
            country: "India",
          },
        }),
      })
    );
    expect(codOrderRes.status).toBe(400);
    expect((await codOrderRes.json()).code).toBe("COD_UNAVAILABLE");

    vi.unstubAllEnvs();
  }, 25000);

  it("rejects tampered client totals (400 PRICE_MISMATCH) before creating Razorpay order", async () => {
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_mock_id");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "rzp_test_mock_secret");

    const res = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          items: [
            {
              productId: product.id,
              variantId: variant.id,
              color: variant.colorName,
              size: variant.size,
              quantity: 2,
            },
          ],
          paymentMethod: "UPI",
          clientTotal: 100, // real total is 2 * 1299 = 2598
          shippingAddress: {
            fullName: "Razorpay Buyer",
            email: testEmail,
            phone: "9445377955",
            addressLine1: "19 District Ave",
            city: "Chennai",
            state: "Tamil Nadu",
            postalCode: "600001",
            country: "India",
            shippingMethod: "standard",
          },
        }),
      })
    );
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("PRICE_MISMATCH");
    vi.unstubAllEnvs();
  }, 25000);

  it("creates Razorpay order in paise, preserves cart on cancel, verifies signature, fulfills via webhook idempotently", async () => {
    const rzpKeyId = "rzp_test_mock_id";
    const rzpKeySecret = "rzp_test_mock_secret_12345";
    const whSecret = "rzp_whsec_test_secret_123";
    vi.stubEnv("RAZORPAY_KEY_ID", rzpKeyId);
    vi.stubEnv("RAZORPAY_KEY_SECRET", rzpKeySecret);
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", whSecret);

    const mockRzpOrderId = `order_rzp_${Date.now()}`;
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url: any, init: any) => {
        if (String(url).includes("api.razorpay.com/v1/orders")) {
          const sentBody = JSON.parse(String(init?.body || "{}"));
          expect(sentBody.amount).toBe(259800);
          expect(sentBody.currency).toBe("INR");
          return new Response(
            JSON.stringify({
              id: mockRzpOrderId,
              entity: "order",
              amount: 259800,
              amount_paid: 0,
              amount_due: 259800,
              currency: "INR",
              receipt: sentBody.receipt,
              status: "created",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
        throw new Error(`Unexpected fetch URL in test: ${url}`);
      });

    const checkoutRes = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          items: [
            {
              productId: product.id,
              variantId: variant.id,
              color: variant.colorName,
              size: variant.size,
              quantity: 2,
            },
          ],
          paymentMethod: "UPI",
          clientTotal: 2598,
          shippingAddress: {
            fullName: "Razorpay Buyer",
            email: testEmail,
            phone: "9445377955",
            addressLine1: "19 District Ave",
            city: "Chennai",
            state: "Tamil Nadu",
            postalCode: "600001",
            country: "India",
            shippingMethod: "standard",
          },
        }),
      })
    );

    expect(checkoutRes.status).toBe(200);
    const checkoutData = await checkoutRes.json();
    expect(checkoutData.provider).toBe("razorpay");
    expect(checkoutData.keyId).toBe(rzpKeyId);
    expect(checkoutData.razorpayOrderId).toBe(mockRzpOrderId);
    expect(checkoutData.amount).toBe(259800);
    expect(JSON.stringify(checkoutData)).not.toContain(rzpKeySecret);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();

    const orderNumber: string = checkoutData.orderNumber;
    const createdOrder = await prisma.order.findUnique({ where: { orderNumber } });
    expect(createdOrder?.status).toBe("PENDING");

    // 1. Cancelled modal keeps DB cart intact
    const cancelRes = await verifyPost(
      new Request("http://localhost:3000/api/payments/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          outcome: "cancelled",
          orderNumber,
          razorpay_order_id: mockRzpOrderId,
          reason: "Closed by user",
        }),
      })
    );
    expect(cancelRes.status).toBe(200);
    expect((await cancelRes.json()).status).toBe("cancelled");
    expect(
      await prisma.cartItem.count({ where: { cart: { userId: user.id } } })
    ).toBe(1);

    // 2. Forged signature rejected (400), cart still intact
    const rzpPaymentId = `pay_rzp_${Date.now()}`;
    const badVerify = await verifyPost(
      new Request("http://localhost:3000/api/payments/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          outcome: "success",
          orderNumber,
          razorpay_order_id: mockRzpOrderId,
          razorpay_payment_id: rzpPaymentId,
          razorpay_signature: "0000forged_signature0000",
        }),
      })
    );
    expect(badVerify.status).toBe(400);

    // 3. Valid signature marks order paid, decrements stock, clears cart
    const validSig = crypto
      .createHmac("sha256", rzpKeySecret)
      .update(`${mockRzpOrderId}|${rzpPaymentId}`)
      .digest("hex");

    const goodVerify = await verifyPost(
      new Request("http://localhost:3000/api/payments/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          outcome: "success",
          orderNumber,
          razorpay_order_id: mockRzpOrderId,
          razorpay_payment_id: rzpPaymentId,
          razorpay_signature: validSig,
          method: "UPI",
        }),
      })
    );
    expect(goodVerify.status).toBe(200);
    expect((await goodVerify.json()).success).toBe(true);

    const updatedVariant = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(updatedVariant?.stock).toBe(4);

    const finalizedOrder = await prisma.order.findUnique({
      where: { id: createdOrder!.id },
      include: { payment: true },
    });
    expect(finalizedOrder?.status).toBe("PROCESSING");
    expect(finalizedOrder?.payment?.status).toBe("COMPLETED");
    expect(finalizedOrder?.payment?.paymentProvider).toBe("razorpay");

    expect(
      await prisma.cartItem.count({ where: { cart: { userId: user.id } } })
    ).toBe(0);

    // 4. Razorpay webhook with forged signature rejected (400)
    const hookPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: rzpPaymentId,
            order_id: mockRzpOrderId,
            amount: 259800,
            currency: "INR",
            method: "upi",
            notes: { orderId: createdOrder!.id, orderNumber },
          },
        },
      },
    });

    const badHook = await razorpayWebhookPost(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: { "x-razorpay-signature": "forged_hex" },
        body: hookPayload,
      })
    );
    expect(badHook.status).toBe(400);

    // 5. Valid Razorpay webhook is deduplicated idempotently without double-decrementing stock
    const whSig = crypto.createHmac("sha256", whSecret).update(hookPayload).digest("hex");
    const goodHook = await razorpayWebhookPost(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: {
          "x-razorpay-signature": whSig,
          "x-razorpay-event-id": `evt_rzp_${Date.now()}`,
        },
        body: hookPayload,
      })
    );
    expect(goodHook.status).toBe(200);
    const hookJson = await goodHook.json();
    expect(hookJson.alreadyCompleted || hookJson.duplicate).toBe(true);

    const stockAfterHook = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(stockAfterHook?.stock).toBe(4);

    vi.unstubAllEnvs();
  }, 30000);
});
