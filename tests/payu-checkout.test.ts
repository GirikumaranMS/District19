import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import prisma from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { POST as checkoutPost } from "@/app/api/checkout/route";
import { POST as payuSuccessPost } from "@/app/api/payments/payu/success/route";
import { POST as payuFailurePost } from "@/app/api/payments/payu/failure/route";
import { POST as payuWebhookPost } from "@/app/api/payments/payu/webhook/route";
import { POST as ordersPost } from "@/app/api/orders/route";
import {
  computePayuRequestHash,
  computePayuResponseHash,
  formatPayuAmount,
} from "@/lib/payu/client";

describe("PayU Hosted Checkout, COD Removal & Verification Flow", () => {
  const testEmail = `payu-cust-${Date.now()}@district19.in`;
  let user: any;
  let product: any;
  let variant: any;
  let cookieHeader = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash("PayuPass#2026!", 10);
    user = await prisma.user.create({
      data: {
        name: "PayU Buyer",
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
        name: "PayU Verified Boxy Tee",
        slug: `payu-boxy-tee-${Date.now()}`,
        sku: `PAYU-${Date.now()}`,
        description: "Test tee for PayU Hosted Checkout",
        price: 1299,
        isPublished: true,
        variants: {
          create: {
            sku: `PAYU-BLK-L-${Date.now()}`,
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

  it("hides technical env key errors when PayU keys are missing and rejects COD orders", async () => {
    vi.stubEnv("PAYU_MERCHANT_KEY", "");
    vi.stubEnv("PAYU_SALT", "");
    vi.stubEnv("PAYU_MERCHANT_SALT", "");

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
            fullName: "PayU Buyer",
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
    expect(missingData.message).not.toMatch(/PAYU_|STRIPE_|\.env/i);

    vi.stubEnv("PAYU_MERCHANT_KEY", "test_merchant_key");
    vi.stubEnv("PAYU_MERCHANT_SALT", "test_merchant_salt");
    vi.stubEnv("PAYU_ENV", "test");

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
            fullName: "PayU Buyer",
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
            fullName: "PayU Buyer",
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

  it("rejects tampered client totals (400 PRICE_MISMATCH) before creating pending PayU order", async () => {
    vi.stubEnv("PAYU_MERCHANT_KEY", "test_merchant_key");
    vi.stubEnv("PAYU_MERCHANT_SALT", "test_merchant_salt");
    vi.stubEnv("PAYU_ENV", "test");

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
            fullName: "PayU Buyer",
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

  it("generates SHA-512 hash, preserves cart on failure, verifies response hash + verify_payment API, and handles webhooks idempotently", async () => {
    const key = "gtKFFx";
    const salt = "4R38IvwiV57FwVpsgOvTXBdLE4tHUXFW";
    vi.stubEnv("PAYU_MERCHANT_KEY", key);
    vi.stubEnv("PAYU_SALT", salt);
    vi.stubEnv("PAYU_MODE", "test");

    const checkoutRes = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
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
            fullName: "PayU Buyer",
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
    expect(checkoutData.provider).toBe("payu");
    expect(checkoutData.actionUrl).toBe("https://test.payu.in/_payment");
    expect(checkoutData.params.phone).toBe("9445377955");
    expect(checkoutData.params.enforce_paymethod).toBeUndefined();

    const expectedReqHash = computePayuRequestHash({
      key,
      txnid: checkoutData.txnid,
      amount: formatPayuAmount(2598),
      productinfo: checkoutData.params.productinfo,
      firstname: checkoutData.params.firstname,
      email: checkoutData.params.email,
      udf1: checkoutData.orderNumber,
      udf2: "UPI",
      salt,
    });
    expect(checkoutData.params.hash).toBe(expectedReqHash);

    // 1. Failure callback must preserve cart & redirect back to checkout
    const failForm = new URLSearchParams({
      key,
      txnid: checkoutData.txnid,
      amount: "2598.00",
      productinfo: checkoutData.params.productinfo,
      firstname: checkoutData.params.firstname,
      email: checkoutData.params.email,
      udf1: checkoutData.orderNumber,
      udf2: "UPI",
      status: "failure",
      error_Message: "User Cancelled",
    });

    const failRes = await payuFailurePost(
      new Request("http://localhost:3000/api/payments/payu/failure", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: failForm.toString(),
      })
    );
    expect(failRes.status).toBe(303);
    expect(failRes.headers.get("location")).toContain("/checkout?payment_status=cancelled");

    const cartAfterFail = await prisma.cart.findUnique({
      where: { userId: user.id },
      include: { items: true },
    });
    expect(cartAfterFail?.items).toHaveLength(1);

    // 2. Forged reverse hash on success callback must be rejected
    const forgedSuccessForm = new URLSearchParams({
      key,
      txnid: checkoutData.txnid,
      amount: "2598.00",
      productinfo: checkoutData.params.productinfo,
      firstname: checkoutData.params.firstname,
      email: checkoutData.params.email,
      udf1: checkoutData.orderNumber,
      udf2: "UPI",
      status: "success",
      mihpayid: "403993715532100001",
      hash: "0".repeat(128),
    });

    const forgedRes = await payuSuccessPost(
      new Request("http://localhost:3000/api/payments/payu/success", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: forgedSuccessForm.toString(),
      })
    );
    expect(forgedRes.status).toBe(303);
    expect(forgedRes.headers.get("location")).toContain("/checkout?payment_status=failed");

    // 3. Valid reverse hash + mocked PayU verify_payment API fulfills order, deducts stock, clears cart
    const validReverseHash = computePayuResponseHash({
      salt,
      status: "success",
      key,
      txnid: checkoutData.txnid,
      amount: "2598.00",
      productinfo: checkoutData.params.productinfo,
      firstname: checkoutData.params.firstname,
      email: checkoutData.params.email,
      udf1: checkoutData.orderNumber,
      udf2: "UPI",
    });

    const fetchMock = vi.spyOn(global, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("test.payu.in/merchant/postservice")) {
        return new Response(
          JSON.stringify({
            status: 1,
            msg: "1 out of 1 Transactions Fetched Successfully",
            transaction_details: {
              [checkoutData.txnid]: {
                txnid: checkoutData.txnid,
                mihpayid: "403993715532100001",
                status: "success",
                amt: "2598.00",
                mode: "UPI",
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      throw new Error(`Unexpected external fetch: ${url}`);
    });

    const successForm = new URLSearchParams({
      key,
      txnid: checkoutData.txnid,
      amount: "2598.00",
      productinfo: checkoutData.params.productinfo,
      firstname: checkoutData.params.firstname,
      email: checkoutData.params.email,
      udf1: checkoutData.orderNumber,
      udf2: "UPI",
      status: "success",
      mode: "UPI",
      mihpayid: "403993715532100001",
      hash: validReverseHash,
    });

    const successRes = await payuSuccessPost(
      new Request("http://localhost:3000/api/payments/payu/success", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: successForm.toString(),
      })
    );
    expect(successRes.status).toBe(303);
    expect(successRes.headers.get("location")).toContain(
      `/order-confirmation/${checkoutData.orderNumber}?paid=1`
    );

    const paidOrder = await prisma.order.findUnique({
      where: { orderNumber: checkoutData.orderNumber },
      include: { payment: true },
    });
    expect(paidOrder?.status).toBe("PROCESSING");
    expect(paidOrder?.payment?.status).toBe("COMPLETED");
    expect(paidOrder?.payment?.paymentProvider).toBe("payu");
    expect(paidOrder?.payment?.transactionId).toBe("403993715532100001");

    const updatedVariant = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(updatedVariant?.stock).toBe(4);

    const cartAfterPay = await prisma.cart.findUnique({
      where: { userId: user.id },
      include: { items: true },
    });
    expect(cartAfterPay?.items).toHaveLength(0);

    // 4. Repeated PayU webhook calls are idempotent and do NOT double-deduct stock
    const webhookRes1 = await payuWebhookPost(
      new Request("http://localhost:3000/api/payments/payu/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: successForm.toString(),
      })
    );
    expect(webhookRes1.status).toBe(200);
    const whData1 = await webhookRes1.json();
    expect(whData1.received).toBe(true);
    expect(whData1.duplicate).toBe(true);

    const webhookRes2 = await payuWebhookPost(
      new Request("http://localhost:3000/api/payments/payu/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: successForm.toString(),
      })
    );
    expect(webhookRes2.status).toBe(200);
    const whData2 = await webhookRes2.json();
    expect(whData2.duplicate).toBe(true);

    const finalVariant = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(finalVariant?.stock).toBe(4);

    // 5. Dispute webhook holds active order and records chargeback idempotently
    const disputeRes = await payuWebhookPost(
      new Request("http://localhost:3000/api/payments/payu/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "payments",
          event: "dispute",
          cb_id: `CB-${Date.now()}`,
          txn_id: "403993715532100001",
          cb_status: "Bank Comm Sent",
          cb_amount: 2598,
          reason_code: "Dispute test",
        }),
      })
    );
    expect(disputeRes.status).toBe(200);
    const disputeData = await disputeRes.json();
    expect(disputeData.event).toBe("dispute");
    expect(disputeData.orderNumber).toBe(checkoutData.orderNumber);

    const disputedOrder = await prisma.order.findUnique({
      where: { orderNumber: checkoutData.orderNumber },
    });
    expect(disputedOrder?.status).toBe("ON_HOLD");

    // 6. Refund webhook marks payment REFUNDED & refundedAmount idempotently
    const refundPayload = {
      key,
      merchantTxnId: checkoutData.txnid,
      mihpayid: "403993715532100001",
      request_id: `REQ-${Date.now()}`,
      amt: "2598.00",
      status: "success",
      action: "refund",
      refund_mode: "Instant Credit through UPI",
    };
    const refundRes = await payuWebhookPost(
      new Request("http://localhost:3000/api/payments/payu/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(refundPayload),
      })
    );
    expect(refundRes.status).toBe(200);
    const refundData = await refundRes.json();
    expect(refundData.event).toBe("refund");
    expect(refundData.orderNumber).toBe(checkoutData.orderNumber);

    const refundedOrder = await prisma.order.findUnique({
      where: { orderNumber: checkoutData.orderNumber },
      include: { payment: true },
    });
    expect(refundedOrder?.refundedAmount).toBe(2598);
    expect(refundedOrder?.payment?.status).toBe("REFUNDED");

    fetchMock.mockRestore();
  });
});
