"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { RefreshCw, Download } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useAdminAuth } from "@/lib/store/admin-auth-context";
import {
  AdminPageHeader,
  AdminCard,
  AdminStatCard,
  AdminButton,
  AdminBadge,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";

type DashboardRange = "today" | "7d" | "30d" | "90d";

function parseOrderState(shippingAddress: unknown): string {
  if (!shippingAddress) return "—";
  if (typeof shippingAddress === "string") {
    try {
      const parsed = JSON.parse(shippingAddress);
      return parsed?.state || "—";
    } catch {
      return "—";
    }
  }
  if (typeof shippingAddress === "object" && shippingAddress !== null) {
    return (shippingAddress as any).state || "—";
  }
  return "—";
}

function statusBadgeTone(status: string): "success" | "warning" | "danger" | "info" | "neutral" {
  const s = status.toUpperCase();
  if (s === "DELIVERED" || s === "COMPLETED") return "success";
  if (s === "CANCELLED" || s === "REFUNDED" || s === "FAILED") return "danger";
  if (s === "SHIPPED" || s === "OUT_FOR_DELIVERY") return "info";
  if (s === "PENDING" || s === "PROCESSING" || s === "PACKED" || s === "PRINTING") return "warning";
  return "neutral";
}

export default function AdminDashboardPage() {
  const { adminUser } = useAdminAuth();
  const isAdminRole = adminUser?.role === "ADMIN";
  const [data, setData] = useState<any>(null);
  const [catalogData, setCatalogData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState<DashboardRange>("30d");

  const fetchDashboardData = useCallback(
    (range: DashboardRange = timeRange, silent = false) => {
      if (!silent) setIsRefreshing(true);
      if (isAdminRole) {
        fetch(`/api/admin/analytics?range=${range}`, { cache: "no-store" })
          .then((res) => {
            if (!res.ok) throw new Error("Failed to load analytics");
            return res.json();
          })
          .then((d) => setData(d))
          .catch((err) => console.error("Admin dashboard fetch error:", err))
          .finally(() => {
            setLoading(false);
            setIsRefreshing(false);
          });
      } else {
        fetch("/api/admin/dashboard", { cache: "no-store" })
          .then((res) => {
            if (!res.ok) throw new Error("Failed to load catalog metrics");
            return res.json();
          })
          .then((d) => setCatalogData(d))
          .catch((err) => console.error("Manager dashboard fetch error:", err))
          .finally(() => {
            setLoading(false);
            setIsRefreshing(false);
          });
      }
    },
    [timeRange, isAdminRole]
  );

  useEffect(() => {
    if (adminUser) {
      fetchDashboardData(timeRange);
    }
  }, [adminUser, timeRange, fetchDashboardData]);

  const handleExportReport = () => {
    const orders: Array<any> = data?.recentOrders || [];
    const lines = [
      "orderNumber,customer,state,total,status,createdAt",
      ...orders.map((o) =>
        [
          o.orderNumber,
          `"${String(o.guestName || o.user?.name || "Customer").replace(/"/g, '""')}"`,
          `"${String(o.shippingState || parseOrderState(o.shippingAddress)).replace(/"/g, '""')}"`,
          o.total ?? 0,
          o.status,
          o.createdAt,
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `district19-dashboard-${timeRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="py-24 flex items-center justify-center gap-2 text-sm text-[var(--admin-text-muted)]">
        <RefreshCw className="w-4 h-4 animate-spin text-[var(--admin-accent)]" />
        <span>Loading dashboard...</span>
      </div>
    );
  }

  if (!isAdminRole) {
    const cm = catalogData?.catalogMetrics || {
      totalProducts: 0,
      activeProducts: 0,
      totalVariants: 0,
      lowStockVariants: 0,
      outOfStockVariants: 0,
      priceCheckProductsCount: 0,
      categoriesCount: 0,
    };
    const lowStockList: Array<any> = catalogData?.lowStockList || [];
    const recentProducts: Array<any> = catalogData?.recentProducts || [];

    return (
      <div className="space-y-6">
        <AdminPageHeader
          title="Catalog dashboard"
          actions={
            <>
              <AdminButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fetchDashboardData(timeRange)}
                isLoading={isRefreshing}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </AdminButton>
              <Link href="/admin/products/new">
                <AdminButton type="button" variant="primary">
                  Add product
                </AdminButton>
              </Link>
            </>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <AdminStatCard
            label="Active products"
            value={cm.activeProducts ?? 0}
            hint={`${cm.totalProducts ?? 0} total · ${cm.categoriesCount ?? 0} categories`}
          />
          <AdminStatCard
            label="Total variants"
            value={cm.totalVariants ?? 0}
            hint="Tracked size/color SKUs"
          />
          <AdminStatCard
            label="Low stock"
            value={cm.lowStockVariants ?? 0}
            hint={`${cm.outOfStockVariants ?? 0} out of stock`}
          />
          <AdminStatCard
            label="Price check"
            value={cm.priceCheckProductsCount ?? 0}
            hint="Items missing price"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <AdminCard title="Low stock variants" noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className={adminThClass}>Product</th>
                    <th className={adminThClass}>Variant</th>
                    <th className={`${adminThClass} text-right`}>Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStockList.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-sm text-[var(--admin-text-muted)]">
                        All variants healthy in stock.
                      </td>
                    </tr>
                  ) : (
                    lowStockList.map((v) => (
                      <tr key={v.id} className="hover:bg-[var(--admin-surface-2)]">
                        <td className={`${adminTdClass} font-medium`}>
                          <Link href="/admin/inventory" className="hover:underline">
                            {v.product?.name || "Product"}
                          </Link>
                        </td>
                        <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>
                          {v.color} / {v.size}
                        </td>
                        <td className={`${adminTdClass} text-right tabular-nums`}>
                          <AdminBadge tone={v.stock <= 0 ? "danger" : "warning"}>
                            {v.stock}
                          </AdminBadge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </AdminCard>

          <AdminCard title="Recent catalog updates" noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className={adminThClass}>Product</th>
                    <th className={adminThClass}>Category</th>
                    <th className={`${adminThClass} text-right`}>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {recentProducts.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-sm text-[var(--admin-text-muted)]">
                        No catalog items yet.
                      </td>
                    </tr>
                  ) : (
                    recentProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-[var(--admin-surface-2)]">
                        <td className={`${adminTdClass} font-medium`}>
                          <Link href="/admin/products" className="hover:underline">
                            {p.name}
                          </Link>
                        </td>
                        <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>
                          {p.category}
                        </td>
                        <td className={`${adminTdClass} text-right tabular-nums`}>
                          {formatCurrency(p.price ?? 0)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </AdminCard>
        </div>
      </div>
    );
  }

  const metrics = data?.metrics || {
    totalRevenue: 0,
    totalOrders: 0,
    totalCustomers: 0,
    lowStockCount: 0,
    pendingDispatchCount: 0,
    pendingFeedbackCount: 0,
    priceCheckProductsCount: 0,
    dueFollowUpsCount: 0,
  };

  const revenueTimeline: Array<{ day: string; date: string; revenue: number; orders: number }> =
    data?.revenueTimeline || [];
  const maxRev = Math.max(...revenueTimeline.map((r) => r.revenue), 100);
  const recentOrders: Array<any> = data?.recentOrders || [];

  const rangeLabel =
    timeRange === "today"
      ? "today"
      : timeRange === "7d"
        ? "7 days"
        : timeRange === "30d"
          ? "30 days"
          : "90 days";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Dashboard"
        actions={
          <>
            <div className="inline-flex rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5">
              {(["today", "7d", "30d", "90d"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setTimeRange(r)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    timeRange === r
                      ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]"
                      : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  }`}
                >
                  {r === "today" ? "Today" : r}
                </button>
              ))}
            </div>
            <AdminButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => fetchDashboardData(timeRange)}
              isLoading={isRefreshing}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </AdminButton>
            <AdminButton type="button" variant="primary" onClick={handleExportReport}>
              <Download className="w-4 h-4" />
              Export report
            </AdminButton>
          </>
        }
      />

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          label={`Revenue, ${rangeLabel}`}
          value={formatCurrency(metrics.totalRevenue || 0)}
          hint={`All-time: ${formatCurrency(metrics.allTimeRevenue || 0)}`}
        />
        <AdminStatCard
          label="Orders"
          value={metrics.totalOrders ?? 0}
          hint={`${metrics.pendingDispatchCount ?? 0} to ship`}
        />
        <AdminStatCard
          label="Customers"
          value={metrics.totalCustomers ?? 0}
          hint={`${metrics.totalProducts ?? 0} catalog products`}
        />
        <AdminStatCard
          label="Low stock"
          value={metrics.lowStockCount ?? 0}
          hint="Variants under 15"
        />
      </div>

      {/* Main Chart + Needs Attention */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <AdminCard title={`Sales (${rangeLabel})`} className="lg:col-span-8 flex flex-col">
          {revenueTimeline.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-[var(--admin-text-muted)]">
              No revenue recorded in this period.
            </div>
          ) : (
            <div className="h-60 pt-4 flex items-end gap-2.5 sm:gap-4">
              {revenueTimeline.map((pt) => {
                const heightPct = Math.max(8, Math.round(((pt.revenue || 0) / maxRev) * 100));
                return (
                  <div
                    key={pt.date}
                    className="flex-1 h-full flex flex-col items-center justify-end gap-2 group"
                    title={`${pt.day}: ${formatCurrency(pt.revenue)} (${pt.orders} orders)`}
                  >
                    <span className="text-[11px] font-medium text-[var(--admin-text-subtle)] opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                      {formatCurrency(pt.revenue)}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        className="w-full rounded-t-md bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-xs text-[var(--admin-text-muted)] truncate max-w-full">
                      {pt.day}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </AdminCard>

        <AdminCard title="Needs attention" className="lg:col-span-4" noPadding>
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={adminThClass}>Task</th>
                <th className={`${adminThClass} text-right`}>Count</th>
              </tr>
            </thead>
            <tbody>
              <tr className="hover:bg-[var(--admin-surface-2)] transition-colors">
                <td className={adminTdClass}>
                  <Link href="/admin/orders" className="hover:text-[var(--admin-accent-text)] font-medium">
                    Orders to ship
                  </Link>
                </td>
                <td className={`${adminTdClass} text-right tabular-nums`}>
                  {metrics.pendingDispatchCount ?? 0}
                </td>
              </tr>
              <tr className="hover:bg-[var(--admin-surface-2)] transition-colors">
                <td className={adminTdClass}>
                  <Link href="/admin/crm/follow-ups" className="hover:text-[var(--admin-accent-text)] font-medium">
                    Follow-ups due today
                  </Link>
                </td>
                <td className={`${adminTdClass} text-right tabular-nums`}>
                  {metrics.dueFollowUpsCount ?? 0}
                </td>
              </tr>
              <tr className="hover:bg-[var(--admin-surface-2)] transition-colors">
                <td className={adminTdClass}>
                  <Link href="/admin/feedback" className="hover:text-[var(--admin-accent-text)] font-medium">
                    Unanswered feedback
                  </Link>
                </td>
                <td className={`${adminTdClass} text-right tabular-nums`}>
                  {metrics.pendingFeedbackCount ?? 0}
                </td>
              </tr>
              <tr className="hover:bg-[var(--admin-surface-2)] transition-colors">
                <td className={`${adminTdClass} border-b-0`}>
                  <Link href="/admin/products" className="hover:text-[var(--admin-accent-text)] font-medium">
                    Products to price check
                  </Link>
                </td>
                <td className={`${adminTdClass} border-b-0 text-right tabular-nums`}>
                  {metrics.priceCheckProductsCount ?? 0}
                </td>
              </tr>
            </tbody>
          </table>
        </AdminCard>
      </div>

      {/* Recent Orders */}
      <AdminCard
        title="Recent orders"
        noPadding
        actions={
          <Link
            href="/admin/orders"
            className="text-xs font-medium text-[var(--admin-accent-text)] hover:underline"
          >
            View all orders
          </Link>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={adminThClass}>Order</th>
                <th className={adminThClass}>Customer</th>
                <th className={adminThClass}>State</th>
                <th className={adminThClass}>Total</th>
                <th className={adminThClass}>Status</th>
                <th className={`${adminThClass} text-right`}>Date</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-[var(--admin-text-muted)]"
                  >
                    No recent orders found.
                  </td>
                </tr>
              ) : (
                recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-[var(--admin-surface-2)] transition-colors">
                    <td className={`${adminTdClass} font-medium`}>
                      <Link
                        href={`/admin/orders?search=${encodeURIComponent(o.orderNumber)}`}
                        className="hover:underline"
                      >
                        #{o.orderNumber}
                      </Link>
                    </td>
                    <td className={adminTdClass}>
                      {o.guestName || o.user?.name || "Customer"}
                    </td>
                    <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>
                      {o.shippingState || parseOrderState(o.shippingAddress)}
                    </td>
                    <td className={`${adminTdClass} tabular-nums font-medium`}>
                      {formatCurrency(o.total ?? 0)}
                    </td>
                    <td className={adminTdClass}>
                      <AdminBadge tone={statusBadgeTone(o.status || "")}>
                        {o.status}
                      </AdminBadge>
                    </td>
                    <td className={`${adminTdClass} text-right text-[var(--admin-text-muted)]`}>
                      {formatDate(o.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  );
}
