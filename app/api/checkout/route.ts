import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { siteConfig } from "@/config/site";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { validateCsrf } from "@/lib/security/csrf";
import { getCustomerAccessPolicy } from "@/lib/db/policy-service";
import { verifyGuestOtpCookie } from "@/lib/auth/guest-otp";
import { verifyAndPriceLineItem, type VerifiedLineItem } from "@/lib/db/pricing-server";
import { generateOrderNumber } from "@/lib/utils";
import { getStripeClient, isStripeConfigured, toStripePaise } from "@/lib/stripe/client";

export const dynamic = "force-dynamic";

const checkoutSchema = z.object({
  items: z.array(z.any()).min(1, "Cart cannot be empty").max(40),
  couponCode: z.string().trim().max(40).optional().nullable(),
  clientTotal: z.number().nonnegative().optional(),
  notes: z.string().trim().max(500).optional().nullable(),
  shippingAddress: z.object({
    fullName: z.string().trim().min(2, "Full name is required").max(120),
    email: z.string().trim().email("Valid email required"),
    phone: z.string().trim().min(7, "Phone number is required").max(20),
    addressLine1: z.string().trim().min(3, "Address line 1 is required").max(200),
    addressLine2: z.string().trim().max(200).optional().nullable(),
    city: z.string().trim().min(2, "City is required").max(100),
    state: z.string().trim().min(2, "State is required").max(100),
    postalCode: z.string().trim().min(4, "Postal code is required").max(20),
    country: z.string().trim().min(2).max(80).default("India"),
    shippingMethod: z.enum(["standard", "express"]).default("standard"),
  }),
});

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    if (!isStripeConfigured()) {
      return NextResponse.json(
        { message: "Stripe is not configured on this server. Set STRIPE_SECRET_KEY in .env." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid checkout payload." },
        { status: 400 }
      );
    }

    const { items, couponCode, clientTotal, notes, shippingAddress } = parsed.data;

    // Resolve signed-in user (Supabase Auth or session cookie)
    const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
    const legacyUser = supabaseUser ? null : await getActiveSessionUser(req);
    const authUser = supabaseUser ?? legacyUser;
    const policy = await getCustomerAccessPolicy();

    if (!authUser) {
      if (!policy.GUEST_CHECKOUT) {
        return NextResponse.json(
          { message: "Authentication required for checkout." },
          { status: 401 }
        );
      }
      const otpVerified = verifyGuestOtpCookie(req, shippingAddress.phone);
      if (!otpVerified) {
        return NextResponse.json(
          { message: "Verify your phone number via OTP to complete guest checkout." },
          { status: 401 }
        );
      }
    }

    // Re-price EVERY line item from PostgreSQL & verify available stock
    const verifiedItems: VerifiedLineItem[] = [];
    let printPricingCache: any = undefined;
    for (const raw of items) {
      const check = await verifyAndPriceLineItem(raw, printPricingCache);
      printPricingCache = check.printPricing;
      if (check.error || !check.item) {
        return NextResponse.json(
          { message: check.error || "One or more items are unavailable or out of stock." },
          { status: 409 }
        );
      }
      verifiedItems.push(check.item);
    }

    const subtotal = verifiedItems.reduce((sum, i) => sum + i.total, 0);

    // Server-side coupon validation against PostgreSQL
    let discount = 0;
    let couponFreeShipping = false;
    let appliedCouponCode: string | null = null;

    if (couponCode && couponCode.trim().length > 0) {
      const candidate = await prisma.coupon.findUnique({
        where: { code: couponCode.trim().toUpperCase() },
      });
      const now = new Date();
      const notExpired = !candidate?.expiresAt || candidate.expiresAt >= now;
      const underLimit = !candidate?.usageLimit || candidate.usageCount < candidate.usageLimit;
      const meetsMin = !candidate?.minOrderAmount || subtotal >= candidate.minOrderAmount;

      let underUserLimit = true;
      if (candidate?.perCustomerLimit && authUser) {
        const used = await prisma.couponUsage.count({
          where: { couponId: candidate.id, userId: authUser.id },
        });
        if (used >= candidate.perCustomerLimit) underUserLimit = false;
      }

      if (candidate && candidate.isActive && notExpired && underLimit && meetsMin && underUserLimit) {
        appliedCouponCode = candidate.code;
        if (candidate.discountType === "FREE_SHIPPING") {
          couponFreeShipping = true;
        } else if (candidate.discountType === "PERCENTAGE") {
          discount = Math.round((subtotal * candidate.discountValue) / 100);
          if (candidate.maxDiscountAmount) {
            discount = Math.min(discount, candidate.maxDiscountAmount);
          }
        } else {
          discount = candidate.discountValue;
        }
        discount = Math.min(discount, subtotal);
      }
    }

    const freeThreshold = policy.FREE_SHIPPING_THRESHOLD ?? siteConfig.shipping.freeShippingThreshold;
    const flatFee = siteConfig.shipping.flatShippingFee || 200;
    const expressAddOn = shippingAddress.shippingMethod === "express" ? 149 : 0;
    const shippingFee =
      (couponFreeShipping || subtotal >= freeThreshold) && expressAddOn === 0
        ? 0
        : expressAddOn || flatFee;

    const total = Math.max(0, Math.round(subtotal - discount + shippingFee));

    if (clientTotal !== undefined && Math.abs(Math.round(clientTotal) - total) > 1) {
      return NextResponse.json(
        {
          code: "PRICE_MISMATCH",
          message: "Order total does not match server pricing. Refresh your cart and try again.",
        },
        { status: 400 }
      );
    }

    // Create PENDING Order & Payment record in PostgreSQL (stock decrements in webhook on paid)
    const orderNumber = generateOrderNumber();
    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: authUser?.id || null,
        guestEmail: shippingAddress.email,
        guestName: shippingAddress.fullName,
        guestPhone: shippingAddress.phone,
        loginMethod: authUser ? (authUser.lastLoginMethod || "supabase") : "guest_otp",
        status: "PENDING",
        subtotal,
        discount,
        shippingFee,
        tax: 0,
        total,
        couponCode: appliedCouponCode,
        shippingAddress: JSON.stringify(shippingAddress),
        billingAddress: JSON.stringify(shippingAddress),
        notes: notes || null,
        carrier: "Bluedart Express",
        estimatedDelivery: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        items: {
          create: verifiedItems.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            productName: i.productName,
            garmentSlug: i.garmentSlug,
            color: i.color,
            size: i.size,
            sku: i.sku,
            price: i.price,
            quantity: i.quantity,
            total: i.total,
            imageUrl: i.imageUrl,
            ...(i.gsm !== null ? { gsm: i.gsm } : {}),
            weightLabel: i.weightLabel,
            weightDelta: i.weightDelta,
            customArtworkUrl: i.customArtworkUrl,
            customArtworkKey: i.customArtworkUrl?.replace(/^https?:\/\/[^/]+\//, "") || null,
            customPlacements: i.customPlacements,
            customNotes: i.customNotes,
            placementBreakdownJson: i.placementBreakdownJson,
            priceSnapshotJson: i.priceSnapshotJson,
          })),
        },
        payment: {
          create: {
            paymentProvider: "stripe",
            status: "PENDING",
            amount: total,
            currency: "INR",
            paymentMethod: "CARD",
          },
        },
        shipment: {
          create: {
            carrier: "Bluedart Express",
            status: "LABEL_CREATED",
          },
        },
        events: {
          create: {
            status: "PENDING",
            note: "Stripe Checkout session initialized; awaiting payment completion.",
            actor: shippingAddress.email,
            actorType: "CUSTOMER",
          },
        },
      },
    });

    const stripe = getStripeClient();
    const origin =
      req.headers.get("origin")?.replace(/\/+$/, "") ||
      (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");

    // Build Stripe line items in exact INR paise
    const stripeLineItems = verifiedItems.map((item) => ({
      price_data: {
        currency: "inr",
        product_data: {
          name: `${item.productName} (${item.color} · ${item.size})`,
          ...(item.imageUrl?.startsWith("https://") ? { images: [item.imageUrl] } : {}),
        },
        unit_amount: toStripePaise(item.price),
      },
      quantity: item.quantity,
    }));

    if (shippingFee > 0) {
      stripeLineItems.push({
        price_data: {
          currency: "inr",
          product_data: {
            name:
              shippingAddress.shippingMethod === "express"
                ? "Express Courier Shipping"
                : "Standard Shipping",
          },
          unit_amount: toStripePaise(shippingFee),
        },
        quantity: 1,
      });
    }

    let stripeDiscounts: Array<{ coupon: string }> | undefined;
    if (discount > 0) {
      const adhocCoupon = await stripe.coupons.create({
        amount_off: toStripePaise(discount),
        currency: "inr",
        duration: "once",
        name: appliedCouponCode || "DISCOUNT",
      });
      stripeDiscounts = [{ coupon: adhocCoupon.id }];
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: shippingAddress.email,
      line_items: stripeLineItems,
      ...(stripeDiscounts ? { discounts: stripeDiscounts } : {}),
      metadata: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId: authUser?.id || "",
        couponCode: appliedCouponCode || "",
      },
      success_url: `${origin}/order-confirmation/${order.orderNumber}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout?cancelled=1`,
    });

    await prisma.payment.update({
      where: { orderId: order.id },
      data: {
        stripeSessionId: session.id,
        transactionId: session.id,
      },
    });

    return NextResponse.json({
      success: true,
      url: session.url,
      sessionId: session.id,
      orderNumber: order.orderNumber,
    });
  } catch (err) {
    console.error("Stripe checkout session error:", err);
    return NextResponse.json(
      { message: "Could not initialize Stripe checkout session." },
      { status: 500 }
    );
  }
}
