import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getCrmSegmentRules, resolveCustomerSegment } from "@/lib/crm/segments";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

const updateCustomerSchema = z.object({
  marketingOptIn: z.boolean().optional(),
  manualSegment: z.enum(["NEW", "REPEAT", "VIP", "INACTIVE"]).nullable().optional(),
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
});

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const rules = await getCrmSegmentRules();

    if (id.startsWith("guest-")) {
      const key = decodeURIComponent(id.slice("guest-".length));
      const orders = await prisma.order.findMany({
        where: {
          userId: null,
          OR: [{ guestEmail: key }, { guestPhone: key }],
        },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      });
      if (orders.length === 0) {
        return NextResponse.json({ message: "Customer not found" }, { status: 404 });
      }
      const first = orders[0];
      const validOrders = orders.filter((o) => o.status !== "CANCELLED");
      const totalSpent = validOrders.reduce((s, o) => s + (o.total || 0), 0);
      const lastOrderDate = validOrders[0]?.createdAt || null;
      const segment = resolveCustomerSegment(
        {
          orderCount: validOrders.length,
          totalSpent,
          lastOrderAt: lastOrderDate,
          createdAt: orders[orders.length - 1].createdAt,
        },
        rules
      );

      const followUps = await prisma.customerFollowUp.findMany({
        where: {
          OR: [
            ...(first.guestEmail ? [{ customerEmail: first.guestEmail }] : []),
            ...(first.guestPhone ? [{ customerPhone: first.guestPhone }] : []),
          ],
        },
        orderBy: { dueDate: "asc" },
      });

      const communications = await prisma.crmCommunicationLog.findMany({
        where: {
          OR: [
            ...(first.guestEmail ? [{ recipient: first.guestEmail }] : []),
            ...(first.guestPhone ? [{ recipient: first.guestPhone }] : []),
          ],
        },
        orderBy: { createdAt: "desc" },
      });

      const timeline = [
        ...orders.map((o) => ({
          id: `order-${o.id}`,
          type: "ORDER",
          title: `Order #${o.orderNumber} (${o.status})`,
          detail: `₹${o.total} · ${o.items.length} item${o.items.length === 1 ? "" : "s"}`,
          timestamp: o.createdAt,
        })),
        ...communications.map((c) => ({
          id: `comm-${c.id}`,
          type: c.channel,
          title: `${c.channel} sent by ${c.sentBy}`,
          detail: c.couponCode ? `Coupon ${c.couponCode}: ${c.messagePreview}` : c.messagePreview,
          timestamp: c.createdAt,
        })),
        ...followUps.map((f) => ({
          id: `followup-${f.id}`,
          type: "FOLLOW_UP",
          title: `Follow-up (${f.status}): ${f.title}`,
          detail: `Assignee: ${f.assigneeName}`,
          timestamp: f.createdAt,
        })),
      ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      return NextResponse.json(
        {
          customer: {
            id,
            customerType: "GUEST",
            name: first.guestName || "Guest Customer",
            email: first.guestEmail || "N/A",
            phone: first.guestPhone || "N/A",
            city: first.shippingCity,
            state: first.shippingState,
            marketingOptIn: false,
            manualSegment: null,
            segment,
            orderCount: validOrders.length,
            totalSpent,
            lastOrderDate,
            createdAt: orders[orders.length - 1].createdAt,
          },
          orders,
          feedbacks: [],
          couponsUsed: [],
          notes: [],
          followUps,
          communications,
          timeline,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        marketingOptIn: true,
        manualSegment: true,
        createdAt: true,
        lastLoginAt: true,
        addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] },
        orders: {
          include: { items: true },
          orderBy: { createdAt: "desc" },
        },
        customerFeedbacks: { orderBy: { createdAt: "desc" } },
        reviews: {
          include: { product: { select: { name: true, slug: true } } },
          orderBy: { createdAt: "desc" },
        },
        crmNotes: { orderBy: { createdAt: "desc" } },
        crmFollowUps: { orderBy: { dueDate: "asc" } },
        crmCommunications: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!user) {
      return NextResponse.json({ message: "Customer not found" }, { status: 404 });
    }

    const couponUsages = await prisma.couponUsage.findMany({
      where: { userId: user.id },
      include: {
        coupon: { select: { code: true, discountType: true, discountValue: true } },
      },
      orderBy: { usedAt: "desc" },
    });

    const validOrders = user.orders.filter((o) => o.status !== "CANCELLED");
    const totalSpent = validOrders.reduce((s, o) => s + (o.total || 0), 0);
    const lastOrderDate = validOrders[0]?.createdAt || null;
    const defaultAddr = user.addresses[0];
    const segment = resolveCustomerSegment(
      {
        orderCount: validOrders.length,
        totalSpent,
        lastOrderAt: lastOrderDate,
        createdAt: user.createdAt,
        manualSegment: user.manualSegment,
      },
      rules
    );

    const timeline = [
      ...user.orders.map((o) => ({
        id: `order-${o.id}`,
        type: "ORDER",
        title: `Order #${o.orderNumber} (${o.status})`,
        detail: `₹${o.total} · ${o.items.length} item${o.items.length === 1 ? "" : "s"}${
          o.couponCode ? ` · Coupon ${o.couponCode}` : ""
        }`,
        timestamp: o.createdAt,
      })),
      ...user.customerFeedbacks.map((f) => ({
        id: `fb-${f.id}`,
        type: "FEEDBACK",
        title: `Rated ${f.rating} stars (${f.status.toLowerCase()})`,
        detail: f.comment || "No comment",
        timestamp: f.createdAt,
      })),
      ...user.reviews.map((r) => ({
        id: `rev-${r.id}`,
        type: "REVIEW",
        title: `Product review (${r.rating} stars) — ${r.product?.name || "Item"}`,
        detail: r.comment || r.title || "",
        timestamp: r.createdAt,
      })),
      ...couponUsages.map((cu) => ({
        id: `cu-${cu.id}`,
        type: "COUPON_USED",
        title: `Used coupon ${cu.coupon.code}`,
        detail:
          cu.coupon.discountType === "PERCENTAGE"
            ? `${cu.coupon.discountValue}% off`
            : `₹${cu.coupon.discountValue} off`,
        timestamp: cu.usedAt,
      })),
      ...user.crmNotes.map((n) => ({
        id: `note-${n.id}`,
        type: "NOTE",
        title: `Note by ${n.authorName}`,
        detail: n.body,
        timestamp: n.createdAt,
      })),
      ...user.crmCommunications.map((c) => ({
        id: `comm-${c.id}`,
        type: c.channel,
        title: `${c.channel} sent by ${c.sentBy}`,
        detail: c.couponCode ? `Coupon ${c.couponCode}: ${c.messagePreview}` : c.messagePreview,
        timestamp: c.createdAt,
      })),
      ...user.crmFollowUps.map((f) => ({
        id: `followup-${f.id}`,
        type: "FOLLOW_UP",
        title: `Follow-up (${f.status}): ${f.title}`,
        detail: `Due ${new Date(f.dueDate).toLocaleDateString()} · ${f.assigneeName}`,
        timestamp: f.createdAt,
      })),
    ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return NextResponse.json(
      {
        customer: {
          id: user.id,
          customerType: "REGISTERED",
          name: user.name,
          email: user.email,
          phone: user.phone || "N/A",
          city: defaultAddr?.city || user.orders[0]?.shippingCity || null,
          state: defaultAddr?.state || user.orders[0]?.shippingState || null,
          marketingOptIn: user.marketingOptIn,
          manualSegment: user.manualSegment,
          segment,
          orderCount: validOrders.length,
          totalSpent,
          lastOrderDate,
          createdAt: user.createdAt,
          lastLoginAt: user.lastLoginAt,
        },
        orders: user.orders,
        feedbacks: [...user.customerFeedbacks, ...user.reviews],
        couponsUsed: couponUsages,
        notes: user.crmNotes,
        followUps: user.crmFollowUps,
        communications: user.crmCommunications,
        timeline,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("Failed to fetch customer profile:", error);
    return NextResponse.json({ message: "Failed to fetch customer profile" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    if (id.startsWith("guest-")) {
      return NextResponse.json(
        { message: "Guest checkout profiles cannot be edited directly." },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = updateCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid payload." },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id },
      data: parsed.data,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        marketingOptIn: true,
        manualSegment: true,
      },
    });

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "User",
      entityId: id,
      afterState: parsed.data,
    });

    return NextResponse.json({ customer: updated }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to update CRM customer:", error);
    return NextResponse.json({ message: "Failed to update customer" }, { status: 500 });
  }
}
