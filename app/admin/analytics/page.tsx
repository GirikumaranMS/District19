"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  RefreshCw,
  Download,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Star,
  TrendingUp,
  Search,
  ShoppingBag,
  Sparkles,
  Users,
  MapPin,
  TicketPercent,
  CreditCard,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import {
  AdminPageHeader,
  AdminCard,
  AdminStatCard,
  AdminButton,
  AdminBadge,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";

type RangeOption = "today" | "7d" | "30d" | "90d";
type AnalyticsTab =
  | "all"
  | "sales"
  | "funnel"
  | "catalog"
  | "customers"
  | "payments";

const TABS: Array<{ id: AnalyticsTab; label: string }> = [
  { id: "all", label: "All Insights" },
  { id: "sales", label: "Sales & Timing" },
  { id: "funnel", label: "Funnel & Search" },
  { id: "catalog", label: "Catalog & Sizes" },
  { id: "customers", label: "Customers & Geo" },
  { id: "payments", label: "Coupons & Payments" },
];

function formatDeltaHint(delta: number | null | undefined, fallback: string): string {
  if (delta === null || delta === undefined) return fallback;
  const prefix = delta > 0 ? "+" : "";
  return `${prefix}${delta}% vs prior period · ${fallback}`;
}

function DeltaPill({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) return null;
  const positive = value > 0;
  const neutral = value === 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${
        neutral
          ? "text-[var(--admin-text-muted)]"
          : positive
            ? "text-emerald-400"
            : "text-red-400"
      }`}
    >
      {!neutral &&
        (positive ? (
          <ArrowUpRight className="w-3.5 h-3.5" />
        ) : (
          <ArrowDownRight className="w-3.5 h-3.5" />
        ))}
      {positive ? `+${value}%` : `${value}%`}
    </span>
  );
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<RangeOption>("30d");
  const [activeTab, setActiveTab] = useState<AnalyticsTab>("all");

  const loadAnalytics = useCallback((range: RangeOption, silent = false) => {
    if (!silent) setIsRefreshing(true);
    setError(null);
    fetch(`/api/admin/analytics?range=${range}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const errBody = await res.json().catch(() => null);
          throw new Error(errBody?.message || `Analytics returned HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((d) => setData(d))
      .catch((err) => {
        console.error("Analytics fetch error:", err);
        setError(err instanceof Error ? err.message : "Unable to load analytics data.");
      })
      .finally(() => {
        setLoading(false);
        setIsRefreshing(false);
      });
  }, []);

  useEffect(() => {
    loadAnalytics(timeRange);
  }, [timeRange, loadAnalytics]);

  const metrics = data?.metrics || {};
  const revenueTimeline: Array<{ day: string; date: string; revenue: number; orders: number }> =
    data?.revenueTimeline || [];
  const hourlyOrderPattern: Array<{ hour: number; label: string; orders: number; revenue: number }> =
    data?.hourlyOrderPattern || [];
  const weekdayPattern: Array<{ day: string; orders: number; revenue: number }> =
    data?.weekdayPattern || [];
  const topProducts: Array<{
    id: string;
    name: string;
    sku?: string;
    sold: number;
    revenue: number;
    stock?: number;
    velocity?: string;
  }> = data?.topProducts || [];
  const categoryStats: Array<{ name: string; sales: number; units: number; pct: number }> =
    data?.categoryStats || [];
  const sizeDistribution: Array<{ size: string; units: number; revenue: number; pct: number }> =
    data?.sizeDistribution || [];
  const colorDistribution: Array<{ color: string; units: number; revenue: number; pct: number }> =
    data?.colorDistribution || [];
  const gsmDistribution: Array<{ gsm: string; units: number; revenue: number; pct: number }> =
    data?.gsmDistribution || [];
  const customVsReady = data?.customStudioVsReady || {
    customOrders: 0,
    customUnits: 0,
    customRevenue: 0,
    readyOrders: 0,
    readyUnits: 0,
    readyRevenue: 0,
    customSharePct: 0,
    topPlacements: [],
  };
  const lowStockRisks: Array<{
    id: string;
    sku: string;
    productName: string;
    colorName: string;
    size: string;
    stock: number;
    soldInPeriod: number;
    daysLeftEstimate: number | null;
  }> = data?.lowStockRisks || [];
  const topWishlistedProducts: Array<{
    id: string;
    name: string;
    slug: string;
    price: number;
    wishlistCount: number;
    stock: number;
  }> = data?.topWishlistedProducts || [];
  const conversionGaps: Array<{
    id: string;
    name: string;
    slug: string;
    views: number;
    wishlists: number;
    sold: number;
    stock: number;
    price: number;
  }> = data?.conversionGaps || [];
  const geoStats = data?.geoStats || { topStates: [], topCities: [], shippingRules: [] };
  const customerInsights = data?.customerInsights || {
    newCustomersInRange: 0,
    repeatBuyersInRange: 0,
    newBuyersInRange: 0,
    repeatRevenuePct: 0,
    guestOrdersCount: 0,
    registeredOrdersCount: 0,
    guestOrdersPct: 0,
    segments: { NEW: 0, REPEAT: 0, VIP: 0, INACTIVE: 0 },
    marketingOptInCount: 0,
    marketingOptInRatePct: 0,
  };
  const feedbackPulse = data?.feedbackPulse || {
    avgRating: 0,
    totalApproved: 0,
    pendingCount: 0,
    breakdown: [],
  };
  const couponStats: Array<{
    code: string;
    discountType: string;
    discountValue: number;
    ordersUsed: number;
    discountGiven: number;
    revenueGenerated: number;
    totalUsageCount: number;
    usageLimit: number | null;
    isActive: boolean;
  }> = data?.couponStats || [];
  const paymentHealth = data?.paymentHealth || {
    completedCount: 0,
    pendingCount: 0,
    failedCount: 0,
    refundedCount: 0,
    successRatePct: 0,
  };
  const paymentBreakdown: Array<{ provider: string; count: number; total: number; pct: number }> =
    data?.paymentBreakdown || [];
  const orderStatusBreakdown: Array<{ status: string; count: number; pct: number }> =
    data?.orderStatusBreakdown || [];
  const funnel = data?.funnel || {};
  const deviceBreakdown: Array<{ device: string; events: number; sessions: number; pct: number }> =
    data?.deviceBreakdown || [];
  const trafficSources: Array<{ source: string; visits: number; pct: number }> =
    data?.trafficSources || [];
  const searchInsights = data?.searchInsights || {
    totalSearches: 0,
    uniqueQueries: 0,
    zeroResultCount: 0,
    topSearches: [],
    zeroResultSearches: [],
  };
  const authPromptInsights: Array<{
    trigger: string;
    prompted: number;
    completed: number;
    abandoned: number;
  }> = data?.authPromptInsights || [];
  const recommendations: Array<{
    priority: "high" | "medium" | "good";
    category: string;
    title: string;
    detail: string;
    actionHref: string;
    actionLabel: string;
  }> = data?.recommendations || [];

  const rangeLabel =
    timeRange === "today"
      ? "today"
      : timeRange === "7d"
        ? "last 7 days"
        : timeRange === "30d"
          ? "last 30 days"
          : "last 90 days";

  const showSection = (tab: Exclude<AnalyticsTab, "all">) =>
    activeTab === "all" || activeTab === tab;

  const maxTimelineRev = Math.max(...revenueTimeline.map((r) => r.revenue), 1);
  const maxHourOrders = Math.max(...hourlyOrderPattern.map((h) => h.orders), 1);
  const maxWeekdayRev = Math.max(...weekdayPattern.map((w) => w.revenue), 1);

  const handleExportCsv = () => {
    const lines: string[] = [
      `District19 Business Analytics Report (${rangeLabel})`,
      `Generated,${new Date().toISOString()}`,
      "",
      "SUMMARY METRICS",
      `Net Revenue,${metrics.totalRevenue ?? 0}`,
      `Previous Period Revenue,${metrics.prevRevenue ?? 0}`,
      `Gross Subtotal,${metrics.grossSubtotal ?? 0}`,
      `Discounts Given,${metrics.totalDiscountGiven ?? 0}`,
      `Shipping Collected,${metrics.totalShippingCollected ?? 0}`,
      `Paid Orders,${metrics.paidOrdersCount ?? 0}`,
      `Average Order Value,${metrics.averageOrderValue ?? 0}`,
      `Cancellation Rate %,${metrics.cancellationRatePct ?? 0}`,
      `All-time Revenue,${metrics.allTimeRevenue ?? 0}`,
      "",
      "TOP PRODUCTS",
      "Product,SKU,Units Sold,Revenue,Current Stock,Velocity",
      ...topProducts.map((p) =>
        [
          `"${String(p.name || "").replace(/"/g, '""')}"`,
          p.sku || "",
          p.sold ?? 0,
          p.revenue ?? 0,
          p.stock ?? 0,
          p.velocity || "",
        ].join(",")
      ),
      "",
      "TOP STATES",
      "State,Orders,Revenue,AOV,Shipping Fee,Share %",
      ...(geoStats.topStates || []).map((s: any) =>
        [`"${s.state}"`, s.orders, s.revenue, s.aov, s.shippingFee, `${s.pct}%`].join(",")
      ),
      "",
      "TOP SEARCHES",
      "Query,Count,Avg Results",
      ...(searchInsights.topSearches || []).map((s: any) =>
        [`"${String(s.query).replace(/"/g, '""')}"`, s.count, s.avgResults].join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `district19-analytics-${timeRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Analytics"
        subtitle={`Full-funnel revenue, conversion, merchandising, CRM, and geo intelligence (${rangeLabel})`}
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
            <AdminButton
              type="button"
              variant="secondary"
              size="sm"
              disabled={!data}
              onClick={handleExportCsv}
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </AdminButton>
            <div className="inline-flex rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-1">
              {(["today", "7d", "30d", "90d"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTimeRange(t)}
                  className={`px-3 py-1.5 rounded-[6px] text-xs font-medium transition-colors ${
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

      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-red-500/40 bg-red-500/10 px-5 py-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm text-red-400">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <AdminButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => loadAnalytics(timeRange)}
          >
            Retry
          </AdminButton>
        </div>
      )}

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          label={`Net revenue (${rangeLabel})`}
          value={loading ? "Loading..." : formatCurrency(metrics.totalRevenue ?? 0)}
          hint={
            loading
              ? "Fetching latest orders"
              : formatDeltaHint(
                  metrics.revenueGrowthPct,
                  `All-time: ${formatCurrency(metrics.allTimeRevenue ?? 0)}`
                )
          }
        />
        <AdminStatCard
          label="Average order value"
          value={loading ? "Loading..." : formatCurrency(metrics.averageOrderValue ?? 0)}
          hint={
            loading
              ? "Calculating order values"
              : formatDeltaHint(
                  metrics.aovGrowthPct,
                  `${metrics.paidOrdersCount ?? 0} paid · ${metrics.cancellationRatePct ?? 0}% cancelled`
                )
          }
        />
        <AdminStatCard
          label="Funnel conversion"
          value={loading ? "Loading..." : `${funnel.visitToOrderPct ?? 0}%`}
          hint={
            loading
              ? "Counting sessions"
              : `${funnel.uniqueVisitors ?? 0} visitors · ${metrics.activeCartCount ?? 0} active carts (${formatCurrency(
                  metrics.activeCartValue ?? 0
                )})`
          }
        />
        <AdminStatCard
          label="Ratings & stock risk"
          value={
            loading
              ? "Loading..."
              : metrics.totalReviewsCount > 0
                ? `${metrics.avgRating} ★ (${metrics.totalReviewsCount})`
                : `${metrics.lowStockCount ?? 0} low SKUs`
          }
          hint={
            loading
              ? "Checking stock & feedback"
              : `${metrics.lowStockCount ?? 0} variants ≤ 15 · ${metrics.pendingFeedbackCount ?? 0} pending reviews`
          }
        />
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Analytics categories"
        className="flex items-center gap-2 overflow-x-auto pb-1"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`h-11 px-4 rounded-[8px] border text-xs font-medium whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? "bg-[var(--admin-accent-soft)] border-[var(--admin-accent)] text-[var(--admin-accent-text)] font-semibold"
                : "bg-[var(--admin-surface)] border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface-2)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Actionable Business Recommendations */}
      {activeTab === "all" && recommendations.length > 0 && (
        <AdminCard
          title="Priority business actions"
          subtitle="Live operational, inventory, and revenue-recovery opportunities generated from store data"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {recommendations.map((rec, idx) => (
              <div
                key={`${rec.category}-${idx}`}
                className="rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[var(--admin-text-subtle)]">
                      {rec.category}
                    </span>
                    <AdminBadge
                      tone={
                        rec.priority === "high"
                          ? "danger"
                          : rec.priority === "medium"
                            ? "warning"
                            : "success"
                      }
                    >
                      {rec.priority === "high"
                        ? "High impact"
                        : rec.priority === "medium"
                          ? "Actionable"
                          : "Healthy"}
                    </AdminBadge>
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--admin-text)] leading-snug">
                    {rec.title}
                  </h3>
                  <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
                    {rec.detail}
                  </p>
                </div>
                <Link
                  href={rec.actionHref}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--admin-accent-text)] hover:underline"
                >
                  <span>{rec.actionLabel}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </AdminCard>
      )}

      {/* 1. SALES & TIMING ANALYTICS */}
      {showSection("sales") && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <AdminCard
              title={`Revenue & order trend (${rangeLabel})`}
              subtitle={`Gross ${formatCurrency(metrics.grossSubtotal ?? 0)} · Discounts -${formatCurrency(
                metrics.totalDiscountGiven ?? 0
              )} · Shipping +${formatCurrency(metrics.totalShippingCollected ?? 0)}`}
              actions={<DeltaPill value={metrics.revenueGrowthPct} />}
              className="lg:col-span-8"
            >
              {revenueTimeline.length === 0 ? (
                <p className="text-sm text-[var(--admin-text-muted)] py-12 text-center">
                  No orders recorded in this period.
                </p>
              ) : (
                <div className="h-56 pt-4 flex items-end gap-2 sm:gap-3">
                  {revenueTimeline.map((pt) => {
                    const heightPct = Math.max(
                      6,
                      Math.round(((pt.revenue || 0) / maxTimelineRev) * 100)
                    );
                    return (
                      <div
                        key={pt.date}
                        className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group"
                        title={`${pt.day}: ${formatCurrency(pt.revenue)} (${pt.orders} orders)`}
                      >
                        <span className="text-[10px] font-medium text-[var(--admin-text-subtle)] opacity-0 group-hover:opacity-100 transition-opacity tabular-nums whitespace-nowrap">
                          {formatCurrency(pt.revenue)}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className="w-full rounded-t-[6px] bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] transition-all"
                            style={{ height: `${pt.revenue > 0 ? heightPct : 4}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-[var(--admin-text-muted)] truncate max-w-full">
                          {pt.day}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </AdminCard>

            <AdminCard title="Fulfillment pipeline" subtitle={`${metrics.totalOrders ?? 0} total orders`} className="lg:col-span-4">
              {orderStatusBreakdown.length === 0 ? (
                <p className="text-sm text-[var(--admin-text-muted)]">No order statuses yet.</p>
              ) : (
                <div className="space-y-3">
                  {orderStatusBreakdown.map((st) => (
                    <div key={st.status} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[var(--admin-text)]">{st.status}</span>
                        <span className="text-[var(--admin-text-muted)] tabular-nums">
                          {st.count} ({st.pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--admin-surface-2)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--admin-accent)]"
                          style={{ width: `${Math.max(4, st.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </AdminCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <AdminCard
              title="Peak shopping hours (IST)"
              subtitle={`Best window: ${metrics.peakHourIst || "N/A"}`}
              actions={<Clock className="w-4 h-4 text-[var(--admin-text-subtle)]" />}
              className="lg:col-span-7"
            >
              <div className="h-44 pt-2 flex items-end gap-1">
                {hourlyOrderPattern.map((h) => {
                  const pct =
                    h.orders > 0 ? Math.max(12, Math.round((h.orders / maxHourOrders) * 100)) : 5;
                  return (
                    <div
                      key={h.hour}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group"
                      title={`${h.label} IST: ${h.orders} order(s), ${formatCurrency(h.revenue)}`}
                    >
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t-[4px] transition-colors ${
                            h.orders > 0
                              ? "bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)]"
                              : "bg-[var(--admin-surface-2)]"
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      {h.hour % 4 === 0 ? (
                        <span className="text-[10px] text-[var(--admin-text-subtle)] tabular-nums">
                          {h.hour}h
                        </span>
                      ) : (
                        <span className="text-[10px] text-transparent select-none">.</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </AdminCard>

            <AdminCard
              title="Day-of-week demand (IST)"
              subtitle="Use peak weekdays for drop launches and ad budgets"
              className="lg:col-span-5"
            >
              <div className="space-y-2.5">
                {weekdayPattern.map((wd) => {
                  const wPct =
                    wd.revenue > 0 ? Math.max(8, Math.round((wd.revenue / maxWeekdayRev) * 100)) : 0;
                  return (
                    <div key={wd.day} className="flex items-center gap-3 text-xs">
                      <span className="w-9 font-medium text-[var(--admin-text)]">{wd.day}</span>
                      <div className="flex-1 h-2.5 rounded-full bg-[var(--admin-surface-2)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--admin-accent)]"
                          style={{ width: `${wPct}%` }}
                        />
                      </div>
                      <span className="w-28 text-right text-[var(--admin-text-muted)] tabular-nums">
                        {formatCurrency(wd.revenue)} ({wd.orders})
                      </span>
                    </div>
                  );
                })}
              </div>
            </AdminCard>
          </div>
        </div>
      )}

      {/* 2. CONVERSION FUNNEL, SEARCH & TRAFFIC ANALYTICS */}
      {showSection("funnel") && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <AdminCard
              title="Storefront conversion funnel"
              subtitle="Tracked live from visitor sessions, PDP views, bag adds, checkout, and paid orders"
              actions={<TrendingUp className="w-4 h-4 text-[var(--admin-text-subtle)]" />}
              className="lg:col-span-7"
            >
              <div className="space-y-3.5">
                {[
                  {
                    label: "1. Unique visitors & page views",
                    count: funnel.uniqueVisitors ?? 0,
                    sub: `${funnel.pageViews ?? 0} page views · ${funnel.studioEngagements ?? 0} Studio opens`,
                    rate: "100%",
                    pct: funnel.uniqueVisitors > 0 ? 100 : 0,
                  },
                  {
                    label: "2. Product detail views",
                    count: funnel.productViews ?? 0,
                    sub: `${funnel.wishlistAdds ?? 0} wishlist saves`,
                    rate:
                      funnel.uniqueVisitors > 0
                        ? `${Math.min(100, Math.round((funnel.productViews / funnel.uniqueVisitors) * 100))}% of visitors`
                        : "—",
                    pct:
                      funnel.uniqueVisitors > 0
                        ? Math.min(100, Math.round((funnel.productViews / funnel.uniqueVisitors) * 100))
                        : 0,
                  },
                  {
                    label: "3. Added to shopping bag",
                    count: funnel.addToCart ?? 0,
                    sub: `View → Bag rate`,
                    rate: `${funnel.viewToCartPct ?? 0}%`,
                    pct: funnel.viewToCartPct ?? 0,
                  },
                  {
                    label: "4. Started checkout",
                    count: funnel.beginCheckout ?? 0,
                    sub: `Bag → Checkout rate`,
                    rate: `${funnel.cartToCheckoutPct ?? 0}%`,
                    pct: funnel.cartToCheckoutPct ?? 0,
                  },
                  {
                    label: "5. Completed orders",
                    count: funnel.completedOrders ?? 0,
                    sub: `Checkout → Paid rate: ${funnel.checkoutToOrderPct ?? 0}%`,
                    rate: `${funnel.visitToOrderPct ?? 0}% overall`,
                    pct: Math.min(100, Math.round((funnel.visitToOrderPct ?? 0) * 4)),
                  },
                ].map((step) => (
                  <div key={step.label} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[var(--admin-text)]">{step.label}</span>
                      <span className="text-[var(--admin-text-muted)] tabular-nums">
                        <strong className="text-[var(--admin-text)]">{step.count}</strong> · {step.sub} ({step.rate})
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[var(--admin-surface-2)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--admin-accent)]"
                        style={{ width: `${step.count > 0 ? Math.max(6, step.pct) : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </AdminCard>

            <AdminCard
              title="Devices, traffic & active bags"
              subtitle="Live session hardware split and abandoned revenue waiting in carts"
              className="lg:col-span-5"
            >
              <div className="space-y-5">
                <div className="rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-[var(--admin-text-muted)]">
                      Active / abandoned bags value
                    </div>
                    <div className="text-xl font-bold text-[var(--admin-text)] tabular-nums mt-0.5">
                      {formatCurrency(metrics.activeCartValue ?? 0)}
                    </div>
                    <div className="text-xs text-[var(--admin-text-subtle)] mt-0.5">
                      {metrics.activeCartCount ?? 0} carts · {metrics.activeCartItemsCount ?? 0} items ·{" "}
                      {metrics.abandonedAfterLoginPromptCount ?? 0} login-gate drop-offs
                    </div>
                  </div>
                  <ShoppingBag className="w-6 h-6 text-[var(--admin-accent)] shrink-0" />
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[var(--admin-text)] mb-2">
                    Device breakdown
                  </h3>
                  {deviceBreakdown.length === 0 ? (
                    <p className="text-xs text-[var(--admin-text-muted)]">
                      Waiting for storefront visitor events.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {deviceBreakdown.map((d) => (
                        <div key={d.device} className="flex items-center justify-between text-xs">
                          <span className="capitalize text-[var(--admin-text)]">{d.device}</span>
                          <span className="text-[var(--admin-text-muted)] tabular-nums">
                            {d.sessions} sessions ({d.pct}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[var(--admin-text)] mb-2">
                    Top traffic sources
                  </h3>
                  {trafficSources.length === 0 ? (
                    <p className="text-xs text-[var(--admin-text-muted)]">No referrer visits yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {trafficSources.map((src) => (
                        <div key={src.source} className="flex items-center justify-between text-xs">
                          <span className="text-[var(--admin-text)] truncate max-w-[190px]">
                            {src.source}
                          </span>
                          <span className="text-[var(--admin-text-muted)] tabular-nums">
                            {src.visits} views ({src.pct}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </AdminCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <AdminCard
              title="Search demand & zero-result gaps"
              subtitle={`${searchInsights.totalSearches} searches · ${searchInsights.zeroResultCount} returned 0 products`}
              actions={<Search className="w-4 h-4 text-[var(--admin-text-subtle)]" />}
              noPadding
              className="lg:col-span-6"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[var(--admin-border)]">
                <div className="p-5 space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--admin-text)]">
                    Top customer searches
                  </div>
                  {searchInsights.topSearches.length === 0 ? (
                    <p className="text-xs text-[var(--admin-text-muted)]">No search queries recorded yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {searchInsights.topSearches.map((s: any) => (
                        <div key={s.query} className="flex items-center justify-between text-xs gap-2">
                          <span className="text-[var(--admin-text)] truncate">&ldquo;{s.query}&rdquo;</span>
                          <span className="text-[var(--admin-text-muted)] tabular-nums shrink-0">
                            {s.count}× · ~{s.avgResults} hits
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="p-5 space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--admin-text)]">
                    Zero-result terms (catalog opportunities)
                  </div>
                  {searchInsights.zeroResultSearches.length === 0 ? (
                    <p className="text-xs text-[var(--admin-text-muted)]">
                      No unmet search terms in this window.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {searchInsights.zeroResultSearches.map((s: any) => (
                        <div key={s.query} className="flex items-center justify-between text-xs gap-2">
                          <span className="text-red-400 font-medium truncate">&ldquo;{s.query}&rdquo;</span>
                          <span className="text-[var(--admin-text-muted)] tabular-nums shrink-0">
                            {s.count} missed
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </AdminCard>

            <AdminCard
              title="High interest, low conversion"
              subtitle="Viewed or wishlisted products with 0–1 purchases — review price, sizing stock, or images"
              noPadding
              className="lg:col-span-6"
            >
              {conversionGaps.length === 0 ? (
                <div className="p-6 text-sm text-[var(--admin-text-muted)]">
                  No low-conversion bottlenecks detected in this window.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th className={adminThClass}>Product</th>
                        <th className={adminThClass}>Views</th>
                        <th className={adminThClass}>Wishlists</th>
                        <th className={adminThClass}>Sold</th>
                        <th className={`${adminThClass} text-right`}>Stock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {conversionGaps.map((g) => (
                        <tr key={g.id} className="hover:bg-[var(--admin-surface-2)]">
                          <td className={`${adminTdClass} font-medium`}>{g.name}</td>
                          <td className={`${adminTdClass} tabular-nums`}>{g.views}</td>
                          <td className={`${adminTdClass} tabular-nums`}>{g.wishlists}</td>
                          <td className={`${adminTdClass} tabular-nums`}>{g.sold}</td>
                          <td className={`${adminTdClass} text-right tabular-nums`}>{g.stock}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </AdminCard>
          </div>

          {authPromptInsights.length > 0 && (
            <AdminCard title="Login prompt conversion & friction" noPadding>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className={adminThClass}>Trigger</th>
                      <th className={adminThClass}>Prompted</th>
                      <th className={adminThClass}>Completed</th>
                      <th className={`${adminThClass} text-right`}>Abandoned</th>
                    </tr>
                  </thead>
                  <tbody>
                    {authPromptInsights.map((ap) => (
                      <tr key={ap.trigger} className="hover:bg-[var(--admin-surface-2)]">
                        <td className={`${adminTdClass} font-medium capitalize`}>
                          {ap.trigger.replace(/_/g, " ")}
                        </td>
                        <td className={`${adminTdClass} tabular-nums`}>{ap.prompted}</td>
                        <td className={`${adminTdClass} tabular-nums text-emerald-400`}>
                          {ap.completed}
                        </td>
                        <td className={`${adminTdClass} text-right tabular-nums text-red-400`}>
                          {ap.abandoned}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </AdminCard>
          )}
        </div>
      )}

      {/* 3. CATALOG, SIZES, COLORS & CUSTOM STUDIO */}
      {showSection("catalog") && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <AdminCard title="Revenue by category" className="lg:col-span-5">
              {categoryStats.length === 0 ? (
                <p className="text-sm text-[var(--admin-text-muted)]">No category sales in this period.</p>
              ) : (
                <div className="space-y-3">
                  {categoryStats.map((cat) => (
                    <div key={cat.name} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[var(--admin-text)]">{cat.name}</span>
                        <span className="text-[var(--admin-text-muted)] tabular-nums">
                          {formatCurrency(cat.sales)} · {cat.units} units ({cat.pct}%)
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

            <AdminCard title="Top products by revenue" noPadding className="lg:col-span-7">
              {topProducts.length === 0 ? (
                <div className="p-6 text-sm text-[var(--admin-text-muted)]">
                  No product sales recorded in this period.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th className={adminThClass}>Product</th>
                        <th className={adminThClass}>Units</th>
                        <th className={adminThClass}>Stock</th>
                        <th className={adminThClass}>Status</th>
                        <th className={`${adminThClass} text-right`}>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topProducts.map((p) => (
                        <tr key={p.id || p.name} className="hover:bg-[var(--admin-surface-2)]">
                          <td className={`${adminTdClass} font-medium`}>{p.name}</td>
                          <td className={`${adminTdClass} text-[var(--admin-text-muted)] tabular-nums`}>
                            {p.sold ?? 0}
                          </td>
                          <td className={`${adminTdClass} text-[var(--admin-text-muted)] tabular-nums`}>
                            {p.stock ?? 0}
                          </td>
                          <td className={adminTdClass}>
                            <AdminBadge
                              tone={
                                p.velocity === "Low Stock Alert"
                                  ? "danger"
                                  : p.velocity === "High Velocity"
                                    ? "success"
                                    : "neutral"
                              }
                            >
                              {p.velocity || "Steady"}
                            </AdminBadge>
                          </td>
                          <td className={`${adminTdClass} text-right font-semibold tabular-nums`}>
                            {formatCurrency(p.revenue ?? 0)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </AdminCard>
          </div>

          {/* Size, Color & Custom Studio Mix */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <AdminCard
              title="Size demand mix"
              subtitle="Prevents overstocking slow sizes on restocks"
            >
              {sizeDistribution.length === 0 ? (
                <p className="text-sm text-[var(--admin-text-muted)]">No size sales in period.</p>
              ) : (
                <div className="space-y-2.5">
                  {sizeDistribution.map((s) => (
                    <div key={s.size} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-[var(--admin-text)]">{s.size}</span>
                        <span className="text-[var(--admin-text-muted)] tabular-nums">
                          {s.units} units ({s.pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--admin-surface-2)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--admin-accent)]"
                          style={{ width: `${Math.max(4, s.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </AdminCard>

            <AdminCard title="Top colors & GSM weights" subtitle="Blank procurement signals">
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-semibold text-[var(--admin-text)] mb-2">Colors</div>
                  {colorDistribution.length === 0 ? (
                    <p className="text-xs text-[var(--admin-text-muted)]">No color data yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {colorDistribution.map((c) => (
                        <div key={c.color} className="flex justify-between text-xs">
                          <span className="text-[var(--admin-text)] truncate max-w-[140px]">
                            {c.color}
                          </span>
                          <span className="text-[var(--admin-text-muted)] tabular-nums">
                            {c.units} ({c.pct}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[var(--admin-border)]">
                  <div className="text-xs font-semibold text-[var(--admin-text)] mb-2">Fabric GSM</div>
                  {gsmDistribution.length === 0 ? (
                    <p className="text-xs text-[var(--admin-text-muted)]">No GSM data yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {gsmDistribution.map((g) => (
                        <div key={g.gsm} className="flex justify-between text-xs">
                          <span className="text-[var(--admin-text)]">{g.gsm}</span>
                          <span className="text-[var(--admin-text-muted)] tabular-nums">
                            {g.units} units ({g.pct}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </AdminCard>

            <AdminCard
              title="Custom Studio vs Ready-Stock"
              actions={<Sparkles className="w-4 h-4 text-[var(--admin-accent)]" />}
            >
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3">
                    <div className="text-[11px] text-[var(--admin-text-muted)]">Custom Studio</div>
                    <div className="text-base font-bold text-[var(--admin-text)] tabular-nums mt-0.5">
                      {formatCurrency(customVsReady.customRevenue ?? 0)}
                    </div>
                    <div className="text-[11px] text-[var(--admin-text-subtle)]">
                      {customVsReady.customUnits ?? 0} units ({customVsReady.customSharePct ?? 0}%)
                    </div>
                  </div>
                  <div className="rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3">
                    <div className="text-[11px] text-[var(--admin-text-muted)]">Ready Catalog</div>
                    <div className="text-base font-bold text-[var(--admin-text)] tabular-nums mt-0.5">
                      {formatCurrency(customVsReady.readyRevenue ?? 0)}
                    </div>
                    <div className="text-[11px] text-[var(--admin-text-subtle)]">
                      {customVsReady.readyUnits ?? 0} units ({100 - (customVsReady.customSharePct ?? 0)}%)
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-[var(--admin-text)] mb-2">
                    Popular custom print placements
                  </div>
                  {customVsReady.topPlacements?.length > 0 ? (
                    <div className="space-y-1.5">
                      {customVsReady.topPlacements.map((pl: any) => (
                        <div key={pl.placement} className="flex justify-between text-xs">
                          <span className="text-[var(--admin-text)]">{pl.placement}</span>
                          <span className="text-[var(--admin-text-muted)] tabular-nums">
                            {pl.count} prints
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--admin-text-muted)]">
                      No custom placements recorded in this period.
                    </p>
                  )}
                </div>
              </div>
            </AdminCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <AdminCard
              title="Restock priority & stockout risk"
              subtitle="Variants ≤ 15 units paired with recent sales velocity"
              noPadding
              className="lg:col-span-7"
            >
              {lowStockRisks.length === 0 ? (
                <div className="p-6 text-sm text-[var(--admin-text-muted)]">
                  All active product variants have healthy stock (&gt;15 units).
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th className={adminThClass}>Variant</th>
                        <th className={adminThClass}>SKU</th>
                        <th className={adminThClass}>Stock</th>
                        <th className={adminThClass}>Sold</th>
                        <th className={`${adminThClass} text-right`}>Runway</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lowStockRisks.map((v) => (
                        <tr key={v.id} className="hover:bg-[var(--admin-surface-2)]">
                          <td className={adminTdClass}>
                            <div className="font-medium text-[var(--admin-text)]">{v.productName}</div>
                            <div className="text-xs text-[var(--admin-text-muted)]">
                              {v.colorName} · {v.size}
                            </div>
                          </td>
                          <td className={`${adminTdClass} text-xs text-[var(--admin-text-muted)]`}>
                            {v.sku}
                          </td>
                          <td className={`${adminTdClass} tabular-nums font-semibold`}>
                            <span className={v.stock <= 5 ? "text-red-400" : "text-amber-400"}>
                              {v.stock}
                            </span>
                          </td>
                          <td className={`${adminTdClass} tabular-nums`}>{v.soldInPeriod}</td>
                          <td className={`${adminTdClass} text-right tabular-nums text-xs`}>
                            {v.daysLeftEstimate ? `~${v.daysLeftEstimate}d left` : "Slow"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </AdminCard>

            <AdminCard
              title="Most wishlisted products"
              subtitle="Pre-purchase intent and drop demand signals"
              noPadding
              className="lg:col-span-5"
            >
              {topWishlistedProducts.length === 0 ? (
                <div className="p-6 text-sm text-[var(--admin-text-muted)]">
                  No wishlist items recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th className={adminThClass}>Product</th>
                        <th className={adminThClass}>Saves</th>
                        <th className={`${adminThClass} text-right`}>Stock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topWishlistedProducts.map((w) => (
                        <tr key={w.id} className="hover:bg-[var(--admin-surface-2)]">
                          <td className={adminTdClass}>
                            <div className="font-medium text-[var(--admin-text)]">{w.name}</div>
                            <div className="text-xs text-[var(--admin-text-muted)]">
                              {formatCurrency(w.price)}
                            </div>
                          </td>
                          <td className={`${adminTdClass} tabular-nums font-semibold`}>
                            {w.wishlistCount}
                          </td>
                          <td className={`${adminTdClass} text-right tabular-nums`}>{w.stock}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </AdminCard>
          </div>
        </div>
      )}

      {/* 4. CUSTOMERS, CRM & GEOGRAPHY */}
      {showSection("customers") && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <AdminCard
              title="Customer retention & CRM segments"
              actions={<Users className="w-4 h-4 text-[var(--admin-text-subtle)]" />}
              className="lg:col-span-6"
            >
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                {[
                  { label: "New", count: customerInsights.segments?.NEW ?? 0, tone: "info" as const },
                  {
                    label: "Repeat",
                    count: customerInsights.segments?.REPEAT ?? 0,
                    tone: "success" as const,
                  },
                  { label: "VIP", count: customerInsights.segments?.VIP ?? 0, tone: "warning" as const },
                  {
                    label: "Inactive 90d",
                    count: customerInsights.segments?.INACTIVE ?? 0,
                    tone: "neutral" as const,
                  },
                ].map((seg) => (
                  <div
                    key={seg.label}
                    className="rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3"
                  >
                    <div className="text-[11px] text-[var(--admin-text-muted)]">{seg.label}</div>
                    <div className="text-xl font-bold text-[var(--admin-text)] tabular-nums mt-0.5">
                      {seg.count}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-[8px] border border-[var(--admin-border)] p-3 space-y-1">
                  <div className="text-[var(--admin-text-muted)]">Repeat buyer revenue share</div>
                  <div className="text-base font-bold text-[var(--admin-text)] tabular-nums">
                    {customerInsights.repeatRevenuePct ?? 0}%
                  </div>
                  <div className="text-[var(--admin-text-subtle)]">
                    {customerInsights.repeatBuyersInRange ?? 0} repeat vs{" "}
                    {customerInsights.newBuyersInRange ?? 0} new orders
                  </div>
                </div>
                <div className="rounded-[8px] border border-[var(--admin-border)] p-3 space-y-1">
                  <div className="text-[var(--admin-text-muted)]">Guest vs Registered & Opt-in</div>
                  <div className="text-base font-bold text-[var(--admin-text)] tabular-nums">
                    {customerInsights.guestOrdersPct ?? 0}% guest orders
                  </div>
                  <div className="text-[var(--admin-text-subtle)]">
                    {customerInsights.marketingOptInRatePct ?? 0}% marketing opt-in ·{" "}
                    {metrics.openFollowUpsCount ?? 0} open follow-ups
                  </div>
                </div>
              </div>
            </AdminCard>

            <AdminCard
              title="Customer feedback & rating pulse"
              actions={<Star className="w-4 h-4 text-[var(--admin-accent)]" />}
              className="lg:col-span-6"
            >
              {feedbackPulse.totalApproved === 0 ? (
                <div className="space-y-2 py-4">
                  <p className="text-sm text-[var(--admin-text-muted)]">No approved ratings yet.</p>
                  <p className="text-xs text-[var(--admin-text-subtle)]">
                    {feedbackPulse.pendingCount ?? 0} customer submission(s) waiting for moderation in{" "}
                    <Link href="/admin/feedback" className="text-[var(--admin-accent-text)] hover:underline">
                      CRM Feedback
                    </Link>
                    .
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-baseline gap-3">
                    <span className="text-3xl font-bold text-[var(--admin-text)] tabular-nums">
                      {feedbackPulse.avgRating} ★
                    </span>
                    <span className="text-xs text-[var(--admin-text-muted)]">
                      Across {feedbackPulse.totalApproved} approved rating(s) ·{" "}
                      {feedbackPulse.pendingCount} pending review
                    </span>
                  </div>
                  <div className="space-y-2">
                    {feedbackPulse.breakdown.map((b: any) => (
                      <div key={b.stars} className="flex items-center gap-3 text-xs">
                        <span className="w-10 font-medium text-[var(--admin-text)] tabular-nums">
                          {b.stars} ★
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-[var(--admin-surface-2)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--admin-accent)]"
                            style={{ width: `${b.count > 0 ? Math.max(4, b.pct) : 0}%` }}
                          />
                        </div>
                        <span className="w-16 text-right text-[var(--admin-text-muted)] tabular-nums">
                          {b.count} ({b.pct}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </AdminCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <AdminCard
              title="Revenue by state (India)"
              subtitle="Target ad spend toward top-converting states"
              actions={<MapPin className="w-4 h-4 text-[var(--admin-text-subtle)]" />}
              noPadding
              className="lg:col-span-7"
            >
              {(geoStats.topStates || []).length === 0 ? (
                <div className="p-6 text-sm text-[var(--admin-text-muted)]">
                  No state-level sales in this period.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th className={adminThClass}>State</th>
                        <th className={adminThClass}>Orders</th>
                        <th className={adminThClass}>AOV</th>
                        <th className={adminThClass}>Shipping</th>
                        <th className={`${adminThClass} text-right`}>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {geoStats.topStates.map((st: any) => (
                        <tr key={st.state} className="hover:bg-[var(--admin-surface-2)]">
                          <td className={`${adminTdClass} font-medium`}>{st.state}</td>
                          <td className={`${adminTdClass} tabular-nums`}>{st.orders}</td>
                          <td className={`${adminTdClass} tabular-nums`}>{formatCurrency(st.aov)}</td>
                          <td className={`${adminTdClass} tabular-nums text-[var(--admin-text-muted)]`}>
                            {formatCurrency(st.shippingFee)}
                          </td>
                          <td className={`${adminTdClass} text-right font-semibold tabular-nums`}>
                            {formatCurrency(st.revenue)} ({st.pct}%)
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </AdminCard>

            <AdminCard
              title="Top cities & shipping rules"
              subtitle={`${metrics.freeShippingOrderSharePct ?? 0}% of orders qualified for free shipping`}
              className="lg:col-span-5"
            >
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-semibold text-[var(--admin-text)] mb-2">Top cities</div>
                  {(geoStats.topCities || []).length === 0 ? (
                    <p className="text-xs text-[var(--admin-text-muted)]">No city breakdown yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {geoStats.topCities.map((c: any) => (
                        <div key={`${c.city}-${c.state}`} className="flex justify-between text-xs">
                          <span className="text-[var(--admin-text)]">
                            {c.city}, <span className="text-[var(--admin-text-muted)]">{c.state}</span>
                          </span>
                          <span className="text-[var(--admin-text-muted)] tabular-nums">
                            {c.orders} · {formatCurrency(c.revenue)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[var(--admin-border)]">
                  <div className="text-xs font-semibold text-[var(--admin-text)] mb-2">
                    Shipping rate priority applied
                  </div>
                  {(geoStats.shippingRules || []).length === 0 ? (
                    <p className="text-xs text-[var(--admin-text-muted)]">No shipping rule data yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {geoStats.shippingRules.map((r: any) => (
                        <div key={r.rule} className="flex justify-between text-xs">
                          <span className="capitalize text-[var(--admin-text)]">{r.rule} rule</span>
                          <span className="text-[var(--admin-text-muted)] tabular-nums">
                            {r.count} orders ({r.pct}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </AdminCard>
          </div>
        </div>
      )}

      {/* 5. COUPONS & PAYMENT GATEWAY HEALTH */}
      {showSection("payments") && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <AdminCard
            title="Coupon ROI & redemption performance"
            subtitle={`${data?.couponOrdersPct ?? 0}% of paid orders used a promo code`}
            actions={<TicketPercent className="w-4 h-4 text-[var(--admin-text-subtle)]" />}
            noPadding
            className="lg:col-span-7"
          >
            {couponStats.length === 0 ? (
              <div className="p-6 text-sm text-[var(--admin-text-muted)]">No coupons configured yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className={adminThClass}>Code</th>
                      <th className={adminThClass}>Rule</th>
                      <th className={adminThClass}>Orders ({rangeLabel})</th>
                      <th className={adminThClass}>Discount Cost</th>
                      <th className={`${adminThClass} text-right`}>Revenue Generated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {couponStats.map((cp) => (
                      <tr key={cp.code} className="hover:bg-[var(--admin-surface-2)]">
                        <td className={adminTdClass}>
                          <div className="font-semibold text-[var(--admin-text)]">{cp.code}</div>
                          <div className="text-[11px] text-[var(--admin-text-subtle)]">
                            {cp.totalUsageCount}
                            {cp.usageLimit ? ` / ${cp.usageLimit}` : ""} total uses ·{" "}
                            {cp.isActive ? "Active" : "Paused"}
                          </div>
                        </td>
                        <td className={`${adminTdClass} text-xs text-[var(--admin-text-muted)]`}>
                          {cp.discountType === "PERCENTAGE"
                            ? `${cp.discountValue}% off`
                            : cp.discountType === "FREE_SHIPPING"
                              ? "Free shipping"
                              : `${formatCurrency(cp.discountValue)} off`}
                        </td>
                        <td className={`${adminTdClass} tabular-nums`}>{cp.ordersUsed}</td>
                        <td className={`${adminTdClass} tabular-nums text-[var(--admin-text-muted)]`}>
                          {formatCurrency(cp.discountGiven)}
                        </td>
                        <td className={`${adminTdClass} text-right font-semibold tabular-nums`}>
                          {formatCurrency(cp.revenueGenerated)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AdminCard>

          <AdminCard
            title="Payment methods & gateway health"
            subtitle={`Success rate: ${paymentHealth.successRatePct ?? 0}% across attempted orders`}
            actions={<CreditCard className="w-4 h-4 text-[var(--admin-text-subtle)]" />}
            className="lg:col-span-5"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3">
                  <div className="text-[11px] text-[var(--admin-text-muted)]">Paid</div>
                  <div className="text-lg font-bold text-emerald-400 tabular-nums">
                    {paymentHealth.completedCount}
                  </div>
                </div>
                <div className="rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3">
                  <div className="text-[11px] text-[var(--admin-text-muted)]">Pending</div>
                  <div className="text-lg font-bold text-amber-400 tabular-nums">
                    {paymentHealth.pendingCount}
                  </div>
                </div>
                <div className="rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3">
                  <div className="text-[11px] text-[var(--admin-text-muted)]">Failed</div>
                  <div className="text-lg font-bold text-red-400 tabular-nums">
                    {paymentHealth.failedCount}
                  </div>
                </div>
                <div className="rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3">
                  <div className="text-[11px] text-[var(--admin-text-muted)]">Refunded</div>
                  <div className="text-lg font-bold text-[var(--admin-text)] tabular-nums">
                    {paymentHealth.refundedCount}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--admin-border)] space-y-2.5">
                <div className="text-xs font-semibold text-[var(--admin-text)]">
                  Revenue by payment method
                </div>
                {paymentBreakdown.length === 0 ? (
                  <p className="text-xs text-[var(--admin-text-muted)]">No payment method breakdown yet.</p>
                ) : (
                  paymentBreakdown.map((pm) => (
                    <div key={pm.provider} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[var(--admin-text)]">{pm.provider}</span>
                        <span className="text-[var(--admin-text-muted)] tabular-nums">
                          {formatCurrency(pm.total)} · {pm.count} orders ({pm.pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--admin-surface-2)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--admin-accent)]"
                          style={{ width: `${Math.max(4, pm.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="pt-2 border-t border-[var(--admin-border)] flex items-center gap-2 text-xs text-[var(--admin-text-muted)]">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>All gateway totals are computed directly from verified PostgreSQL records.</span>
              </div>
            </div>
          </AdminCard>
        </div>
      )}
    </div>
  );
}
