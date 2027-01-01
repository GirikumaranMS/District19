import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { siteConfig } from "@/config/site";
import { resolveLocationShippingQuote } from "@/lib/shipping/location-rates";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { validateCsrf } from "@/lib/security/csrf";
import { getCustomerAccessPolicy } from "@/lib/db/policy-service";
import { verifyGuestOtpCookie } from "@/lib/auth/guest-otp";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { verifyAndPriceLineItem, type VerifiedLineItem } from "@/lib/db/pricing-server";
import { generateOrderNumber } from "@/lib/utils";
import {
  createCashfreeOrder,
  getCashfreeConfig,
  getRequestOrigin,
  isCashfreeConfigured,
} from "@/lib/cashfree/client";

export const dynamic = "force-dynamic";

const checkoutSchema = z.object({
  items: z.array(z.any()).min(1, "Cart cannot be empty").max(40),
  couponCode: z.string().trim().max(40).optional().nullable(),
  clientTotal: z.number().nonnegative().optional(),
  marketingOptIn: z.boolean().optional(),
  notes: z.string().trim().max(500).optional().nullable(),
  paymentMethod: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(
      (v): v is "UPI" | "CARD" | "NETBANKING" =>
        v === "UPI" || v === "CARD" || v === "NETBANKING",
      {
        message:
          "Please select a valid online payment method (UPI, Credit/Debit Card, or Net Banking). Cash on Delivery is not available.",
      }
    )
    .default("UPI"),
  shippingAddress: z.object({
    fullName: z.string().trim().min(2, "Full name is required").max(120),
    email: z.string().trim().email("Valid email required"),
    phone: z.string().trim().min(7, "Phone number is required").max(20),
    addressLine1: z.string().trim().min(3, "Address line 1 is required").max(200),
    addressLine2: z.string().trim().max(200).optional().nullable(),
    area: z.string().trim().max(150).optional().nullable(),
    district: z.string().trim().max(100).optional().nullable(),
    city: z.string().trim().min(2, "City is required").max(100),
    state: z.string().trim().min(2, "State is required").max(100),
    postalCode: z.string().trim().min(4, "Postal code is required").max(20),
    instagramUsername: z.string().trim().max(80).optional().nullable(),
    country: z.string().trim().min(2).max(80).default("India"),
    shippingMethod: z.enum(["standard", "express"]).default("standard"),
  }),
});

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    if (!isCashfreeConfigured()) {
      console.error(
        "[Checkout] Cashfree credentials missing: set CASHFREE_CLIENT_ID and CASHFREE_CLIENT_SECRET in server environment."
      );
      return NextResponse.json(
        {
          code: "PAYMENT_GATEWAY_UNAVAILABLE",
          message:
            "Online payments are temporarily unavailable. Please try again in a few moments.",
        },
        { status: 503 }
      );
    }

    const cfConfig = getCashfreeConfig()!;
    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid checkout payload." },
        { status: 400 }
      );
    }

    const { items, couponCode, clientTotal, marketingOptIn, notes, paymentMethod, shippingAddress } = parsed.data;

    const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
    const legacyUser = supabaseUser ? null : await getActiveSessionUser(req);
    const authUser = supabaseUser ?? legacyUser;
    const policy = await getCustomerAccessPolicy();
    const ip = getClientIp(req);

    const rateKey = authUser
      ? `checkout:user:${authUser.id}`
      : `checkout:ip:${ip}`;
    const rate = await checkEndpointRateLimit(rateKey, 15, 15);
    if (!rate.allowed) {
      return NextResponse.json(
        { message: "Too many checkout attempts. Please wait a few minutes and try again." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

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

    const shippingQuote = await resolveLocationShippingQuote({
      state: shippingAddress.state,
      district: shippingAddress.district,
      city: shippingAddress.city,
      pincode: shippingAddress.postalCode,
      subtotal,
      shippingMethod: shippingAddress.shippingMethod,
      couponFreeShipping,
    });

    if (!shippingQuote.ok || !shippingQuote.serviceable) {
      return NextResponse.json(
        {
          code: shippingQuote.code || "LOCATION_UNSERVICEABLE",
          message:
            shippingQuote.message ||
            "Delivery is unavailable for the selected PIN code / location.",
        },
        { status: shippingQuote.code === "LOCATION_UNSERVICEABLE" ? 422 : 400 }
      );
    }

    const shippingFee = shippingQuote.shippingFee;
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

    if (total <= 0) {
      return NextResponse.json(
        { message: "Order total must be greater than ₹0 for online payment." },
        { status: 400 }
      );
    }

    const orderNumber = generateOrderNumber();
    const persistedShippingAddress = {
      ...shippingAddress,
      state: shippingQuote.resolved.state,
      district: shippingQuote.resolved.district,
      city: shippingQuote.resolved.city,
      postalCode: shippingQuote.resolved.pincode,
    };

    if (authUser?.id && typeof marketingOptIn === "boolean") {
      await prisma.user
        .update({
          where: { id: authUser.id },
          data: { marketingOptIn },
        })
        .catch(() => {});
    }

    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: authUser?.id || null,
        guestEmail: shippingAddress.email,
        guestName: shippingAddress.fullName,
        guestPhone: shippingAddress.phone,
        loginMethod: authUser ? authUser.lastLoginMethod || "supabase" : "guest_otp",
        status: "PENDING",
        subtotal,
        discount,
        shippingFee,
        tax: 0,
        total,
        couponCode: appliedCouponCode,
        shippingAddress: JSON.stringify(persistedShippingAddress),
        billingAddress: JSON.stringify(persistedShippingAddress),
        shippingState: shippingQuote.resolved.state,
        shippingDistrict: shippingQuote.resolved.district,
        shippingCity: shippingQuote.resolved.city,
        shippingPincode: shippingQuote.resolved.pincode,
        shippingRuleSource: shippingQuote.ruleSource,
        shippingBaseCharge: shippingQuote.baseShippingCharge,
        shippingFreeMinOrder: shippingQuote.freeShippingMinOrder,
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
            paymentProvider: "cashfree",
            transactionId: orderNumber,
            status: "PENDING",
            amount: total,
            currency: "INR",
            paymentMethod,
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
            note: `Cashfree Checkout (${paymentMethod}) initialized; awaiting payment.`,
            actor: shippingAddress.email,
            actorType: "CUSTOMER",
          },
        },
      },
    });

    const origin = getRequestOrigin(req);
    const returnUrl = `${origin}/payment-status?order_id={order_id}`;
    const notifyUrl = `${origin}/api/cashfree-webhook`;

    let cfOrder;
    try {
      cfOrder = await createCashfreeOrder({
        orderId: order.orderNumber,
        orderAmountInr: total,
        customerId: authUser?.id || `guest_${shippingAddress.phone}`,
        customerName: shippingAddress.fullName,
        customerEmail: shippingAddress.email,
        customerPhone: shippingAddress.phone,
        returnUrl,
        notifyUrl,
        orderNote: `District19 Order #${order.orderNumber}`,
      });
    } catch (cfErr) {
      console.error("[Checkout] Failed creating Cashfree order:", cfErr);
      await prisma.order.delete({ where: { id: order.id } }).catch(() => {});
      return NextResponse.json(
        { message: "Unable to connect to the payment gateway right now. Please try again." },
        { status: 502 }
      );
    }

    await prisma.payment.update({
      where: { orderId: order.id },
      data: {
        transactionId: String(cfOrder.cf_order_id || order.orderNumber),
        rawResponse: JSON.stringify({
          orderId: cfOrder.order_id,
          cfOrderId: cfOrder.cf_order_id,
          paymentSessionId: cfOrder.payment_session_id,
          env: cfConfig.env,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      provider: "cashfree",
      mode: cfConfig.env,
      paymentSessionId: cfOrder.payment_session_id,
      orderId: cfOrder.order_id,
      cfOrderId: String(cfOrder.cf_order_id || ""),
      orderNumber: order.orderNumber,
      amount: total,
      currency: "INR",
    });
  } catch (err) {
    console.error("[Checkout] Unexpected Cashfree checkout error:", err);
    return NextResponse.json(
      { message: "We couldn't start your payment right now. Your bag is saved — please try again." },
      { status: 500 }
    );
  }
}
