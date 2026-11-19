import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireStaff } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const auth = await requireStaff(req);
    if (auth.errorResponse) return auth.errorResponse;

    const totalOrdersCount = await prisma.order.count();
    const orders = await prisma.order.findMany({
      include: {
        items: true,
        payment: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // Sum revenue from all orders
    const totalRevenue = orders.reduce((sum, o) => sum + (o.total || 0), 0);
    const averageOrderValue = totalOrdersCount > 0 ? Math.round(totalRevenue / totalOrdersCount) : 0;
    const totalCustomersCount = await prisma.user.count({ where: { role: "CUSTOMER" } });
    const totalProductsCount = await prisma.product.count();

    // Pending dispatch orders (CONFIRMED, PRINTING, PACKED, PROCESSING)
    const pendingDispatchCount = await prisma.order.count({
      where: {
        status: { in: ["CONFIRMED", "PRINTING", "PACKED", "PROCESSING"] },
      },
    });

    // Low stock items (stock <= 15)
    const lowStockVariants = await prisma.productVariant.findMany({
      where: { stock: { lte: 15 }, isActive: true },
      include: { product: { select: { name: true, slug: true } } },
      take: 10,
    });

    // Recent 5 orders with items and payment
    const recentOrders = await prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        payment: true,
      },
    });

    // Sales by category from real order items
    const categories = await prisma.category.findMany({
      include: {
        products: {
          include: {
            variants: {
              include: { orderItems: true },
            },
          },
        },
      },
    });

    const categoryStats = categories.map((cat) => {
      let catSales = 0;
      let catUnits = 0;
      for (const p of cat.products) {
        for (const v of p.variants) {
          for (const oi of v.orderItems) {
            catSales += oi.total || 0;
            catUnits += oi.quantity || 0;
          }
        }
      }
      const pct = totalRevenue > 0 ? Math.round((catSales / totalRevenue) * 100) : 0;
      return {
        name: cat.name,
        slug: cat.slug,
        sales: catSales,
        units: catUnits,
        pct,
      };
    });

    // Revenue timeline for past 7 days (real orders grouped by day)
    const now = new Date();
    const revenueTimeline: Array<{ day: string; date: string; revenue: number; orders: number }> = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0);
      const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
      const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
      const dateStr = d.toISOString().split("T")[0];

      const dayOrders = orders.filter((o) => {
        const orderDate = new Date(o.createdAt);
        return orderDate >= dayStart && orderDate <= dayEnd;
      });

      const dayRev = dayOrders.reduce((sum, o) => sum + (o.total || 0), 0);
      revenueTimeline.push({
        day: dayName,
        date: dateStr,
        revenue: dayRev,
        orders: dayOrders.length,
      });
    }

    // Top products by units & sales from real order items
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

    for (const order of orders) {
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
          velocity: "Normal",
          image: item.imageUrl || undefined,
        };
        existing.revenue += item.total || 0;
        existing.sold += item.quantity || 1;
        productSalesMap.set(key, existing);
      }
    }

    // Enrich top products with DB variant stock info if productId exists
    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    for (const p of topProducts) {
      if (p.id) {
        const productData = await prisma.product.findUnique({
          where: { id: p.id },
          include: {
            variants: { select: { stock: true } },
            images: { take: 1, orderBy: { sortOrder: "asc" } },
          },
        });
        if (productData) {
          p.stock = productData.variants.reduce((sum, v) => sum + v.stock, 0);
          if (productData.images.length > 0 && !p.image) {
            p.image = productData.images[0].url;
          }
          if (p.stock <= 10) {
            p.velocity = "Low Stock Alert";
          } else if (p.sold >= 20) {
            p.velocity = "High Velocity";
          } else {
            p.velocity = "Steady";
          }
        }
      }
    }

    // Real order status breakdown
    const statusCounts: Record<string, number> = {};
    for (const o of orders) {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    }
    const orderStatusBreakdown = Object.entries(statusCounts).map(([status, count]) => ({
      status,
      count,
      pct: totalOrdersCount > 0 ? Math.round((count / totalOrdersCount) * 100) : 0,
    }));

    // Real payment provider breakdown
    const paymentCounts: Record<string, { count: number; total: number }> = {};
    for (const o of orders) {
      const provider = o.payment?.paymentProvider || (o.payment ? "Card / UPI" : "Pending");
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
      pct: totalRevenue > 0 ? Math.round((info.total / totalRevenue) * 100) : 0,
    }));

    return NextResponse.json({
      metrics: {
        totalRevenue,
        totalOrders: totalOrdersCount,
        averageOrderValue,
        totalCustomers: totalCustomersCount,
        totalProducts: totalProductsCount,
        lowStockCount: lowStockVariants.length,
        pendingDispatchCount,
      },
      lowStockVariants,
      recentOrders,
      categoryStats,
      revenueTimeline,
      topProducts,
      orderStatusBreakdown,
      paymentBreakdown,
    });
  } catch (error) {
    console.error("Admin analytics error:", error);
    return NextResponse.json({ message: "Failed to fetch analytics" }, { status: 500 });
  }
}
