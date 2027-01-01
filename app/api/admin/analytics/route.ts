import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { getCrmSegmentRules, resolveCustomerSegment } from "@/lib/crm/segments";

export const dynamic = "force-dynamic";

type AnalyticsRange = "today" | "7d" | "30d" | "90d";

function normalizeRange(raw: string | null): AnalyticsRange {
  if (raw === "today" || raw === "7d" || raw === "30d" || raw === "90d") {
    return raw;
  }
  return "7d";
}

function getRangeBounds(range: AnalyticsRange, now: Date) {
  const currentStart = new Date(now);
  currentStart.setHours(0, 0, 0, 0);

  let days = 1;
  if (range === "7d") {
    days = 7;
    currentStart.setDate(currentStart.getDate() - 6);
  } else if (range === "30d") {
    days = 30;
    currentStart.setDate(currentStart.getDate() - 29);
  } else if (range === "90d") {
    days = 90;
    currentStart.setDate(currentStart.getDate() - 89);
  }

  const prevStart = new Date(currentStart);
  prevStart.setDate(prevStart.getDate() - days);

  return { currentStart, prevStart, days };
}

function calcGrowthPct(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 100);
}

function toIstDate(dt: Date): Date {
  return new Date(dt.getTime() + 330 * 60 * 1000);
}

function parseShippingField(raw: string | null | undefined, field: "state" | "city"): string {
  if (!raw) return "";
  try {
    const obj = JSON.parse(raw);
    return String(obj?.[field] || "").trim();
  } catch {
    return "";
  }
}

