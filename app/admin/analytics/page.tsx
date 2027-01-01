"use client";

import React, { useState, useEffect, useCallback } from "react";
import { RefreshCw } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import {
  AdminPageHeader,
  AdminCard,
  AdminStatCard,
  AdminButton,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";

type RangeOption = "today" | "7d" | "30d" | "90d";

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState<RangeOption>("30d");

  const loadAnalytics = useCallback((range: RangeOption, silent = false) => {
    if (!silent) setIsRefreshing(true);
    fetch(`/api/admin/analytics?range=${range}`, { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load analytics");
        return res.json();
      })
      .then((d) => setData(d))
      .catch((err) => console.error("Analytics fetch error:", err))
      .finally(() => {
        setLoading(false);
        setIsRefreshing(false);
      });
  }, []);

  useEffect(() => {
    loadAnalytics(timeRange);
  }, [timeRange, loadAnalytics]);

  const metrics = data?.metrics || {};
  const topProducts: Array<{
    id: string;
    name: string;
    sku?: string;
    sold: number;
    revenue: number;
    stock?: number;
  }> = data?.topProducts || [];
  const categoryStats: Array<{ name: string; sales: number; units: number; pct: number }> =
    data?.categoryStats || [];

  const rangeLabel =
    timeRange === "today"
      ? "today"
      : timeRange === "7d"
        ? "last 7 days"
        : timeRange === "30d"
          ? "last 30 days"
          : "last 90 days";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Analytics"
        subtitle={`Financial and catalog performance (${rangeLabel})`}
        actions={
          <>
            <AdminButton
              type="button"
              variant="secondary"
              size="sm"
              isLoading={isRefreshing}
              onClick={() => loadAnalytics(timeRange)}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </AdminButton>
            <div className="inline-flex rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5">
              {(["today", "7d", "30d", "90d"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTimeRange(t)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    timeRange === t
                      ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]"
                      : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  }`}
                >
                  {t === "today" ? "Today" : t === "7d" ? "7 days" : t === "30d" ? "30 days" : "90 days"}
                </button>
              ))}
            </div>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          label={`Revenue (${rangeLabel})`}
          value={loading ? "..." : formatCurrency(metrics.totalRevenue ?? 0)}
          hint={`All-time: ${formatCurrency(metrics.allTimeRevenue ?? 0)}`}
        />
        <AdminStatCard
          label="Average order value"
          value={loading ? "..." : formatCurrency(metrics.averageOrderValue ?? 0)}
          hint={`${metrics.totalOrders ?? 0} orders`}
        />
        <AdminStatCard
          label="Customers"
          value={loading ? "..." : metrics.totalCustomers ?? 0}
          hint={`${metrics.totalProducts ?? 0} products`}
        />
        <AdminStatCard
          label="Low stock SKUs"
          value={loading ? "..." : metrics.lowStockCount ?? 0}
          hint="Variants ≤ 15 units"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AdminCard title="Revenue by category">
          {categoryStats.length === 0 ? (
            <p className="text-sm text-[var(--admin-text-muted)]">No category sales in this period.</p>
          ) : (
            <div className="space-y-3">
              {categoryStats.map((cat) => (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[var(--admin-text)]">{cat.name}</span>
                    <span className="text-[var(--admin-text-muted)] tabular-nums">
                      {formatCurrency(cat.sales)} ({cat.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--admin-surface-2)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--admin-accent)]"
                      style={{ width: `${Math.max(4, cat.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </AdminCard>

        <AdminCard title="Top products by revenue" noPadding>
          {topProducts.length === 0 ? (
            <div className="p-6 text-sm text-[var(--admin-text-muted)]">
              No product sales recorded in this period.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={adminThClass}>Product</th>
                  <th className={adminThClass}>Units</th>
                  <th className={`${adminThClass} text-right`}>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((p) => (
                  <tr key={p.id || p.name} className="hover:bg-[var(--admin-surface-2)]">
                    <td className={`${adminTdClass} font-medium`}>{p.name}</td>
                    <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>{p.sold ?? 0}</td>
                    <td className={`${adminTdClass} text-right font-semibold tabular-nums`}>
                      {formatCurrency(p.revenue ?? 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
