import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import prisma from "@/lib/db/prisma";
import { generateOrderNumber } from "@/lib/utils";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp, getClientSessionId, checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { siteConfig } from "@/config/site";
import { resolveLocationShippingQuote } from "@/lib/shipping/location-rates";
import { getCustomerAccessPolicy } from "@/lib/db/policy-service";
import { verifyAndPriceLineItem, type VerifiedLineItem } from "@/lib/db/pricing-server";
import { verifyGuestOtpCookie } from "@/lib/auth/guest-otp";
import { claimGuestOrdersForUser } from "@/lib/auth/claim-guest-orders";

export const dynamic = "force-dynamic";

const shippingAddressSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Valid email required").optional().or(z.literal("")),
  phone: z.string().trim().min(7, "Phone number is required").max(20),
  addressLine1: z.string().trim().min(3, "Address line 1 is required").max(200),
  addressLine2: z.string().trim().max(200).optional().nullable(),
  district: z.string().trim().max(100).optional().nullable(),
  city: z.string().trim().max(100).optional().default(""),
  state: z.string().trim().max(100).optional().default(""),
  postalCode: z.string().trim().max(20).optional().default(""),
  country: z.string().trim().max(80).optional().default("India"),
  shippingMethod: z.string().trim().max(30).optional(),
});

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const body = await req.json();
    const {
      items,
      shippingAddress,
      billingAddress,
      paymentMethod = "UPI",
      couponCode,
      notes,
    } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ message: "Cart is empty" }, { status: 400 });
    }

    const normalizedMethod = String(paymentMethod || "UPI").trim().toUpperCase();
    if (normalizedMethod === "COD" || !["UPI", "CARD", "NETBANKING"].includes(normalizedMethod)) {
      return NextResponse.json(
        {
          code: "COD_UNAVAILABLE",
          message:
            "Cash on Delivery is unavailable. Please complete payment online via UPI, Card, or Net Banking.",
        },
        { status: 400 }
      );
    }

    const addressParsed = shippingAddressSchema.safeParse(shippingAddress);
    if (!addressParsed.success) {
      return NextResponse.json(
        { message: addressParsed.error.issues[0]?.message || "Complete shipping address is required" },
        { status: 400 }
      );
    }
    const cleanAddress = addressParsed.data;

    // Check optional logged-in user session (verifies active DB User & Session) & live policy
    const activeUser = await getActiveSessionUser(req);
    const payload = activeUser
      ? { userId: activeUser.id, email: activeUser.email, role: activeUser.role }
      : null;
    const policy = await getCustomerAccessPolicy();
    const ip = getClientIp(req);
    const sessionId = getClientSessionId(req);
    const guestEmail = (cleanAddress.email || body.guestEmail || "").toLowerCase().trim();

    let loginMethod = "password";

    if (!payload) {
      if (policy.AUTH_POLICY === "strict" || !policy.GUEST_CHECKOUT) {
        return NextResponse.json(
          {
            code: "AUTH_REQUIRED",
            message: "Authentication is required to place an order.",
          },
          { status: 401 }
        );
      }

      if (!verifyGuestOtpCookie(req, shippingAddress.phone)) {
        return NextResponse.json(
          {
            code: "OTP_REQUIRED",
            message: "Please verify your mobile number with OTP before placing a guest order.",
          },
          { status: 401 }
        );
      }

      loginMethod = "guest_otp";

      // Rate-limit guest orders: Session, Email, and Network IP
      const sessionLimit = await checkEndpointRateLimit(`order:guest:session:${sessionId}`, 5, 15);
      if (!sessionLimit.allowed) {
        return NextResponse.json(
          {
            message: `Too many order creation attempts from this session. Please wait ${Math.ceil(
              sessionLimit.retryAfterSeconds / 60
            )} minute(s).`,
          },
          {
            status: 429,
            headers: { "Retry-After": String(sessionLimit.retryAfterSeconds) },
          }
        );
      }

      if (guestEmail) {
        const emailLimit = await checkEndpointRateLimit(`order:guest:email:${guestEmail}`, 5, 15);
        if (!emailLimit.allowed) {
          return NextResponse.json(
            {
              message: `Too many order creation attempts for this email. Please wait ${Math.ceil(
                emailLimit.retryAfterSeconds / 60
              )} minute(s).`,
            },
            {
              status: 429,
              headers: { "Retry-After": String(emailLimit.retryAfterSeconds) },
            }
          );
        }
      }

      const guestIpLimit = await checkEndpointRateLimit(`order:guest:ip:${ip}`, 60, 15);
      if (!guestIpLimit.allowed) {
        return NextResponse.json(
          {
            message: `Too many order creation requests from this network. Please wait ${Math.ceil(
              guestIpLimit.retryAfterSeconds / 60
            )} minute(s).`,
          },
          {
            status: 429,
            headers: { "Retry-After": String(guestIpLimit.retryAfterSeconds) },
          }
        );
      }
    } else {
      const dbUser = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: { lastLoginMethod: true, isActive: true },
      });
      if (!dbUser || !dbUser.isActive) {
        return NextResponse.json({ message: "Session is invalid or inactive." }, { status: 401 });
      }
      loginMethod = dbUser.lastLoginMethod || "password";
    }

    // Recompute ALL item prices strictly server-side from PostgreSQL + Custom Studio matrix
    const verifiedItems: VerifiedLineItem[] = [];
    let printPricingCache: any = undefined;

    for (const rawItem of items) {
      const check = await verifyAndPriceLineItem(rawItem, printPricingCache);
      printPricingCache = check.printPricing;
      if (check.error || !check.item) {
        return NextResponse.json(
          { message: check.error || "Invalid item in order." },
          { status: 400 }
        );
      }
      const requestedQty = Number(rawItem?.quantity ?? 1);
      if (Number.isFinite(requestedQty) && requestedQty > check.item.quantity) {
        return NextResponse.json(
          {
            message: `Insufficient stock for ${check.item.productName} (${check.item.size}): only ${check.item.quantity} remaining.`,
          },
          { status: 409 }
        );
      }
      verifiedItems.push(check.item);
    }

    const subtotal = verifiedItems.reduce((sum, item) => sum + item.total, 0);

    // Server-side coupon validation (percentage / fixed / free shipping / perCustomerLimit)
    let discount = 0;
    let couponFreeShipping = false;
    let validCoupon: any = null;
    if (couponCode) {
      const candidate = await prisma.coupon.findUnique({
        where: { code: String(couponCode).trim().toUpperCase() },
      });
      const notExpired = !candidate?.expiresAt || new Date() <= candidate.expiresAt;
      const underLimit =
        !candidate?.usageLimit || (candidate?.usageCount ?? 0) < candidate.usageLimit;
      const meetsMin = !candidate?.minOrderAmount || subtotal >= candidate.minOrderAmount;

      let underPerCustomerLimit = true;
      if (candidate?.perCustomerLimit && payload?.userId) {
        const userUsageCount = await prisma.couponUsage.count({
          where: { couponId: candidate.id, userId: payload.userId },
        });
        if (userUsageCount >= candidate.perCustomerLimit) {
          underPerCustomerLimit = false;
        }
      }

      if (candidate && candidate.isActive && notExpired && underLimit && meetsMin && underPerCustomerLimit) {
        validCoupon = candidate;
        if (validCoupon.discountType === "FREE_SHIPPING") {
          couponFreeShipping = true;
          discount = 0;
        } else if (validCoupon.discountType === "PERCENTAGE") {
          discount = Math.round((subtotal * validCoupon.discountValue) / 100);
          if (validCoupon.maxDiscountAmount) {
            discount = Math.min(discount, validCoupon.maxDiscountAmount);
          }
        } else {
          discount = validCoupon.discountValue;
        }
        discount = Math.min(discount, subtotal);
      }
    }

    const shippingQuote = await resolveLocationShippingQuote({
      state: cleanAddress.state,
      district: cleanAddress.district,
      city: cleanAddress.city,
      pincode: cleanAddress.postalCode,
      subtotal,
      shippingMethod: cleanAddress.shippingMethod === "express" ? "express" : "standard",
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
    const total = Math.max(0, subtotal - discount + shippingFee);

    const submittedTotal = body.clientTotal ?? body.expectedTotal ?? body.total;
    if (submittedTotal !== undefined && Math.round(Number(submittedTotal)) !== Math.round(total)) {
      return NextResponse.json(
        {
          code: "PRICE_MISMATCH",
          message: "Order total does not match server-calculated pricing. Please refresh your bag and try again.",
        },
        { status: 400 }
      );
    }

    const orderNumber = generateOrderNumber();
    const initialOrderStatus = "PENDING";
    const persistedShippingAddress = {
      ...cleanAddress,
      state: shippingQuote.resolved.state,
      district: shippingQuote.resolved.district,
      city: shippingQuote.resolved.city,
      postalCode: shippingQuote.resolved.pincode,
    };

    const order = await prisma.$transaction(async (tx) => {
      if (validCoupon && validCoupon.usageLimit) {
        const couponInc = await tx.coupon.updateMany({
          where: {
            id: validCoupon.id,
            usageCount: { lt: validCoupon.usageLimit },
          },
          data: { usageCount: { increment: 1 } },
        });
        if (couponInc.count === 0) {
          throw new Error("COUPON_LIMIT_EXCEEDED");
        }
      } else if (validCoupon) {
        await tx.coupon.update({
          where: { id: validCoupon.id },
          data: { usageCount: { increment: 1 } },
        });
      }

      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          userId: payload?.userId || null,
          guestEmail: cleanAddress.email || payload?.email || "customer@district19.in",
          guestName: cleanAddress.fullName,
          guestPhone: cleanAddress.phone,
          loginMethod,
          status: initialOrderStatus,
          subtotal,
          discount,
          shippingFee,
          tax: 0,
          total,
          couponCode: validCoupon?.code || null,
          shippingAddress: JSON.stringify(persistedShippingAddress),
          billingAddress: billingAddress
            ? JSON.stringify(billingAddress)
            : JSON.stringify(persistedShippingAddress),
          shippingState: shippingQuote.resolved.state,
          shippingDistrict: shippingQuote.resolved.district,
          shippingCity: shippingQuote.resolved.city,
          shippingPincode: shippingQuote.resolved.pincode,
          shippingRuleSource: shippingQuote.ruleSource,
          shippingBaseCharge: shippingQuote.baseShippingCharge,
          shippingFreeMinOrder: shippingQuote.freeShippingMinOrder,
          notes: notes || null,
          carrier: "Bluedart Express",
          estimatedDelivery: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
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
              customPlacements: i.customPlacements,
              customNotes: i.customNotes,
              placementBreakdownJson: i.placementBreakdownJson,
              priceSnapshotJson: i.priceSnapshotJson,
            })),
          },
          payment: {
            create: {
              paymentProvider: "cashfree",
              transactionId: null,
              status: "PENDING",
              amount: total,
              currency: "INR",
              paymentMethod: normalizedMethod,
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
              status: initialOrderStatus,
              note: "Order created; awaiting online payment confirmation.",
              actor: payload?.email || cleanAddress.email || "guest",
              actorType: "CUSTOMER",
            },
          },
        },
        include: {
          items: true,
          payment: true,
          shipment: true,
        },
      });

      for (const it of verifiedItems) {
        if (it.variantId) {
          const variant = await tx.productVariant.findUnique({
            where: { id: it.variantId },
            select: { stock: true, sku: true },
          });
          const dec = await tx.productVariant.updateMany({
            where: { id: it.variantId, stock: { gte: it.quantity } },
            data: { stock: { decrement: it.quantity } },
          });
          if (dec.count === 0) {
            throw new Error(`OUT_OF_STOCK:${it.productName} (${it.size})`);
          }
          const prevStock = variant?.stock ?? it.quantity;
          await tx.stockMovement.create({
            data: {
              referenceId: newOrder.id,
              itemType: "READY_PRODUCT",
              itemId: it.variantId,
              itemName: `${it.productName} (${it.size})`,
              type: "ORDER_DEDUCTION",
              quantity: -it.quantity,
              previousStock: prevStock,
              newStock: prevStock - it.quantity,
              reason: `Order #${orderNumber}`,
              userId: payload?.userId || null,
            },
          });
        } else if (it.garmentSlug && it.gsm) {
          const blank = await tx.blankStock.findFirst({
            where: {
              garmentSlug: it.garmentSlug,
              size: it.size,
              gsm: it.gsm,
              colorName: { equals: it.color, mode: "insensitive" },
            },
          });
          if (blank) {
            const decBlank = await tx.blankStock.updateMany({
              where: { id: blank.id, available: { gte: it.quantity } },
              data: {
                onHand: { decrement: it.quantity },
                available: { decrement: it.quantity },
              },
            });
            if (decBlank.count > 0) {
              await tx.stockMovement.create({
                data: {
                  referenceId: newOrder.id,
                  itemType: "BLANK",
                  itemId: blank.id,
                  itemName: `${blank.garmentName} · ${blank.colorName} · ${blank.size} (${blank.gsm} GSM)`,
                  type: "ORDER_DEDUCTION",
                  quantity: -it.quantity,
                  previousStock: blank.available,
                  newStock: blank.available - it.quantity,
                  reason: `Custom Order #${orderNumber}`,
                  userId: payload?.userId || null,
                },
              });
            }
          }
        }
      }

      if (validCoupon) {
        await tx.couponUsage.create({
          data: {
            couponId: validCoupon.id,
            orderId: newOrder.id,
            userId: payload?.userId || null,
          },
        });
      }

      if (payload?.userId) {
        const userCart = await tx.cart.findUnique({
          where: { userId: payload.userId },
          select: { id: true },
        });
        if (userCart) {
          await tx.cartItem.deleteMany({ where: { cartId: userCart.id } });
        }
      }

      return newOrder;
    }, { maxWait: 10000, timeout: 15000 });

    await createAuditLog({
      actorId: payload?.userId || undefined,
      actorEmail: payload?.email || undefined,
      actorRole: payload?.role || "GUEST",
      action: "CREATE",
      entity: "Order",
      entityId: order.id,
      ipAddress: ip,
      userAgent: req.headers.get("user-agent") || undefined,
      afterState: {
        orderNumber: order.orderNumber,
        subtotal: order.subtotal,
        total: order.total,
        itemCount: verifiedItems.length,
        paymentMethod: order.payment?.paymentMethod || normalizedMethod,
        isGuest: !payload,
        loginMethod,
      },
    });

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      order,
    });
  } catch (error: any) {
    if (error?.message?.startsWith("OUT_OF_STOCK:")) {
      return NextResponse.json(
        { message: `Insufficient stock for ${error.message.replace("OUT_OF_STOCK:", "")}` },
        { status: 409 }
      );
    }
    if (error?.message === "COUPON_LIMIT_EXCEEDED") {
      return NextResponse.json(
        { message: "This coupon just reached its maximum redemption limit." },
        { status: 409 }
      );
    }
    console.error("Order creation failed:", error);
    return NextResponse.json(
      { message: error.message || "Failed to process order" },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  try {
    const activeUser = await getActiveSessionUser(req);
    if (!activeUser) {
      return NextResponse.json({ orders: [] }, { status: 200 });
    }

    await claimGuestOrdersForUser(activeUser.id, activeUser.email, activeUser.phone);

    const orders = await prisma.order.findMany({
      where: {
        OR: [{ userId: activeUser.id }, { guestEmail: activeUser.email }],
      },
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        payment: true,
        shipment: true,
      },
    });

    return NextResponse.json({ orders });
  } catch (error) {
    console.error("Error fetching user orders:", error);
    return NextResponse.json({ message: "Failed to fetch orders" }, { status: 500 });
  }
}