export async function GET(req: Request) {
  try {
    const auth = await requireAdminOnly(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const range = normalizeRange(searchParams.get("range"));
    const now = new Date();
    const { currentStart, prevStart, days } = getRangeBounds(range, now);

    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    const [
      windowOrders,
      recentOrders,
      allTimeAgg,
      allTimeCount,
      totalCustomersCount,
      newCustomersInRange,
      totalProductsCount,
      lowStockVariants,
      pendingDispatchCount,
      recentOrderEvents,
      recentStockMovements,
      recentMessages,
      abandonedAfterLoginPromptCount,
      authPromptRows,
      wishlistGroups,
      pendingFeedbackCount,
      priceCheckProductsCount,
      dueFollowUpsCount,
      openFollowUpsCount,
      categories,
      coupons,
      feedbackRows,
      reviewRows,
      activeCartRows,
      customerSegmentUsers,
      crmRules,
      analyticsEvents,
    ] = await Promise.all([
      prisma.order.findMany({
        where: { createdAt: { gte: prevStart } },
        select: {
          id: true,
          orderNumber: true,
          userId: true,
          guestEmail: true,
          guestPhone: true,
          guestName: true,
          status: true,
          subtotal: true,
          discount: true,
          shippingFee: true,
          tax: true,
          total: true,
          couponCode: true,
          shippingAddress: true,
          shippingState: true,
          shippingCity: true,
          shippingRuleSource: true,
          createdAt: true,
          items: {
            select: {
              productId: true,
              productName: true,
              sku: true,
              color: true,
              size: true,
              gsm: true,
              garmentSlug: true,
              price: true,
              quantity: true,
              total: true,
              imageUrl: true,
              customPlacements: true,
            },
          },
          payment: {
            select: {
              paymentProvider: true,
              paymentMethod: true,
              status: true,
              amount: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.order.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { name: true, email: true } },
          payment: { select: { paymentProvider: true, paymentMethod: true, status: true } },
        },
      }),
      prisma.order.aggregate({
        where: { status: { notIn: ["CANCELLED", "REFUNDED"] } },
        _sum: { total: true },
        _count: { _all: true },
      }),
      prisma.order.count(),
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.user.count({ where: { role: "CUSTOMER", createdAt: { gte: currentStart } } }),
      prisma.product.count(),
      prisma.productVariant.findMany({
        where: { stock: { lte: 15 }, isActive: true },
        include: { product: { select: { id: true, name: true, slug: true } } },
        orderBy: { stock: "asc" },
        take: 25,
      }),
      prisma.order.count({
        where: {
          status: {
            in: [
              "PENDING",
              "CONFIRMED",
              "DESIGN_REVIEW",
              "PRINTING",
              "QUALITY_CHECK",
              "PACKED",
              "PROCESSING",
            ],
          },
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
      prisma.authPromptEvent.count({ where: { outcome: "abandoned", createdAt: { gte: currentStart } } }),
      prisma.authPromptEvent.groupBy({
        by: ["trigger", "outcome"],
        where: { createdAt: { gte: currentStart } },
        _count: { _all: true },
      }),
      prisma.wishlistItem.groupBy({
        by: ["productId"],
        _count: { productId: true },
        orderBy: { _count: { productId: "desc" } },
        take: 10,
      }),
      prisma.customerFeedback.count({ where: { status: "PENDING" } }),
      prisma.product.count({ where: { isPublished: true, price: { lte: 10 } } }),
      prisma.customerFollowUp.count({
        where: { status: "OPEN", dueDate: { lte: endOfToday } },
      }),
      prisma.customerFollowUp.count({ where: { status: "OPEN" } }),
      prisma.category.findMany({
        select: { id: true, name: true, slug: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.coupon.findMany({
        select: {
          code: true,
          discountType: true,
          discountValue: true,
          usageCount: true,
          usageLimit: true,
          isActive: true,
        },
        orderBy: { usageCount: "desc" },
      }),
      prisma.customerFeedback.findMany({
        where: { status: "APPROVED" },
        select: { rating: true },
      }),
      prisma.review.findMany({
        where: { isApproved: true },
        select: { rating: true },
      }),
      prisma.cart.findMany({
        where: { items: { some: {} } },
        select: {
          id: true,
          updatedAt: true,
          items: { select: { price: true, quantity: true } },
        },
      }),
      prisma.user.findMany({
        where: { role: "CUSTOMER" },
        select: {
          id: true,
          createdAt: true,
          marketingOptIn: true,
          manualSegment: true,
          orders: {
            where: { status: { notIn: ["CANCELLED", "REFUNDED"] } },
            select: { total: true, createdAt: true },
          },
        },
      }),
      getCrmSegmentRules(),
      prisma.storeAnalyticsEvent
        .findMany({
          where: { createdAt: { gte: currentStart } },
          select: {
            sessionId: true,
            eventType: true,
            productId: true,
            productSlug: true,
            productName: true,
            searchQuery: true,
            resultCount: true,
            deviceType: true,
            referrerHost: true,
          },
          take: 25000,
        })
        .catch(() => []),
    ]);

    const allTimeRevenue = Math.round(allTimeAgg._sum.total || 0);
    const allTimeOrders = allTimeCount;

    const rangeOrders = windowOrders.filter((o) => o.createdAt >= currentStart);
    const prevOrders = windowOrders.filter(
      (o) => o.createdAt >= prevStart && o.createdAt < currentStart
    );

    const rangeNonCancelled = rangeOrders.filter(
      (o) => o.status !== "CANCELLED" && o.status !== "REFUNDED"
    );
    const prevNonCancelled = prevOrders.filter(
      (o) => o.status !== "CANCELLED" && o.status !== "REFUNDED"
    );

    const rangeRevenue = rangeNonCancelled.reduce((sum, o) => sum + (o.total || 0), 0);
    const prevRevenue = prevNonCancelled.reduce((sum, o) => sum + (o.total || 0), 0);
    const averageOrderValue =
      rangeNonCancelled.length > 0 ? Math.round(rangeRevenue / rangeNonCancelled.length) : 0;
    const prevAov =
      prevNonCancelled.length > 0 ? Math.round(prevRevenue / prevNonCancelled.length) : 0;

    const cancelledOrdersCount = rangeOrders.filter(
      (o) => o.status === "CANCELLED" || o.status === "REFUNDED"
    ).length;
    const cancellationRatePct =
      rangeOrders.length > 0 ? Math.round((cancelledOrdersCount / rangeOrders.length) * 100) : 0;

    const grossSubtotal = rangeNonCancelled.reduce((sum, o) => sum + (o.subtotal || 0), 0);
    const totalDiscountGiven = rangeNonCancelled.reduce((sum, o) => sum + (o.discount || 0), 0);
    const totalShippingCollected = rangeNonCancelled.reduce(
      (sum, o) => sum + (o.shippingFee || 0),
      0
    );
    const freeShippingOrdersCount = rangeNonCancelled.filter((o) => (o.shippingFee || 0) <= 0).length;
    const freeShippingOrderSharePct =
      rangeNonCancelled.length > 0
        ? Math.round((freeShippingOrdersCount / rangeNonCancelled.length) * 100)
        : 0;

    // ── Revenue Timeline ───────────────────────────────────────────────────
    const revenueTimeline: Array<{ day: string; date: string; revenue: number; orders: number }> = [];
    if (range === "today") {
      for (let slot = 0; slot < 6; slot++) {
        const slotStart = new Date(currentStart);
        slotStart.setHours(slot * 4, 0, 0, 0);
        const slotEnd = new Date(currentStart);
        slotEnd.setHours(slot * 4 + 3, 59, 59, 999);
        const slotOrders = rangeNonCancelled.filter((o) => {
          const dt = new Date(o.createdAt);
          return dt >= slotStart && dt <= slotEnd;
        });
        revenueTimeline.push({
          day: `${String(slot * 4).padStart(2, "0")}:00`,
          date: `${currentStart.toISOString().split("T")[0]}-${slot}`,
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

    // ── Hourly & Weekday Pattern (IST) ─────────────────────────────────────
    const hourlyBuckets = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      orders: 0,
      revenue: 0,
    }));
    const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const weekdayMap = new Map<number, { day: string; orders: number; revenue: number }>();
    [1, 2, 3, 4, 5, 6, 0].forEach((dIdx) =>
      weekdayMap.set(dIdx, { day: weekdayNames[dIdx], orders: 0, revenue: 0 })
    );

    for (const o of rangeNonCancelled) {
      const ist = toIstDate(new Date(o.createdAt));
      const h = ist.getUTCHours();
      const wd = ist.getUTCDay();
      hourlyBuckets[h].orders += 1;
      hourlyBuckets[h].revenue += o.total || 0;
      const wdEntry = weekdayMap.get(wd);
      if (wdEntry) {
        wdEntry.orders += 1;
        wdEntry.revenue += o.total || 0;
      }
    }

    const peakHourObj = hourlyBuckets.reduce(
      (best, cur) => (cur.orders > best.orders || (cur.orders === best.orders && cur.revenue > best.revenue) ? cur : best),
      hourlyBuckets[0]
    );
    const peakHourIst =
      rangeNonCancelled.length > 0
        ? `${String(peakHourObj.hour).padStart(2, "0")}:00–${String((peakHourObj.hour + 1) % 24).padStart(2, "0")}:00 IST`
        : "No orders yet";

    // ── Category, Product, Size, Color, GSM & Custom Studio Breakdown ───────
    const categoryTotals = new Map<string, { name: string; slug: string; sales: number; units: number }>();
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
    let readyStockSales = 0;
    let readyStockUnits = 0;
    let customOrdersSet = new Set<string>();
    let readyOrdersSet = new Set<string>();

    const sizeMap = new Map<string, { units: number; revenue: number }>();
    const colorMap = new Map<string, { units: number; revenue: number }>();
    const gsmMap = new Map<string, { units: number; revenue: number }>();
    const placementMap = new Map<string, number>();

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

    const soldBySkuMap = new Map<string, number>();

    for (const o of rangeNonCancelled) {
      for (const item of o.items) {
        const qty = item.quantity || 1;
        const rev = item.total || 0;
        const isCustomItem = Boolean(item.garmentSlug || item.customPlacements);

        if (isCustomItem) {
          customStudioSales += rev;
          customStudioUnits += qty;
          customOrdersSet.add(o.id);
        } else {
          readyStockSales += rev;
          readyStockUnits += qty;
          readyOrdersSet.add(o.id);
        }

        if (item.customPlacements) {
          try {
            const parsed = JSON.parse(item.customPlacements);
            if (Array.isArray(parsed)) {
              for (const pl of parsed) {
                const key = String(pl?.label || pl?.placement || pl?.key || "Front Print").trim();
                placementMap.set(key, (placementMap.get(key) || 0) + qty);
              }
            }
          } catch {
            // ignore unparseable placements JSON
          }
        }

        const sz = String(item.size || "M").trim().toUpperCase();
        const szEntry = sizeMap.get(sz) || { units: 0, revenue: 0 };
        szEntry.units += qty;
        szEntry.revenue += rev;
        sizeMap.set(sz, szEntry);

        const col = String(item.color || "Unspecified").trim();
        const colEntry = colorMap.get(col) || { units: 0, revenue: 0 };
        colEntry.units += qty;
        colEntry.revenue += rev;
        colorMap.set(col, colEntry);

        const gsmLabel = item.gsm ? `${item.gsm} GSM` : "240 GSM";
        const gsmEntry = gsmMap.get(gsmLabel) || { units: 0, revenue: 0 };
        gsmEntry.units += qty;
        gsmEntry.revenue += rev;
        gsmMap.set(gsmLabel, gsmEntry);

        if (item.sku) {
          soldBySkuMap.set(item.sku, (soldBySkuMap.get(item.sku) || 0) + qty);
        }

        if (item.productId) {
          const catId = productCategoryMap.get(item.productId);
          if (catId && categoryTotals.has(catId)) {
            const entry = categoryTotals.get(catId)!;
            entry.sales += rev;
            entry.units += qty;
          }
        }

        const pKey = item.productId || item.productName;
        const existingProd = productSalesMap.get(pKey) || {
          id: item.productId || pKey,
          name: item.productName,
          sku: item.sku || "D19-CORE",
          gsm: item.gsm || 240,
          sold: 0,
          revenue: 0,
          stock: 0,
          velocity: "Steady",
          image: item.imageUrl || undefined,
        };
        existingProd.revenue += rev;
        existingProd.sold += qty;
        productSalesMap.set(pKey, existingProd);
      }
    }

    const totalUnitsSold = customStudioUnits + readyStockUnits;

    const categoryStats = [
      ...Array.from(categoryTotals.values()),
      ...(customStudioSales > 0 || customStudioUnits > 0
        ? [{ name: "Custom Studio", slug: "custom-studio", sales: customStudioSales, units: customStudioUnits }]
        : []),
    ]
      .sort((a, b) => b.sales - a.sales)
      .map((cat) => ({
        ...cat,
        pct: rangeRevenue > 0 ? Math.round((cat.sales / rangeRevenue) * 100) : 0,
      }));

    const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"];
    const sizeDistribution = Array.from(sizeMap.entries())
      .sort((a, b) => {
        const ia = SIZE_ORDER.indexOf(a[0]);
        const ib = SIZE_ORDER.indexOf(b[0]);
        if (ia !== -1 && ib !== -1) return ia - ib;
        return b[1].units - a[1].units;
      })
      .map(([size, val]) => ({
        size,
        units: val.units,
        revenue: val.revenue,
        pct: totalUnitsSold > 0 ? Math.round((val.units / totalUnitsSold) * 100) : 0,
      }));

    const colorDistribution = Array.from(colorMap.entries())
      .sort((a, b) => b[1].units - a[1].units)
      .slice(0, 8)
      .map(([color, val]) => ({
        color,
        units: val.units,
        revenue: val.revenue,
        pct: totalUnitsSold > 0 ? Math.round((val.units / totalUnitsSold) * 100) : 0,
      }));

    const gsmDistribution = Array.from(gsmMap.entries())
      .sort((a, b) => b[1].units - a[1].units)
      .map(([gsm, val]) => ({
        gsm,
        units: val.units,
        revenue: val.revenue,
        pct: totalUnitsSold > 0 ? Math.round((val.units / totalUnitsSold) * 100) : 0,
      }));

    const customStudioVsReady = {
      customOrders: customOrdersSet.size,
      customUnits: customStudioUnits,
      customRevenue: customStudioSales,
      readyOrders: readyOrdersSet.size,
      readyUnits: readyStockUnits,
      readyRevenue: readyStockSales,
      customSharePct: rangeRevenue > 0 ? Math.round((customStudioSales / rangeRevenue) * 100) : 0,
      topPlacements: Array.from(placementMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([placement, count]) => ({ placement, count })),
    };

    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    const topIds = topProducts.map((p) => p.id).filter((id) => !id.includes(" ") && !id.includes("["));
    const dbTopProducts = topIds.length
      ? await prisma.product.findMany({
          where: { id: { in: topIds } },
          include: {
            variants: { select: { stock: true } },
            images: { take: 1, orderBy: { sortOrder: "asc" } },
          },
        })
      : [];
    const topProductById = new Map(dbTopProducts.map((dp) => [dp.id, dp]));

    for (const p of topProducts) {
      const productData = topProductById.get(p.id);
      if (productData) {
        p.stock = productData.variants.reduce((sum, v) => sum + v.stock, 0);
        if (productData.images.length > 0 && !p.image) {
          p.image = productData.images[0].url;
        }
        if (p.stock <= 10) p.velocity = "Low Stock Alert";
        else if (p.sold >= 5) p.velocity = "High Velocity";
        else p.velocity = "Steady";
      }
    }

    // ── Low Stock Velocity Matrix ──────────────────────────────────────────
    const lowStockRisks = lowStockVariants.slice(0, 12).map((v) => {
      const soldInPeriod = soldBySkuMap.get(v.sku) || 0;
      const dailyRate = soldInPeriod / Math.max(1, days);
      const daysLeftEstimate = dailyRate > 0 ? Math.max(1, Math.round(v.stock / dailyRate)) : null;
      return {
        id: v.id,
        sku: v.sku,
        productName: v.product?.name || v.sku,
        colorName: v.colorName,
        size: v.size,
        stock: v.stock,
        soldInPeriod,
        daysLeftEstimate,
      };
    });

    // ── Order Status, Payment Health & Provider Share ──────────────────────
    const statusCounts: Record<string, number> = {};
    for (const o of rangeOrders) {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    }
    const orderStatusBreakdown = Object.entries(statusCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([status, count]) => ({
        status,
        count,
        pct: rangeOrders.length > 0 ? Math.round((count / rangeOrders.length) * 100) : 0,
      }));

    const paymentCounts: Record<string, { count: number; total: number }> = {};
    let completedPayments = 0;
    let pendingPayments = 0;
    let failedPayments = 0;
    let refundedPayments = 0;

    for (const o of rangeOrders) {
      const pStatus = (o.payment?.status || "PENDING").toUpperCase();
      if (pStatus === "COMPLETED" || pStatus === "PAID") completedPayments += 1;
      else if (pStatus === "FAILED") failedPayments += 1;
      else if (pStatus === "REFUNDED") refundedPayments += 1;
      else pendingPayments += 1;
    }

    for (const o of rangeNonCancelled) {
      const label = (
        o.payment?.paymentMethod ||
        o.payment?.paymentProvider ||
        (o.payment ? "CARD" : "PENDING")
      ).toUpperCase();
      if (!paymentCounts[label]) {
        paymentCounts[label] = { count: 0, total: 0 };
      }
      paymentCounts[label].count += 1;
      paymentCounts[label].total += o.total || 0;
    }
    const paymentBreakdown = Object.entries(paymentCounts)
      .sort((a, b) => b[1].total - a[1].total)
      .map(([provider, info]) => ({
        provider,
        count: info.count,
        total: info.total,
        pct: rangeRevenue > 0 ? Math.round((info.total / rangeRevenue) * 100) : 0,
      }));

    const totalAttemptedPayments = completedPayments + failedPayments + pendingPayments;
    const paymentHealth = {
      completedCount: completedPayments,
      pendingCount: pendingPayments,
      failedCount: failedPayments,
      refundedCount: refundedPayments,
      successRatePct:
        totalAttemptedPayments > 0 ? Math.round((completedPayments / totalAttemptedPayments) * 100) : 0,
    };

    // ── Geography & Shipping Rule Analytics ────────────────────────────────
    const stateMap = new Map<string, { orders: number; revenue: number; shippingFee: number }>();
    const cityMap = new Map<string, { city: string; state: string; orders: number; revenue: number }>();
    const ruleMap = new Map<string, number>();

    for (const o of rangeNonCancelled) {
      const st = (o.shippingState || parseShippingField(o.shippingAddress, "state") || "Unspecified").trim();
      const ct = (o.shippingCity || parseShippingField(o.shippingAddress, "city") || "Unspecified").trim();
      const sEntry = stateMap.get(st) || { orders: 0, revenue: 0, shippingFee: 0 };
      sEntry.orders += 1;
      sEntry.revenue += o.total || 0;
      sEntry.shippingFee += o.shippingFee || 0;
      stateMap.set(st, sEntry);

      const cityKey = `${ct}::${st}`;
      const cEntry = cityMap.get(cityKey) || { city: ct, state: st, orders: 0, revenue: 0 };
      cEntry.orders += 1;
      cEntry.revenue += o.total || 0;
      cityMap.set(cityKey, cEntry);

      const rule = String(o.shippingRuleSource || "default").toLowerCase();
      ruleMap.set(rule, (ruleMap.get(rule) || 0) + 1);
    }

    const geoStats = {
      topStates: Array.from(stateMap.entries())
        .sort((a, b) => b[1].revenue - a[1].revenue)
        .slice(0, 10)
        .map(([state, val]) => ({
          state,
          orders: val.orders,
          revenue: val.revenue,
          aov: val.orders > 0 ? Math.round(val.revenue / val.orders) : 0,
          shippingFee: val.shippingFee,
          pct: rangeRevenue > 0 ? Math.round((val.revenue / rangeRevenue) * 100) : 0,
        })),
      topCities: Array.from(cityMap.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 8),
      shippingRules: Array.from(ruleMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([rule, count]) => ({
          rule,
          count,
          pct: rangeNonCancelled.length > 0 ? Math.round((count / rangeNonCancelled.length) * 100) : 0,
        })),
    };

    // ── Coupon ROI Analytics ───────────────────────────────────────────────
    const couponPerfMap = new Map<string, { ordersUsed: number; discountGiven: number; revenueGenerated: number }>();
    let ordersWithCouponCount = 0;
    for (const o of rangeNonCancelled) {
      if (!o.couponCode) continue;
      ordersWithCouponCount += 1;
      const code = o.couponCode.toUpperCase();
      const entry = couponPerfMap.get(code) || {
        ordersUsed: 0,
        discountGiven: 0,
        revenueGenerated: 0,
      };
      entry.ordersUsed += 1;
      entry.discountGiven += o.discount || 0;
      entry.revenueGenerated += o.total || 0;
      couponPerfMap.set(code, entry);
    }

    const couponStats = coupons.map((c) => {
      const perf = couponPerfMap.get(c.code.toUpperCase()) || {
        ordersUsed: 0,
        discountGiven: 0,
        revenueGenerated: 0,
      };
      return {
        code: c.code,
        discountType: c.discountType,
        discountValue: c.discountValue,
        ordersUsed: perf.ordersUsed,
        discountGiven: perf.discountGiven,
        revenueGenerated: perf.revenueGenerated,
        totalUsageCount: c.usageCount,
        usageLimit: c.usageLimit,
        isActive: c.isActive,
      };
    });
    const couponOrdersPct =
      rangeNonCancelled.length > 0
        ? Math.round((ordersWithCouponCount / rangeNonCancelled.length) * 100)
        : 0;

    // ── Customer Repeat/Guest & CRM Segments ───────────────────────────────
    let repeatOrdersCount = 0;
    let repeatRevenue = 0;
    let guestOrdersCount = 0;
    let registeredOrdersCount = 0;

    const userOrderCountMap = new Map<string, number>();
    for (const cu of customerSegmentUsers) {
      userOrderCountMap.set(cu.id, cu.orders.length);
    }

    for (const o of rangeNonCancelled) {
      if (o.userId) {
        registeredOrdersCount += 1;
        if ((userOrderCountMap.get(o.userId) || 1) >= 2) {
          repeatOrdersCount += 1;
          repeatRevenue += o.total || 0;
        }
      } else {
        guestOrdersCount += 1;
      }
    }

    const segments = { NEW: 0, REPEAT: 0, VIP: 0, INACTIVE: 0 };
    let marketingOptInCount = 0;
    for (const cu of customerSegmentUsers) {
      if (cu.marketingOptIn) marketingOptInCount += 1;
      const totalSpent = cu.orders.reduce((s, o) => s + (o.total || 0), 0);
      const lastOrderAt = cu.orders.length > 0 ? cu.orders[0].createdAt : null;
      const seg = resolveCustomerSegment(
        {
          orderCount: cu.orders.length,
          totalSpent,
          lastOrderAt,
          createdAt: cu.createdAt,
          manualSegment: cu.manualSegment,
        },
        crmRules
      );
      segments[seg] += 1;
    }

    const repeatRevenuePct = rangeRevenue > 0 ? Math.round((repeatRevenue / rangeRevenue) * 100) : 0;
    const guestOrdersPct =
      rangeNonCancelled.length > 0
        ? Math.round((guestOrdersCount / rangeNonCancelled.length) * 100)
        : 0;
    const marketingOptInRatePct =
      customerSegmentUsers.length > 0
        ? Math.round((marketingOptInCount / customerSegmentUsers.length) * 100)
        : 0;

    const customerInsights = {
      newCustomersInRange,
      repeatBuyersInRange: repeatOrdersCount,
      newBuyersInRange: Math.max(0, rangeNonCancelled.length - repeatOrdersCount),
      repeatRevenuePct,
      guestOrdersCount,
      registeredOrdersCount,
      guestOrdersPct,
      segments,
      marketingOptInCount,
      marketingOptInRatePct,
    };

    // ── Feedback & Review Sentiment Pulse ──────────────────────────────────
    const allRatingVals = [
      ...feedbackRows.map((f) => f.rating),
      ...reviewRows.map((r) => r.rating),
    ];
    const totalReviewsCount = allRatingVals.length;
    const avgRating =
      totalReviewsCount > 0
        ? Number((allRatingVals.reduce((s, r) => s + r, 0) / totalReviewsCount).toFixed(1))
        : 0;
    const ratingBreakdown = [5, 4, 3, 2, 1].map((stars) => {
      const count = allRatingVals.filter((r) => r === stars).length;
      return {
        stars,
        count,
        pct: totalReviewsCount > 0 ? Math.round((count / totalReviewsCount) * 100) : 0,
      };
    });

    // ── Active Carts & Recovery ────────────────────────────────────────────
    let activeCartValue = 0;
    let activeCartItemsCount = 0;
    for (const cart of activeCartRows) {
      for (const ci of cart.items) {
        activeCartItemsCount += ci.quantity || 1;
        activeCartValue += (ci.price || 0) * (ci.quantity || 1);
      }
    }

    // ── Storefront Funnel, Devices, Referrers & Search Intelligence ────────
    const uniqueSessions = new Set<string>();
    let pageViews = 0;
    let productViews = 0;
    let searches = 0;
    let addToCartEvents = 0;
    let wishlistAdds = 0;
    let beginCheckoutEvents = 0;
    let studioEngagements = 0;

    const deviceSessions = new Map<string, Set<string>>();
    const deviceEvents = new Map<string, number>();
    const referrerCounts = new Map<string, number>();
    const searchMap = new Map<string, { count: number; totalResults: number; zeroHits: number }>();
    const viewProductCounts = new Map<string, { name: string; slug: string; views: number }>();

    for (const ev of analyticsEvents) {
      if (ev.sessionId) uniqueSessions.add(ev.sessionId);

      const dev = ev.deviceType || "desktop";
      deviceEvents.set(dev, (deviceEvents.get(dev) || 0) + 1);
      if (!deviceSessions.has(dev)) deviceSessions.set(dev, new Set());
      if (ev.sessionId) deviceSessions.get(dev)!.add(ev.sessionId);

      if (ev.eventType === "PAGE_VIEW") {
        pageViews += 1;
        const host = ev.referrerHost || "Direct / Bookmark";
        referrerCounts.set(host, (referrerCounts.get(host) || 0) + 1);
      } else if (ev.eventType === "PRODUCT_VIEW") {
        productViews += 1;
        if (ev.productId) {
          const pv = viewProductCounts.get(ev.productId) || {
            name: ev.productName || ev.productSlug || "Product",
            slug: ev.productSlug || "",
            views: 0,
          };
          pv.views += 1;
          viewProductCounts.set(ev.productId, pv);
        }
      } else if (ev.eventType === "SEARCH") {
        searches += 1;
        if (ev.searchQuery) {
          const q = ev.searchQuery.trim().toLowerCase();
          const sEntry = searchMap.get(q) || { count: 0, totalResults: 0, zeroHits: 0 };
          sEntry.count += 1;
          sEntry.totalResults += ev.resultCount ?? 0;
          if (ev.resultCount === 0) sEntry.zeroHits += 1;
          searchMap.set(q, sEntry);
        }
      } else if (ev.eventType === "ADD_TO_CART") {
        addToCartEvents += 1;
      } else if (ev.eventType === "WISHLIST_ADD") {
        wishlistAdds += 1;
      } else if (ev.eventType === "BEGIN_CHECKOUT") {
        beginCheckoutEvents += 1;
      } else if (ev.eventType === "STUDIO_ENGAGE") {
        studioEngagements += 1;
      }
    }

    const totalDeviceEvents = Array.from(deviceEvents.values()).reduce((s, v) => s + v, 0);
    const deviceBreakdown = Array.from(deviceEvents.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([device, events]) => ({
        device,
        events,
        sessions: deviceSessions.get(device)?.size || 0,
        pct: totalDeviceEvents > 0 ? Math.round((events / totalDeviceEvents) * 100) : 0,
      }));

    const totalReferrerVisits = Array.from(referrerCounts.values()).reduce((s, v) => s + v, 0);
    const trafficSources = Array.from(referrerCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([source, visits]) => ({
        source,
        visits,
        pct: totalReferrerVisits > 0 ? Math.round((visits / totalReferrerVisits) * 100) : 0,
      }));

    const topSearches = Array.from(searchMap.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 8)
      .map(([query, info]) => ({
        query,
        count: info.count,
        avgResults: Math.round(info.totalResults / Math.max(1, info.count)),
      }));

    const zeroResultSearches = Array.from(searchMap.entries())
      .filter(([, info]) => info.zeroHits > 0)
      .sort((a, b) => b[1].zeroHits - a[1].zeroHits)
      .slice(0, 8)
      .map(([query, info]) => ({
        query,
        count: info.zeroHits,
      }));

    const funnel = {
      pageViews,
      uniqueVisitors: uniqueSessions.size,
      productViews,
      searches,
      addToCart: addToCartEvents,
      wishlistAdds,
      beginCheckout: beginCheckoutEvents,
      studioEngagements,
      completedOrders: rangeNonCancelled.length,
      viewToCartPct:
        productViews > 0 ? Math.min(100, Math.round((addToCartEvents / productViews) * 100)) : 0,
      cartToCheckoutPct:
        addToCartEvents > 0
          ? Math.min(100, Math.round((beginCheckoutEvents / addToCartEvents) * 100))
          : 0,
      checkoutToOrderPct:
        beginCheckoutEvents > 0
          ? Math.min(100, Math.round((rangeNonCancelled.length / beginCheckoutEvents) * 100))
          : 0,
      visitToOrderPct:
        uniqueSessions.size > 0
          ? Number(((rangeNonCancelled.length / uniqueSessions.size) * 100).toFixed(1))
          : 0,
    };

    // ── Auth Prompt Outcomes ───────────────────────────────────────────────
    const promptAggMap = new Map<
      string,
      { trigger: string; prompted: number; completed: number; abandoned: number }
    >();
    for (const row of authPromptRows) {
      const entry = promptAggMap.get(row.trigger) || {
        trigger: row.trigger,
        prompted: 0,
        completed: 0,
        abandoned: 0,
      };
      if (row.outcome === "prompted") entry.prompted += row._count._all;
      else if (row.outcome === "completed") entry.completed += row._count._all;
      else if (row.outcome === "abandoned") entry.abandoned += row._count._all;
      promptAggMap.set(row.trigger, entry);
    }
    const authPromptInsights = Array.from(promptAggMap.values());

    // ── Wishlist Products & Conversion Gaps ────────────────────────────────
    const wishlistedProductIds = wishlistGroups.map((g) => g.productId);
    const interestedProductIds = Array.from(
      new Set([...wishlistedProductIds, ...Array.from(viewProductCounts.keys())])
    );
    const interestedProducts =
      interestedProductIds.length > 0
        ? await prisma.product.findMany({
            where: { id: { in: interestedProductIds } },
            select: {
              id: true,
              name: true,
              slug: true,
              price: true,
              variants: { select: { stock: true } },
            },
          })
        : [];
    const interestedProductById = new Map(interestedProducts.map((p) => [p.id, p]));

    const topWishlistedProducts = wishlistGroups
      .map((g) => {
        const prod = interestedProductById.get(g.productId);
        return prod
          ? {
              id: prod.id,
              name: prod.name,
              slug: prod.slug,
              price: prod.price,
              wishlistCount: g._count.productId,
              stock: prod.variants.reduce((s, v) => s + v.stock, 0),
            }
          : null;
      })
      .filter(Boolean);

    const conversionGaps = interestedProductIds
      .map((id) => {
        const prod = interestedProductById.get(id);
        if (!prod) return null;
        const views = viewProductCounts.get(id)?.views || 0;
        const wishlists =
          wishlistGroups.find((g) => g.productId === id)?._count.productId || 0;
        const sold = productSalesMap.get(id)?.sold || 0;
        const stock = prod.variants.reduce((s, v) => s + v.stock, 0);
        if ((views < 3 && wishlists < 1) || sold > 1) return null;
        return {
          id: prod.id,
          name: prod.name,
          slug: prod.slug,
          views,
          wishlists,
          sold,
          stock,
          price: prod.price,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.views + b.wishlists * 3 - (a.views + a.wishlists * 3))
      .slice(0, 6);

    // ── Automated Actionable Business Recommendations ──────────────────────
    const recommendations: Array<{
      priority: "high" | "medium" | "good";
      category: string;
      title: string;
      detail: string;
      actionHref: string;
      actionLabel: string;
    }> = [];

    const urgentLowStock = lowStockRisks.find((r) => r.soldInPeriod > 0 || r.stock <= 5);
    if (urgentLowStock) {
      recommendations.push({
        priority: "high",
        category: "Inventory",
        title: `Restock ${urgentLowStock.productName} (${urgentLowStock.colorName} / ${urgentLowStock.size})`,
        detail: `Only ${urgentLowStock.stock} unit(s) left (${urgentLowStock.soldInPeriod} sold in this window).`,
        actionHref: "/admin/inventory",
        actionLabel: "Open Inventory",
      });
    }

    if (zeroResultSearches.length > 0) {
      recommendations.push({
        priority: "high",
        category: "Catalog Demand",
        title: `Unmet search demand for "${zeroResultSearches[0].query}"`,
        detail: `Customers searched this term ${zeroResultSearches[0].count} time(s) with 0 matching products.`,
        actionHref: "/admin/products/new",
        actionLabel: "Add Product",
      });
    }

    if (activeCartRows.length > 0 && activeCartValue > 0) {
      recommendations.push({
        priority: "medium",
        category: "Revenue Recovery",
        title: `${activeCartRows.length} active cart(s) holding ₹${Math.round(activeCartValue).toLocaleString("en-IN")}`,
        detail: `${activeCartItemsCount} item(s) waiting in customer bags. Run a targeted coupon or CRM nudge.`,
        actionHref: "/admin/coupons",
        actionLabel: "Manage Coupons",
      });
    }

    if (pendingDispatchCount > 0) {
      recommendations.push({
        priority: "medium",
        category: "Fulfillment",
        title: `${pendingDispatchCount} order(s) awaiting production or dispatch`,
        detail: "Fast dispatch preserves District19's 7–10 day SLA and boosts repeat buying.",
        actionHref: "/admin/orders",
        actionLabel: "Process Orders",
      });
    }

    if (dueFollowUpsCount > 0 || pendingFeedbackCount > 0) {
      recommendations.push({
        priority: "medium",
        category: "CRM & Trust",
        title: `${dueFollowUpsCount} follow-up(s) due & ${pendingFeedbackCount} feedback awaiting review`,
        detail: "Approving authentic reviews and following up on VIPs directly improves conversion.",
        actionHref: dueFollowUpsCount > 0 ? "/admin/crm/follow-ups" : "/admin/feedback",
        actionLabel: dueFollowUpsCount > 0 ? "View Follow-ups" : "Moderate Feedback",
      });
    }

    if (conversionGaps.length > 0) {
      const gap = conversionGaps[0];
      recommendations.push({
        priority: "medium",
        category: "Merchandising",
        title: `Boost conversion on "${gap.name}"`,
        detail: `${gap.views} views and ${gap.wishlists} wishlist save(s), but ${gap.sold} sold (${gap.stock} in stock).`,
        actionHref: "/admin/products",
        actionLabel: "Review Product",
      });
    }

    if (recommendations.length === 0) {
      recommendations.push({
        priority: "good",
        category: "Store Health",
        title: "All operational and catalog metrics look healthy",
        detail: `${totalProductsCount} catalog products active, ${totalCustomersCount} customers tracked.`,
        actionHref: "/admin/products",
        actionLabel: "View Catalog",
      });
    }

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
        href: "/admin/dashboard",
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
        prevRevenue,
        revenueGrowthPct: calcGrowthPct(rangeRevenue, prevRevenue),
        totalOrders: rangeOrders.length,
        paidOrdersCount: rangeNonCancelled.length,
        prevOrders: prevOrders.length,
        ordersGrowthPct: calcGrowthPct(rangeNonCancelled.length, prevNonCancelled.length),
        allTimeRevenue,
        allTimeOrders,
        averageOrderValue,
        prevAov,
        aovGrowthPct: calcGrowthPct(averageOrderValue, prevAov),
        grossSubtotal,
        totalDiscountGiven,
        totalShippingCollected,
        freeShippingOrderSharePct,
        cancelledOrdersCount,
        cancellationRatePct,
        totalCustomers: totalCustomersCount,
        totalProducts: totalProductsCount,
        lowStockCount: lowStockVariants.length,
        pendingDispatchCount,
        abandonedAfterLoginPromptCount,
        pendingFeedbackCount,
        priceCheckProductsCount,
        dueFollowUpsCount,
        openFollowUpsCount,
        activeCartCount: activeCartRows.length,
        activeCartValue: Math.round(activeCartValue),
        activeCartItemsCount,
        avgRating,
        totalReviewsCount,
        totalUnitsSold,
        peakHourIst,
      },
      lowStockVariants,
      lowStockRisks,
      recentOrders,
      categoryStats,
      revenueTimeline,
      hourlyOrderPattern: hourlyBuckets,
      weekdayPattern: Array.from(weekdayMap.values()),
      topProducts,
      topWishlistedProducts,
      conversionGaps,
      sizeDistribution,
      colorDistribution,
      gsmDistribution,
      customStudioVsReady,
      geoStats,
      customerInsights,
      feedbackPulse: {
        avgRating,
        totalApproved: totalReviewsCount,
        pendingCount: pendingFeedbackCount,
        breakdown: ratingBreakdown,
      },
      couponStats,
      couponOrdersPct,
      paymentHealth,
      orderStatusBreakdown,
      paymentBreakdown,
      funnel,
      deviceBreakdown,
      trafficSources,
      searchInsights: {
        totalSearches: searches,
        uniqueQueries: searchMap.size,
        zeroResultCount: zeroResultSearches.reduce((s, z) => s + z.count, 0),
        topSearches,
        zeroResultSearches,
      },
      authPromptInsights,
      recommendations,
      liveActivity,
    });
  } catch (error) {
    console.error("Admin analytics error:", error);
    return NextResponse.json({ message: "Failed to fetch analytics" }, { status: 500 });
  }
}
