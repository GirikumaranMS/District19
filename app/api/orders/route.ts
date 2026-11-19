import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth/jwt";
import prisma from "@/lib/db/prisma";
import { generateOrderNumber } from "@/lib/utils";
import { getOrderConfirmationEmailHtml } from "@/lib/email/templates";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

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

    if (!items || items.length === 0) {
      return NextResponse.json({ message: "Cart is empty" }, { status: 400 });
    }

    if (!shippingAddress || !shippingAddress.fullName || !shippingAddress.addressLine1 || !shippingAddress.phone) {
      return NextResponse.json({ message: "Complete shipping address is required" }, { status: 400 });
    }

    // Check optional logged-in user session
    const cookieStore = cookies();
    const token = cookieStore.get("d19_token")?.value;
    const payload = token ? verifyToken(token) : null;

    // Calculate subtotal
    const subtotal = items.reduce(
      (sum: number, item: any) => sum + (item.price || 0) * (item.quantity || 1),
      0
    );

    // Validate coupon if provided
    let discount = 0;
    let validCoupon: any = null;
    if (couponCode) {
      validCoupon = await prisma.coupon.findUnique({
        where: { code: couponCode.trim().toUpperCase() },
      });
      if (validCoupon && validCoupon.isActive) {
        if (validCoupon.discountType === "PERCENTAGE") {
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

    const freeShippingThreshold = 999;
    const shippingFee = subtotal >= freeShippingThreshold ? 0 : 99;
    const total = Math.max(0, subtotal - discount + shippingFee);

    const orderNumber = generateOrderNumber();

    // Create Order in transaction
    const order = await prisma.$transaction(async (tx) => {
      // 1. Create Order
      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          userId: payload?.userId || null,
          guestEmail: shippingAddress.email || payload?.email || "customer@district19.in",
          guestName: shippingAddress.fullName,
          guestPhone: shippingAddress.phone,
          status: "PROCESSING",
          subtotal,
          discount,
          shippingFee,
          tax: 0,
          total,
          couponCode: validCoupon?.code || null,
          shippingAddress: JSON.stringify(shippingAddress),
          billingAddress: billingAddress ? JSON.stringify(billingAddress) : JSON.stringify(shippingAddress),
          notes: notes || null,
          carrier: "Bluedart Express",
          estimatedDelivery: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
          items: {
            create: items.map((i: any) => ({
              productId: i.productId,
              variantId: i.variantId || null,
              productName: i.name,
              color: i.color || "Black",
              size: i.size || "M",
              sku: i.sku || `D19-ITEM-${i.size}`,
              price: i.price,
              quantity: i.quantity,
              total: i.price * i.quantity,
              imageUrl: i.imageUrl || null,
            })),
          },
          payment: {
            create: {
              paymentProvider: paymentMethod === "COD" ? "cod" : "mock",
              transactionId: `TXN_${orderNumber}_${Date.now()}`,
              status: paymentMethod === "COD" ? "PENDING" : "COMPLETED",
              amount: total,
              currency: "INR",
              paymentMethod: paymentMethod,
            },
          },
          shipment: {
            create: {
              trackingCode: `BD${Math.floor(100000000 + Math.random() * 900000000)}IN`,
              carrier: "Bluedart Express",
              status: "LABEL_CREATED",
            },
          },
        },
        include: {
          items: true,
          payment: true,
          shipment: true,
        },
      });

      // 2. Decrement inventory for each variant
      for (const it of items) {
        if (it.variantId) {
          await tx.productVariant.updateMany({
            where: { id: it.variantId, stock: { gte: it.quantity } },
            data: { stock: { decrement: it.quantity } },
          });
        }
      }

      // 3. Update coupon usage
      if (validCoupon) {
        await tx.coupon.update({
          where: { id: validCoupon.id },
          data: { usageCount: { increment: 1 } },
        });

        await tx.couponUsage.create({
          data: {
            couponId: validCoupon.id,
            orderId: newOrder.id,
            userId: payload?.userId || null,
          },
        });
      }

      return newOrder;
    });

    console.log(`Order created successfully: ${order.orderNumber} for total ₹${order.total}`);

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      order,
    });
  } catch (error: any) {
    console.error("Order creation failed:", error);
    return NextResponse.json(
      { message: error.message || "Failed to process order" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get("d19_token")?.value;
    const payload = token ? verifyToken(token) : null;

    if (!payload) {
      return NextResponse.json({ orders: [] }, { status: 200 });
    }

    const orders = await prisma.order.findMany({
      where: {
        OR: [
          { userId: payload.userId },
          { guestEmail: payload.email },
        ],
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
