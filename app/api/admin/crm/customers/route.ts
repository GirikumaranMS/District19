import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import {
  getCrmSegmentRules,
  resolveCustomerSegment,
  type CrmSegmentKey,
} from "@/lib/crm/segments";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

const addCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(30).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  state: z.string().trim().max(80).optional().nullable(),
  marketingOptIn: z.boolean().default(true),
  manualSegment: z.enum(["NEW", "REPEAT", "VIP", "INACTIVE"]).optional().nullable(),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const segmentFilter = (searchParams.get("segment") || "ALL").toUpperCase();
    const optInFilter = (searchParams.get("optIn") || "ALL").toUpperCase();

    const rules = await getCrmSegmentRules();

    const [users, guestOrders] = await Promise.all([
      prisma.user.findMany({
        where: { role: "CUSTOMER" },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          marketingOptIn: true,
          manualSegment: true,
          createdAt: true,
          lastLoginAt: true,
          addresses: {
            orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
            take: 1,
            select: { city: true, state: true, district: true },
          },
          orders: {
            select: {
              id: true,
              orderNumber: true,
              total: true,
              status: true,
              createdAt: true,
              shippingCity: true,
              shippingState: true,
            },
            orderBy: { createdAt: "desc" },
          },
          customerFeedbacks: { select: { id: true, rating: true } },
          wishlist: { select: { _count: { select: { items: true } } } },
          crmFollowUps: {
            where: { status: "OPEN" },
            orderBy: { dueDate: "asc" },
            take: 1,
            select: { id: true, title: true, dueDate: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.order.findMany({
        where: { userId: null },
        select: {
          id: true,
          guestName: true,
          guestEmail: true,
          guestPhone: true,
          total: true,
          shippingCity: true,
          shippingState: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const registeredFormatted = users.map((u) => {
      const validOrders = u.orders.filter((o) => o.status !== "CANCELLED");
      const orderCount = validOrders.length;
      const totalSpent = validOrders.reduce((s, o) => s + (o.total || 0), 0);
      const lastOrderDate = validOrders[0]?.createdAt || null;
      const addr = u.addresses[0];
      const latestOrder = u.orders[0];
      const city = addr?.city || latestOrder?.shippingCity || null;
      const state = addr?.state || latestOrder?.shippingState || null;
      const segment = resolveCustomerSegment(
        {
          orderCount,
          totalSpent,
          lastOrderAt: lastOrderDate,
          createdAt: u.createdAt,
          manualSegment: u.manualSegment,
        },
        rules
      );

      return {
        id: u.id,
        customerType: "REGISTERED" as const,
        name: u.name,
        email: u.email,
        phone: u.phone || "N/A",
        city,
        state,
        marketingOptIn: u.marketingOptIn,
        manualSegment: u.manualSegment,
        segment,
        orderCount,
        totalSpent,
        feedbackCount: u.customerFeedbacks.length,
        wishlistCount: u.wishlist?._count?.items ?? 0,
        nextFollowUp: u.crmFollowUps[0] || null,
        createdAt: u.createdAt,
        lastOrderDate,
      };
    });

    const guestMap = new Map<string, any>();
    for (const o of guestOrders) {
      const phoneKey = (o.guestPhone || "").replace(/[^0-9]/g, "");
      const emailKey = (o.guestEmail || "").toLowerCase().trim();
      const key = phoneKey || emailKey || o.id;
      const existing = guestMap.get(key);
      if (existing) {
        existing.orderCount += 1;
        existing.totalSpent += o.total || 0;
        if (o.createdAt > existing.lastOrderDate) existing.lastOrderDate = o.createdAt;
        if (o.createdAt < existing.createdAt) existing.createdAt = o.createdAt;
      } else {
        guestMap.set(key, {
          id: `guest-${encodeURIComponent(key)}`,
          customerType: "GUEST" as const,
          name: o.guestName || "Guest Customer",
          email: o.guestEmail || "N/A",
          phone: o.guestPhone || "N/A",
          city: o.shippingCity || null,
          state: o.shippingState || null,
          marketingOptIn: false,
          manualSegment: null,
          orderCount: 1,
          totalSpent: o.total || 0,
          feedbackCount: 0,
          wishlistCount: 0,
          nextFollowUp: null,
          createdAt: o.createdAt,
          lastOrderDate: o.createdAt,
        });
      }
    }

    const guestFormatted = Array.from(guestMap.values()).map((g) => ({
      ...g,
      segment: resolveCustomerSegment(
        {
          orderCount: g.orderCount,
          totalSpent: g.totalSpent,
          lastOrderAt: g.lastOrderDate,
          createdAt: g.createdAt,
        },
        rules
      ),
    }));

    const allCustomers = [...registeredFormatted, ...guestFormatted].sort((a, b) => {
      const aTime = new Date(a.lastOrderDate || a.createdAt).getTime();
      const bTime = new Date(b.lastOrderDate || b.createdAt).getTime();
      return bTime - aTime;
    });

    const segmentCounts: Record<CrmSegmentKey, number> = {
      NEW: 0,
      REPEAT: 0,
      VIP: 0,
      INACTIVE: 0,
    };
    for (const c of allCustomers) {
      segmentCounts[c.segment as CrmSegmentKey] += 1;
    }

    const filtered = allCustomers.filter((c) => {
      if (segmentFilter !== "ALL" && c.segment !== segmentFilter) return false;
      if (optInFilter === "YES" && !c.marketingOptIn) return false;
      if (optInFilter === "NO" && c.marketingOptIn) return false;
      if (!search) return true;
      return (
        (c.name || "").toLowerCase().includes(search) ||
        (c.email || "").toLowerCase().includes(search) ||
        (c.phone || "").toLowerCase().includes(search) ||
        (c.city || "").toLowerCase().includes(search) ||
        (c.state || "").toLowerCase().includes(search)
      );
    });

    return NextResponse.json(
      {
        customers: filtered,
        totalCount: allCustomers.length,
        segmentCounts,
        rules,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("Failed to fetch CRM customers:", error);
    return NextResponse.json({ message: "Failed to fetch CRM customers" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json().catch(() => null);
    const parsed = addCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid customer details." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const normalizedEmail = data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json(
        { message: "A customer account with this email already exists." },
        { status: 409 }
      );
    }

    const tempHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);
    const created = await prisma.user.create({
      data: {
        name: data.name,
        email: normalizedEmail,
        phone: data.phone || null,
        passwordHash: tempHash,
        role: "CUSTOMER",
        isActive: true,
        marketingOptIn: data.marketingOptIn,
        manualSegment: data.manualSegment || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        marketingOptIn: true,
        manualSegment: true,
      },
    });

    if (data.city || data.state) {
      await prisma.address.create({
        data: {
          userId: created.id,
          fullName: data.name,
          phone: data.phone || "",
          addressLine1: "Added via CRM",
          city: data.city || "Chennai",
          state: data.state || "Tamil Nadu",
          postalCode: "600001",
          country: "India",
          isDefault: true,
        },
      });
    }

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CREATE",
      entity: "User",
      entityId: created.id,
      afterState: { email: created.email, manualSegment: created.manualSegment },
    });

    return NextResponse.json({ customer: created }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to create CRM customer:", error);
    return NextResponse.json({ message: "Failed to create customer" }, { status: 500 });
  }
}
