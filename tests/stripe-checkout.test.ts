import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import bcrypt from "bcryptjs";
import Stripe from "stripe";
import prisma from "@/lib/db/prisma";
import { getStripeClient } from "@/lib/stripe/client";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { POST as checkoutPost } from "@/app/api/checkout/route";
import { POST as stripeWebhookPost } from "@/app/api/webhooks/stripe/route";

describe("Phase 4: Stripe Checkout Sessions & Webhook Fulfillment", () => {
  const testEmail = `stripe-cust-${Date.now()}@district19.in`;
  let user: any;
  let product: any;
  let variant: any;
  let cookieHeader = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash("StripePass#2026!", 10);
    user = await prisma.user.create({
      data: {
        name: "Stripe Buyer",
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
        name: "Stripe Verified Boxy Tee",
        slug: `stripe-boxy-tee-${Date.now()}`,
        sku: `SBT-${Date.now()}`,
        description: "Test tee for Stripe Checkout",
        price: 1299,
        isPublished: true,
        variants: {
          create: {
            sku: `SBT-BLK-L-${Date.now()}`,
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

  it("rejects tampered client totals (400 PRICE_MISMATCH) before creating Stripe Checkout Session", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock_key_for_unit_checks");

    const req = new Request("http://localhost:3000/api/checkout", {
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
        clientTotal: 100, // tampered! real total is 2 * 1299 = 2598
        shippingAddress: {
          fullName: "Stripe Buyer",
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
    });

    const res = await checkoutPost(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.code).toBe("PRICE_MISMATCH");
    vi.unstubAllEnvs();
  }, 25000);

  it("creates Stripe Checkout Session, verifies webhook signature, decrements stock, clears cart & deduplicates repeats", async () => {
    const whSecret = "whsec_test_stripe_secret_123";
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock_key_for_unit_checks");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", whSecret);

    const stripeClient = getStripeClient();
    const createSpy = vi
      .spyOn(stripeClient.checkout.sessions, "create" as never)
      .mockResolvedValue({
        id: "cs_test_12345",
        url: "https://checkout.stripe.com/c/pay/cs_test_12345",
      } as never);

    const req = new Request("http://localhost:3000/api/checkout", {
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
        clientTotal: 2598,
        shippingAddress: {
          fullName: "Stripe Buyer",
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
    });

    const checkoutRes = await checkoutPost(req);
    expect(checkoutRes.status).toBe(200);
    const checkoutData = await checkoutRes.json();
    expect(checkoutData.url).toBe("https://checkout.stripe.com/c/pay/cs_test_12345");
    expect(createSpy).toHaveBeenCalledTimes(1);

    const orderNumber: string = checkoutData.orderNumber;
    const createdOrder = await prisma.order.findUnique({ where: { orderNumber } });
    expect(createdOrder?.status).toBe("PENDING");

    // 1. Invalid signature rejected
    const badHookRes = await stripeWebhookPost(
      new Request("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "t=123,v1=forged" },
        body: "{}",
      })
    );
    expect(badHookRes.status).toBe(400);

    // 2. Valid Stripe webhook checkout.session.completed
    const payload = JSON.stringify({
      id: `evt_stripe_${Date.now()}`,
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_12345",
          currency: "inr",
          amount_total: 259800,
          payment_intent: `pi_test_${Date.now()}`,
          metadata: {
            orderId: createdOrder!.id,
            orderNumber,
            userId: user.id,
          },
        },
      },
    });

    const sig = Stripe.webhooks.generateTestHeaderString({
      payload,
      secret: whSecret,
    });

    const goodHook = await stripeWebhookPost(
      new Request("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": sig },
        body: payload,
      })
    );
    expect(goodHook.status).toBe(200);

    // Stock decremented from 6 -> 4, Order PROCESSING, Payment COMPLETED, Cart cleared
    const updatedVariant = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(updatedVariant?.stock).toBe(4);

    const finalizedOrder = await prisma.order.findUnique({
      where: { id: createdOrder!.id },
      include: { payment: true },
    });
    expect(finalizedOrder?.status).toBe("PROCESSING");
    expect(finalizedOrder?.payment?.status).toBe("COMPLETED");

    const remainingCartItems = await prisma.cartItem.count({
      where: { cart: { userId: user.id } },
    });
    expect(remainingCartItems).toBe(0);

    // 3. Duplicate webhook skipped idempotently (stock remains 4)
    const dupHook = await stripeWebhookPost(
      new Request("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": sig },
        body: payload,
      })
    );
    expect(dupHook.status).toBe(200);
    const dupData = await dupHook.json();
    expect(dupData.duplicate).toBe(true);

    const stockAfterDup = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(stockAfterDup?.stock).toBe(4);

    vi.unstubAllEnvs();
  }, 25000);
});
