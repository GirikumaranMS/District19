import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireStaff } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

type AnalyticsRange = "today" | "7d" | "30d" | "90d";

function normalizeRange(raw: string | null): AnalyticsRange {
  if (raw === "today" || raw === "7d" || raw === "30d" || raw === "90d") {
    return raw;
  }
  return "7d";
}

function getRangeWindowStart(range: AnalyticsRange, now: Date): Date {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (range === "7d") start.setDate(start.getDate() - 6);
  else if (range === "30d") start.setDate(start.getDate() - 29);
  else if (range === "90d") start.setDate(start.getDate() - 89);
  return start;
}

export async function GET(req: Request) {
  try {
    const auth = await requireStaff(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const range = normalizeRange(searchParams.get("range"));
    const now = new Date();
    const rangeStart = getRangeWindowStart(range, now);

    const [
      allOrders,
      totalCustomersCount,
      totalProductsCount,
      lowStockVariants,
      pendingDispatchCount,
      recentOrderEvents,
      recentStockMovements,
      recentMessages,
      abandonedAfterLoginPromptCount,
      wishlistGroups,
      pendingFeedbackCount,
      priceCheckProductsCount,
      dueFollowUpsCount,
    ] = await Promise.all([
      prisma.order.findMany({
        include: {
          items: true,
          payment: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.product.count(),
      prisma.productVariant.findMany({
        where: { stock: { lte: 15 }, isActive: true },
        include: { product: { select: { name: true, slug: true } } },
        take: 10,
      }),
      prisma.order.count({
        where: {
          status: { in: ["PENDING", "CONFIRMED", "DESIGN_REVIEW", "PRINTING", "QUALITY_CHECK", "PACKED", "PROCESSING"] },
        },
      }),
      prisma.orderEvent.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        include: { order: { select: { orderNumber: true, total: true } } },
      }),
      prisma.stockMovement.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
      }),
      prisma.contactMessage.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
      }),
      prisma.authPromptEvent.count({ where: { outcome: "abandoned" } }),
      prisma.wishlistItem.groupBy({
        by: ["productId"],
        _count: { productId: true },
        orderBy: { _count: { productId: "desc" } },
        take: 5,
      }),
      prisma.customerFeedback.count({ where: { status: "PENDING" } }),
      prisma.product.count({ where: { isPublished: true, price: { lte: 10 } } }),
      (() => {
        const endOfToday = new Date();
        endOfToday.setHours(23, 59, 59, 999);
        return prisma.customerFollowUp.count({
          where: { status: "OPEN", dueDate: { lte: endOfToday } },
        });
      })(),
    ]);

    const allNonCancelled = allOrders.filter(
      (o) => o.status !== "CANCELLED" && o.status !== "REFUNDED"
    );
    const allTimeRevenue = allNonCancelled.reduce((sum, o) => sum + (o.total || 0), 0);

    const rangeOrders = allOrders.filter((o) => new Date(o.createdAt) >= rangeStart);
    const rangeNonCancelled = rangeOrders.filter(
      (o) => o.status !== "CANCELLED" && o.status !== "REFUNDED"
    );
    const rangeRevenue = rangeNonCancelled.reduce((sum, o) => sum + (o.total || 0), 0);
    const averageOrderValue =
      rangeNonCancelled.length > 0 ? Math.round(rangeRevenue / rangeNonCancelled.length) : 0;

    const recentOrders = allOrders.slice(0, 6);

    // Sales by category computed strictly from non-cancelled orders inside the selected window
    const categoryTotals = new Map<string, { name: string; slug: string; sales: number; units: number }>();
    const categories = await prisma.category.findMany({
      select: { id: true, name: true, slug: true },
      orderBy: { sortOrder: "asc" },
    });
    for (const cat of categories) {
      categoryTotals.set(cat.id, { name: cat.name, slug: cat.slug, sales: 0, units: 0 });
    }

    const orderProductIds = Array.from(
      new Set(
        rangeNonCancelled
          .flatMap((o) => o.items.map((i) => i.productId))
          .filter((id): id is string => Boolean(id))
      )
    );
    const productCategoryRows = orderProductIds.length
      ? await prisma.product.findMany({
          where: { id: { in: orderProductIds } },
          select: { id: true, categoryId: true },
        })
      : [];
    const productCategoryMap = new Map(productCategoryRows.map((p) => [p.id, p.categoryId]));

    let customStudioSales = 0;
    let customStudioUnits = 0;
    for (const o of rangeNonCancelled) {
      for (const item of o.items) {
        if (item.productId) {
          const catId = productCategoryMap.get(item.productId);
          if (catId && categoryTotals.has(catId)) {
            const entry = categoryTotals.get(catId)!;
            entry.sales += item.total || 0;
            entry.units += item.quantity || 1;
            continue;
          }
        }
        if (item.garmentSlug) {
          customStudioSales += item.total || 0;
          customStudioUnits += item.quantity || 1;
        }
      }
    }

    const categoryStats = [
      ...Array.from(categoryTotals.values()),
      ...(customStudioSales > 0 || customStudioUnits > 0
        ? [{ name: "Custom Studio", slug: "custom-studio", sales: customStudioSales, units: customStudioUnits }]
        : []),
    ].map((cat) => ({
      ...cat,
      pct: rangeRevenue > 0 ? Math.round((cat.sales / rangeRevenue) * 100) : 0,
    }));

    // Dynamic revenue timeline based on range (excludes cancelled/refunded orders)
    const revenueTimeline: Array<{ day: string; date: string; revenue: number; orders: number }> = [];
    if (range === "today") {
      for (let slot = 0; slot < 6; slot++) {
        const slotStart = new Date(rangeStart);
        slotStart.setHours(slot * 4, 0, 0, 0);
        const slotEnd = new Date(rangeStart);
        slotEnd.setHours(slot * 4 + 3, 59, 59, 999);
        const slotOrders = rangeNonCancelled.filter((o) => {
          const dt = new Date(o.createdAt);
          return dt >= slotStart && dt <= slotEnd;
        });
        revenueTimeline.push({
          day: `${String(slot * 4).padStart(2, "0")}:00`,
          date: `${rangeStart.toISOString().split("T")[0]}-${slot}`,
          revenue: slotOrders.reduce((sum, o) => sum + (o.total || 0), 0),
          orders: slotOrders.length,
        });
      }
    } else if (range === "7d") {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0);
        const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
        const dayOrders = rangeNonCancelled.filter((o) => {
          const orderDate = new Date(o.createdAt);
          return orderDate >= dayStart && orderDate <= dayEnd;
        });
        revenueTimeline.push({
          day: d.toLocaleDateString("en-US", { weekday: "short" }),
          date: d.toISOString().split("T")[0],
          revenue: dayOrders.reduce((sum, o) => sum + (o.total || 0), 0),
          orders: dayOrders.length,
        });
      }
    } else {
      const totalDays = range === "30d" ? 30 : 90;
      const bucketDays = range === "30d" ? 3 : 9;
      const bucketCount = 10;
      for (let b = 0; b < bucketCount; b++) {
        const offsetEnd = totalDays - 1 - b * bucketDays;
        const offsetStart = Math.max(0, offsetEnd - (bucketDays - 1));
        const bStart = new Date(now);
        bStart.setDate(bStart.getDate() - offsetEnd);
        bStart.setHours(0, 0, 0, 0);
        const bEnd = new Date(now);
        bEnd.setDate(bEnd.getDate() - offsetStart);
        bEnd.setHours(23, 59, 59, 999);

        const bucketOrders = rangeNonCancelled.filter((o) => {
          const dt = new Date(o.createdAt);
          return dt >= bStart && dt <= bEnd;
        });
        revenueTimeline.push({
          day: `${bStart.getDate()}/${bStart.getMonth() + 1}`,
          date: `${bStart.toISOString().split("T")[0]}..${bEnd.toISOString().split("T")[0]}`,
          revenue: bucketOrders.reduce((sum, o) => sum + (o.total || 0), 0),
          orders: bucketOrders.length,
        });
      }
    }

    // Top products by units & sales from non-cancelled orders in range
    const productSalesMap = new Map<
      string,
      {
        id: string;
        name: string;
        sku: string;
        gsm: number;
        sold: number;
        revenue: number;
        stock: number;
        velocity: string;
        image?: string;
      }
    >();

    for (const order of rangeNonCancelled) {
      for (const item of order.items) {
        const key = item.productId || item.productName;
        const existing = productSalesMap.get(key) || {
          id: item.productId || key,
          name: item.productName,
          sku: item.sku || "D19-CORE",
          gsm: item.gsm || 240,
          sold: 0,
          revenue: 0,
          stock: 0,
          velocity: "Steady",
          image: item.imageUrl || undefined,
        };
        existing.revenue += item.total || 0;
        existing.sold += item.quantity || 1;
        productSalesMap.set(key, existing);
      }
    }

    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    const topIds = topProducts.map((p) => p.id).filter((id) => !id.includes(" ") && !id.includes("["));
    const dbProducts = topIds.length
      ? await prisma.product.findMany({
          where: { id: { in: topIds } },
          include: {
            variants: { select: { stock: true } },
            images: { take: 1, orderBy: { sortOrder: "asc" } },
          },
        })
      : [];
    const topProductById = new Map(dbProducts.map((dp) => [dp.id, dp]));

    for (const p of topProducts) {
      const productData = topProductById.get(p.id);
      if (productData) {
        p.stock = productData.variants.reduce((sum, v) => sum + v.stock, 0);
        if (productData.images.length > 0 && !p.image) {
          p.image = productData.images[0].url;
        }
        if (p.stock <= 10) {
          p.velocity = "Low Stock Alert";
        } else if (p.sold >= 5) {
          p.velocity = "High Velocity";
        } else {
          p.velocity = "Steady";
        }
      }
    }

    // Order status breakdown for selected window
    const statusCounts: Record<string, number> = {};
    for (const o of rangeOrders) {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    }
    const orderStatusBreakdown = Object.entries(statusCounts).map(([status, count]) => ({
      status,
      count,
      pct: rangeOrders.length > 0 ? Math.round((count / rangeOrders.length) * 100) : 0,
    }));

    // Payment provider breakdown (excludes cancelled/refunded orders so shares sum accurately)
    const paymentCounts: Record<string, { count: number; total: number }> = {};
    for (const o of rangeNonCancelled) {
      const provider = (o.payment?.paymentProvider || (o.payment ? "Card / UPI" : "Pending")).toUpperCase();
      if (!paymentCounts[provider]) {
        paymentCounts[provider] = { count: 0, total: 0 };
      }
      paymentCounts[provider].count += 1;
      paymentCounts[provider].total += o.total || 0;
    }
    const paymentBreakdown = Object.entries(paymentCounts).map(([provider, info]) => ({
      provider: provider.toUpperCase(),
      count: info.count,
      total: info.total,
      pct: rangeRevenue > 0 ? Math.round((info.total / rangeRevenue) * 100) : 0,
    }));

    const wishlistedProductIds = wishlistGroups.map((g) => g.productId);
    const wishlistedProducts =
      wishlistedProductIds.length > 0
        ? await prisma.product.findMany({
            where: { id: { in: wishlistedProductIds } },
            select: { id: true, name: true, slug: true, price: true },
          })
        : [];
    const productById = new Map(wishlistedProducts.map((p) => [p.id, p]));
    const topWishlistedProducts = wishlistGroups
      .map((g) => {
        const prod = productById.get(g.productId);
        return prod
          ? {
              id: prod.id,
              name: prod.name,
              slug: prod.slug,
              price: prod.price,
              wishlistCount: g._count.productId,
            }
          : null;
      })
      .filter(Boolean);

    const liveActivity = [
      ...recentOrderEvents.map((ev) => ({
        id: `ord-${ev.id}`,
        kind: "ORDER" as const,
        title: `#${ev.order?.orderNumber || "ORDER"} · ${ev.status}`,
        subtitle: ev.note || `${ev.actor} updated order`,
        status: ev.status,
        timestamp: ev.createdAt.toISOString(),
        href: "/admin/orders",
      })),
      ...recentStockMovements.map((sm) => ({
        id: `stk-${sm.id}`,
        kind: "STOCK" as const,
        title: `${sm.itemName} (${sm.quantity > 0 ? `+${sm.quantity}` : sm.quantity})`,
        subtitle: `${sm.type} · Remaining: ${sm.newStock}`,
        status: sm.quantity < 0 ? "DEDUCTED" : "RESTOCKED",
        timestamp: sm.createdAt.toISOString(),
        href: "/admin/inventory",
      })),
      ...recentMessages.map((msg) => ({
        id: `msg-${msg.id}`,
        kind: "MESSAGE" as const,
        title: `${msg.fullName} — ${msg.subject}`,
        subtitle: msg.email,
        status: msg.status,
        timestamp: msg.createdAt.toISOString(),
        href: "/admin",
      })),
    ]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);

    return NextResponse.json({
      range,
      canSimulate: process.env.NODE_ENV !== "production",
      serverTimestamp: now.toISOString(),
      metrics: {
        totalRevenue: rangeRevenue,
        totalOrders: rangeOrders.length,
        allTimeRevenue,
        allTimeOrders: allOrders.length,
        averageOrderValue,
        totalCustomers: totalCustomersCount,
        totalProducts: totalProductsCount,
        lowStockCount: lowStockVariants.length,
        pendingDispatchCount,
        abandonedAfterLoginPromptCount,
        pendingFeedbackCount,
        priceCheckProductsCount,
        dueFollowUpsCount,
      },
      lowStockVariants,
      recentOrders,
      categoryStats,
      revenueTimeline,
      topProducts,
      topWishlistedProducts,
      orderStatusBreakdown,
      paymentBreakdown,
      liveActivity,
    });
  } catch (error) {
    console.error("Admin analytics error:", error);
    return NextResponse.json({ message: "Failed to fetch analytics" }, { status: 500 });
  }
}
