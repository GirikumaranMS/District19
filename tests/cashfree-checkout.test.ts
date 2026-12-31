import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import prisma from "@/lib/db/prisma";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { POST as checkoutPost } from "@/app/api/checkout/route";
import { GET as cashfreeReturnGet } from "@/app/api/payments/cashfree/return/route";
import { POST as cashfreeWebhookPost } from "@/app/api/cashfree-webhook/route";
import { POST as ordersPost } from "@/app/api/orders/route";

function signCashfreeWebhook(rawBody: string, timestamp: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}${rawBody}`, "utf8")
    .digest("base64");
}

describe("Cashfree Payment Gateway, COD Removal & Webhook Fulfillment", () => {
  const testEmail = `cf-cust-${Date.now()}@district19.in`;
  let user: any;
  let product: any;
  let variant: any;
  let cookieHeader = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash("CashfreePass#2026!", 10);
    user = await prisma.user.create({
      data: {
        name: "Cashfree Buyer",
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
        name: "Cashfree Verified Boxy Tee",
        slug: `cf-boxy-tee-${Date.now()}`,
        sku: `CF-${Date.now()}`,
        description: "Test tee for Cashfree Checkout",
        price: 1299,
        isPublished: true,
        variants: {
          create: {
            sku: `CF-BLK-L-${Date.now()}`,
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
    await prisma.webhookEvent
      .deleteMany({ where: { eventId: { contains: "D19-" }, source: "cashfree" } })
      .catch(() => {});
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

  it("hides technical env key errors when Cashfree keys are missing and rejects COD orders", async () => {
    vi.stubEnv("CASHFREE_CLIENT_ID", "");
    vi.stubEnv("CASHFREE_APP_ID", "");
    vi.stubEnv("CASHFREE_CLIENT_SECRET", "");
    vi.stubEnv("CASHFREE_SECRET_KEY", "");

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
            fullName: "Cashfree Buyer",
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
    expect(missingData.message).not.toMatch(/CASHFREE_|PAYU_|STRIPE_|\.env/i);

    vi.stubEnv("CASHFREE_APP_ID", "cf_app_test_123");
    vi.stubEnv("CASHFREE_SECRET_KEY", "cf_secret_test_123");
    vi.stubEnv("CASHFREE_BASE", "https://sandbox.cashfree.com/pg");

    const codCheckoutRes = await checkoutPost(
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
            fullName: "Cashfree Buyer",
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
    expect(codCheckoutRes.status).toBe(400);

    const codOrdersRes = await ordersPost(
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
            fullName: "Cashfree Buyer",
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
    expect(codOrdersRes.status).toBe(400);
    const codOrdersData = await codOrdersRes.json();
    expect(codOrdersData.code).toBe("COD_UNAVAILABLE");
  });

  it("rejects tampered client totals (400 PRICE_MISMATCH) before creating Cashfree order", async () => {
    vi.stubEnv("CASHFREE_APP_ID", "cf_app_test_123");
    vi.stubEnv("CASHFREE_SECRET_KEY", "cf_secret_test_123");
    vi.stubEnv("CASHFREE_BASE", "https://sandbox.cashfree.com/pg");

    const res = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          items: [{ productId: product.id, variantId: variant.id, quantity: 2 }],
          clientTotal: 1,
          paymentMethod: "CARD",
          shippingAddress: {
            fullName: "Cashfree Buyer",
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
    const data = await res.json();
    expect(data.code).toBe("PRICE_MISMATCH");
  });

  it("creates Cashfree order, preserves cart on cancel, verifies webhook signature + Get Order API, and handles refunds idempotently", async () => {
    const cfAppId = "cf_live_test_id";
    const cfSecret = "cf_live_test_secret_xyz";
    vi.stubEnv("CASHFREE_APP_ID", cfAppId);
    vi.stubEnv("CASHFREE_SECRET_KEY", cfSecret);
    vi.stubEnv("CASHFREE_BASE", "https://sandbox.cashfree.com/pg");
    vi.stubEnv("SITE_URL", "https://district19.in");

    let createdOrderNumber = "";
    let orderPaidState = "ACTIVE";
    const mockCfPaymentId = `${Date.now()}`;

    const fetchMock = vi.spyOn(global, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = (init?.method || "GET").toUpperCase();

      if (url.endsWith("/pg/orders") && method === "POST") {
        const parsedBody = JSON.parse(String(init?.body || "{}"));
        createdOrderNumber = parsedBody.order_id;
        expect(parsedBody.order_amount).toBe(2598);
        expect(parsedBody.order_meta.return_url).toBe(
          "https://district19.in/payment-status?order_id={order_id}"
        );
        expect(parsedBody.order_meta.notify_url).toBe(
          "https://district19.in/api/cashfree-webhook"
        );

        return new Response(
          JSON.stringify({
            cf_order_id: 9988776655,
            order_id: createdOrderNumber,
            order_status: "ACTIVE",
            order_amount: 2598,
            order_currency: "INR",
            payment_session_id: "session_cf_test_token_12345",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes(`/pg/orders/${createdOrderNumber}/payments`) && method === "GET") {
        return new Response(
          JSON.stringify(
            orderPaidState === "PAID"
              ? [
                  {
                    cf_payment_id: mockCfPaymentId,
                    order_id: createdOrderNumber,
                    payment_status: "SUCCESS",
                    payment_amount: 2598,
                    payment_currency: "INR",
                    payment_group: "upi",
                  },
                ]
              : [
                  {
                    cf_payment_id: `${mockCfPaymentId}0`,
                    order_id: createdOrderNumber,
                    payment_status: "USER_DROPPED",
                    payment_amount: 2598,
                    payment_currency: "INR",
                    payment_message: "Customer dropped out",
                  },
                ]
          ),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.endsWith(`/pg/orders/${createdOrderNumber}`) && method === "GET") {
        return new Response(
          JSON.stringify({
            cf_order_id: 9988776655,
            order_id: createdOrderNumber,
            order_status: orderPaidState,
            order_amount: 2598,
            order_currency: "INR",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      throw new Error(`Unexpected external fetch: ${method} ${url}`);
    });

    const checkoutRes = await checkoutPost(
      new Request("https://district19.in/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          items: [{ productId: product.id, variantId: variant.id, quantity: 2 }],
          clientTotal: 2598,
          paymentMethod: "UPI",
          shippingAddress: {
            fullName: "Cashfree Buyer",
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
    expect(checkoutData.provider).toBe("cashfree");
    expect(checkoutData.mode).toBe("sandbox");
    expect(checkoutData.paymentSessionId).toBe("session_cf_test_token_12345");

    // 1. User cancels / drops out -> return route preserves cart & redirects to cancelled checkout
    const dropReturnRes = await cashfreeReturnGet(
      new Request(`https://district19.in/api/payments/cashfree/return?order_id=${checkoutData.orderNumber}`)
    );
    expect(dropReturnRes.status).toBe(303);
    expect(dropReturnRes.headers.get("location")).toContain("/checkout?payment_status=cancelled");

    const cartAfterDrop = await prisma.cart.findUnique({
      where: { userId: user.id },
      include: { items: true },
    });
    expect(cartAfterDrop?.items).toHaveLength(1);

    // 2. Forged webhook signature rejected (401)
    const forgedBody = JSON.stringify({
      type: "PAYMENT_SUCCESS_WEBHOOK",
      data: {
        order: { order_id: checkoutData.orderNumber, order_amount: 2598, order_currency: "INR" },
        payment: { cf_payment_id: mockCfPaymentId, payment_status: "SUCCESS", payment_amount: 2598 },
      },
    });
    const forgedRes = await cashfreeWebhookPost(
      new Request("https://district19.in/api/cashfree-webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-webhook-timestamp": "1700000000",
          "x-webhook-signature": "invalid_sig",
        },
        body: forgedBody,
      })
    );
    expect(forgedRes.status).toBe(401);

    // 3. Authoritative PAID webhook verifies signature + Get Order API, fulfills order, deducts stock & clears cart
    orderPaidState = "PAID";
    const ts = String(Date.now());
    const validRawBody = JSON.stringify({
      type: "PAYMENT_SUCCESS_WEBHOOK",
      data: {
        order: { order_id: checkoutData.orderNumber, order_amount: 2598, order_currency: "INR" },
        payment: {
          cf_payment_id: mockCfPaymentId,
          payment_status: "SUCCESS",
          payment_amount: 2598,
          payment_currency: "INR",
          payment_group: "upi",
        },
      },
    });
    const validSig = signCashfreeWebhook(validRawBody, ts, cfSecret);

    const whRes1 = await cashfreeWebhookPost(
      new Request("https://district19.in/api/cashfree-webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-webhook-timestamp": ts,
          "x-webhook-signature": validSig,
        },
        body: validRawBody,
      })
    );
    expect(whRes1.status).toBe(200);
    const whData1 = await whRes1.json();
    expect(whData1.received).toBe(true);
    expect(whData1.orderNumber).toBe(checkoutData.orderNumber);

    const paidOrder = await prisma.order.findUnique({
      where: { orderNumber: checkoutData.orderNumber },
      include: { payment: true },
    });
    expect(paidOrder?.status).toBe("PROCESSING");
    expect(paidOrder?.payment?.status).toBe("COMPLETED");
    expect(paidOrder?.payment?.paymentProvider).toBe("cashfree");
    expect(paidOrder?.payment?.transactionId).toBe(mockCfPaymentId);

    const updatedVariant = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(updatedVariant?.stock).toBe(4);

    const cartAfterPay = await prisma.cart.findUnique({
      where: { userId: user.id },
      include: { items: true },
    });
    expect(cartAfterPay?.items).toHaveLength(0);

    // 4. Duplicate webhook replay is idempotent and does NOT double-deduct stock
    const whRes2 = await cashfreeWebhookPost(
      new Request("https://district19.in/api/cashfree-webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-webhook-timestamp": ts,
          "x-webhook-signature": validSig,
        },
        body: validRawBody,
      })
    );
    expect(whRes2.status).toBe(200);
    const whData2 = await whRes2.json();
    expect(whData2.duplicate).toBe(true);

    const finalVariant = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(finalVariant?.stock).toBe(4);

    // 5. Refund webhook marks payment REFUNDED & updates refundedAmount
    const refundBody = JSON.stringify({
      type: "REFUND_STATUS_WEBHOOK",
      data: {
        refund: {
          cf_refund_id: 11223344,
          cf_payment_id: mockCfPaymentId,
          refund_id: `ref_${Date.now()}`,
          order_id: checkoutData.orderNumber,
          refund_amount: 2598,
          refund_currency: "INR",
          refund_status: "SUCCESS",
          refund_arn: "ARN20260001",
        },
      },
    });
    const refundSig = signCashfreeWebhook(refundBody, ts, cfSecret);
    const refundRes = await cashfreeWebhookPost(
      new Request("https://district19.in/api/cashfree-webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-webhook-timestamp": ts,
          "x-webhook-signature": refundSig,
        },
        body: refundBody,
      })
    );
    expect(refundRes.status).toBe(200);
    const refundedOrder = await prisma.order.findUnique({
      where: { orderNumber: checkoutData.orderNumber },
      include: { payment: true },
    });
    expect(refundedOrder?.refundedAmount).toBe(2598);
    expect(refundedOrder?.payment?.status).toBe("REFUNDED");

    fetchMock.mockRestore();
  });
});
