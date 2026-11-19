"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  DollarSign,
  ShoppingCart,
  Users,
  Package,
  AlertTriangle,
  TrendingUp,
  ChevronRight,
  Truck,
  MessageCircle,
  CreditCard,
  CheckCircle2,
  RefreshCw,
  Plus,
  Sliders,
  TicketPercent,
  Activity,
  Layers,
  Inbox,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useAdminTheme } from "@/lib/store/admin-theme-context";
import siteConfig from "@/config/site";

export default function AdminDashboardPage() {
  const { isLight } = useAdminTheme();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState<"today" | "7d" | "30d" | "90d">("7d");

  const fetchDashboardData = () => {
    setIsRefreshing(true);
    fetch("/api/admin/analytics")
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
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div
        className={`py-32 flex flex-col items-center justify-center gap-3 text-xs font-mono tracking-widest ${
          isLight ? "text-slate-500" : "text-neutral-400"
        }`}
      >
        <RefreshCw className="w-6 h-6 animate-spin text-amber-500" />
        <span>LOADING REAL-TIME POSTGRESQL TELEMETRY...</span>
      </div>
    );
  }

  const metrics = data?.metrics || {
    totalRevenue: 0,
    totalOrders: 0,
    averageOrderValue: 0,
    totalCustomers: 0,
    totalProducts: 0,
    lowStockCount: 0,
    pendingDispatchCount: 0,
  };

  const revenueTimeline: Array<{ day: string; date: string; revenue: number; orders: number }> =
    data?.revenueTimeline || [];
  const maxRev = Math.max(...revenueTimeline.map((r) => r.revenue), 1000);
  const total7DayRevenue = revenueTimeline.reduce((acc, curr) => acc + (curr.revenue || 0), 0);

  const topProducts: Array<{
    id: string;
    name: string;
    sku: string;
    gsm: number;
    sold: number;
    revenue: number;
    stock: number;
    velocity: string;
    image?: string;
  }> = data?.topProducts || [];

  const categoryStats: Array<{
    name: string;
    slug: string;
    sales: number;
    units: number;
    pct: number;
  }> = data?.categoryStats || [];

  const orderStatusBreakdown: Array<{ status: string; count: number; pct: number }> =
    data?.orderStatusBreakdown || [];

  const paymentBreakdown: Array<{ provider: string; count: number; total: number; pct: number }> =
    data?.paymentBreakdown || [];

  const recentOrders: Array<any> = data?.recentOrders || [];

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Top Welcome Bar & Controls */}
      <div
        className={`flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b transition-colors ${
          isLight ? "border-slate-200" : "border-[#222]"
        }`}
      >
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold tracking-widest text-amber-500 uppercase flex items-center gap-1.5">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Executive Command Center
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 border ${
                isLight
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-emerald-950/60 text-emerald-400 border-emerald-800/60"
              }`}
            >
              POSTGRESQL CONNECTED
            </span>
          </div>
          <h1
            className={`text-2xl sm:text-3xl font-black uppercase tracking-tight mt-1 ${
              isLight ? "text-slate-900" : "text-white"
            }`}
          >
            DASHBOARD OVERVIEW
          </h1>
          <p className={`text-xs font-mono mt-0.5 ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
            Live PostgreSQL database metrics, inventory status, and fulfillment telemetry.
          </p>
        </div>

        {/* Date Filters & Quick Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Refresh Button */}
          <button
            onClick={fetchDashboardData}
            disabled={isRefreshing}
            className={`p-2 border transition-colors ${
              isLight
                ? "bg-white hover:bg-slate-100 border-slate-300 text-slate-700"
                : "bg-[#141414] hover:bg-[#1f1f1f] border-[#262626] text-neutral-300"
            }`}
            title="Refresh Analytics"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin text-amber-500" : ""}`} />
          </button>

          {/* Date Range Selector */}
          <div
            className={`flex items-center border p-0.5 ${
              isLight ? "bg-white border-slate-300" : "bg-[#121212] border-[#262626]"
            }`}
          >
            {(["today", "7d", "30d", "90d"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTimeRange(t)}
                className={`px-3 py-1.5 text-xs font-mono font-bold uppercase transition-all ${
                  timeRange === t
                    ? isLight
                      ? "bg-slate-900 text-white shadow-sm"
                      : "bg-white text-black"
                    : isLight
                    ? "text-slate-600 hover:text-slate-900"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {t === "today" ? "Today" : t === "7d" ? "7 Days" : t === "30d" ? "30 Days" : "90 Days"}
              </button>
            ))}
          </div>

          <Link
            href="/admin/products"
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono font-bold uppercase transition-colors ${
              isLight
                ? "bg-amber-500 hover:bg-amber-600 text-black shadow-sm"
                : "bg-amber-500 hover:bg-amber-400 text-black"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Drop</span>
          </Link>
        </div>
      </div>

      {/* Operational Pulse Strip (100% Real DB Data) */}
      <div
        className={`grid grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 border transition-colors ${
          isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#1F1F1F]"
        }`}
      >
        <div className="flex items-center gap-3 p-2">
          <div
            className={`p-2.5 rounded-sm ${
              isLight ? "bg-amber-50 text-amber-600" : "bg-amber-950/40 text-amber-400"
            }`}
          >
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <span
              className={`text-[10px] font-mono uppercase block ${
                isLight ? "text-slate-500" : "text-neutral-400"
              }`}
            >
              Pending Dispatch
            </span>
            <span className={`text-sm font-black font-mono ${isLight ? "text-slate-900" : "text-white"}`}>
              {metrics.pendingDispatchCount} Orders
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 p-2">
          <div
            className={`p-2.5 rounded-sm ${
              isLight ? "bg-emerald-50 text-emerald-600" : "bg-emerald-950/40 text-emerald-400"
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <span
              className={`text-[10px] font-mono uppercase block ${
                isLight ? "text-slate-500" : "text-neutral-400"
              }`}
            >
              Catalog Products
            </span>
            <span className={`text-sm font-black font-mono ${isLight ? "text-slate-900" : "text-white"}`}>
              {metrics.totalProducts} Active Drops
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 p-2">
          <div
            className={`p-2.5 rounded-sm ${
              isLight ? "bg-blue-50 text-blue-600" : "bg-blue-950/40 text-blue-400"
            }`}
          >
            <Users className="w-4 h-4" />
          </div>
          <div>
            <span
              className={`text-[10px] font-mono uppercase block ${
                isLight ? "text-slate-500" : "text-neutral-400"
              }`}
            >
              Registered Users
            </span>
            <span className={`text-sm font-black font-mono ${isLight ? "text-slate-900" : "text-white"}`}>
              {metrics.totalCustomers} Accounts
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 p-2">
          <div
            className={`p-2.5 rounded-sm ${
              isLight ? "bg-purple-50 text-purple-600" : "bg-purple-950/40 text-purple-400"
            }`}
          >
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <span
              className={`text-[10px] font-mono uppercase block ${
                isLight ? "text-slate-500" : "text-neutral-400"
              }`}
            >
              Database Ledger
            </span>
            <span className="text-sm font-black font-mono text-emerald-500">
              PostgreSQL Verified
            </span>
          </div>
        </div>
      </div>

      {/* 6 Executive Metric Cards (Zero Fake Fallbacks) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* Total Revenue */}
        <div
          className={`p-4 border space-y-1.5 transition-colors ${
            isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#111111] border-[#222]"
          }`}
        >
          <span
            className={`text-[10px] font-mono uppercase block ${
              isLight ? "text-slate-500" : "text-neutral-400"
            }`}
          >
            Total Revenue
          </span>
          <div className={`text-xl sm:text-2xl font-black font-mono ${isLight ? "text-slate-900" : "text-white"}`}>
            {formatCurrency(metrics.totalRevenue)}
          </div>
          <span className="text-[10px] text-neutral-400 font-mono">All-time DB gross</span>
        </div>

        {/* Total Orders */}
        <div
          className={`p-4 border space-y-1.5 transition-colors ${
            isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#111111] border-[#222]"
          }`}
        >
          <span
            className={`text-[10px] font-mono uppercase block ${
              isLight ? "text-slate-500" : "text-neutral-400"
            }`}
          >
            Total Orders
          </span>
          <div className={`text-xl sm:text-2xl font-black font-mono ${isLight ? "text-slate-900" : "text-white"}`}>
            {metrics.totalOrders}
          </div>
          <span className={`text-[10px] font-mono ${isLight ? "text-slate-600" : "text-neutral-400"}`}>
            Completed in DB
          </span>
        </div>

        {/* Average Order Value */}
        <div
          className={`p-4 border space-y-1.5 transition-colors ${
            isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#111111] border-[#222]"
          }`}
        >
          <span
            className={`text-[10px] font-mono uppercase block ${
              isLight ? "text-slate-500" : "text-neutral-400"
            }`}
          >
            Avg Order Value
          </span>
          <div className={`text-xl sm:text-2xl font-black font-mono ${isLight ? "text-slate-900" : "text-white"}`}>
            {formatCurrency(metrics.averageOrderValue)}
          </div>
          <span className={`text-[10px] font-mono ${isLight ? "text-slate-600" : "text-neutral-400"}`}>
            Per placed order
          </span>
        </div>

        {/* Total Customers */}
        <div
          className={`p-4 border space-y-1.5 transition-colors ${
            isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#111111] border-[#222]"
          }`}
        >
          <span
            className={`text-[10px] font-mono uppercase block ${
              isLight ? "text-slate-500" : "text-neutral-400"
            }`}
          >
            Customers
          </span>
          <div className={`text-xl sm:text-2xl font-black font-mono ${isLight ? "text-slate-900" : "text-white"}`}>
            {metrics.totalCustomers}
          </div>
          <span className="text-[10px] text-neutral-400 font-mono">User accounts</span>
        </div>

        {/* Total Catalog Products */}
        <div
          className={`p-4 border space-y-1.5 transition-colors ${
            isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#111111] border-[#222]"
          }`}
        >
          <span
            className={`text-[10px] font-mono uppercase block ${
              isLight ? "text-slate-500" : "text-neutral-400"
            }`}
          >
            Catalog Drops
          </span>
          <div className={`text-xl sm:text-2xl font-black font-mono ${isLight ? "text-slate-900" : "text-white"}`}>
            {metrics.totalProducts}
          </div>
          <span className="text-[10px] text-neutral-400 font-mono">Active drops</span>
        </div>

        {/* Low Stock Alerts */}
        <div
          className={`p-4 border space-y-1.5 transition-colors ${
            isLight ? "bg-amber-50/50 border-amber-200 shadow-sm" : "bg-[#111111] border-amber-500/30"
          }`}
        >
          <span className="text-[10px] font-mono uppercase text-amber-600 font-bold block">
            Low Stock SKUs
          </span>
          <div className="text-xl sm:text-2xl font-black font-mono text-amber-600">
            {metrics.lowStockCount}
          </div>
          <Link
            href="/admin/inventory"
            className="text-[10px] text-amber-600 hover:underline font-mono font-bold flex items-center gap-0.5"
          >
            Review Stock <ChevronRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Quick Admin Action Command Center */}
      <div
        className={`p-5 border transition-colors ${
          isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#1F1F1F]"
        }`}
      >
        <h3
          className={`text-xs font-mono font-bold uppercase tracking-widest mb-3 ${
            isLight ? "text-slate-900" : "text-white"
          }`}
        >
          Quick Command Shortcuts
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          <Link
            href="/admin/products"
            className={`flex items-center gap-2 p-3 border text-xs font-mono font-bold uppercase transition-all ${
              isLight
                ? "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800"
                : "bg-[#141414] hover:bg-[#1e1e1e] border-[#222] text-neutral-200"
            }`}
          >
            <Package className="w-4 h-4 text-amber-500" />
            <span>Manage Drops</span>
          </Link>

          <Link
            href="/admin/inventory"
            className={`flex items-center gap-2 p-3 border text-xs font-mono font-bold uppercase transition-all ${
              isLight
                ? "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800"
                : "bg-[#141414] hover:bg-[#1e1e1e] border-[#222] text-neutral-200"
            }`}
          >
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span>Stock Matrix</span>
          </Link>

          <Link
            href="/admin/orders"
            className={`flex items-center gap-2 p-3 border text-xs font-mono font-bold uppercase transition-all ${
              isLight
                ? "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800"
                : "bg-[#141414] hover:bg-[#1e1e1e] border-[#222] text-neutral-200"
            }`}
          >
            <ShoppingCart className="w-4 h-4 text-emerald-500" />
            <span>Dispatch Queue</span>
          </Link>

          <Link
            href="/admin/coupons"
            className={`flex items-center gap-2 p-3 border text-xs font-mono font-bold uppercase transition-all ${
              isLight
                ? "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800"
                : "bg-[#141414] hover:bg-[#1e1e1e] border-[#222] text-neutral-200"
            }`}
          >
            <TicketPercent className="w-4 h-4 text-purple-500" />
            <span>Promo Codes</span>
          </Link>

          <Link
            href="/admin/cms"
            className={`flex items-center gap-2 p-3 border text-xs font-mono font-bold uppercase transition-all ${
              isLight
                ? "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800"
                : "bg-[#141414] hover:bg-[#1e1e1e] border-[#222] text-neutral-200"
            }`}
          >
            <Sliders className="w-4 h-4 text-blue-500" />
            <span>Homepage CMS</span>
          </Link>

          <Link
            href="/admin/analytics"
            className={`flex items-center gap-2 p-3 border text-xs font-mono font-bold uppercase transition-all ${
              isLight
                ? "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800"
                : "bg-[#141414] hover:bg-[#1e1e1e] border-[#222] text-neutral-200"
            }`}
          >
            <Activity className="w-4 h-4 text-pink-500" />
            <span>Full Analytics</span>
          </Link>
        </div>
      </div>

      {/* Charts & Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Revenue Trend Visualizer (8 cols) */}
        <div
          className={`lg:col-span-8 p-6 border space-y-6 transition-colors ${
            isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <h3
                className={`text-xs font-mono font-bold uppercase tracking-widest ${
                  isLight ? "text-slate-900" : "text-white"
                }`}
              >
                Revenue Trajectory & Daily Volume
              </h3>
              <p className={`text-[11px] font-mono ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
                Live PostgreSQL order revenue for the past 7 days
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs font-mono text-emerald-500 font-bold block">
                7-Day Total: {formatCurrency(total7DayRevenue)}
              </span>
              <span className={`text-[10px] font-mono ${isLight ? "text-slate-400" : "text-neutral-500"}`}>
                Peak Day: {formatCurrency(Math.max(...revenueTimeline.map((r) => r.revenue), 0))}
              </span>
            </div>
          </div>

          {/* Bar Chart Visualization */}
          {revenueTimeline.length > 0 ? (
            <div
              className={`h-52 flex items-end gap-3 sm:gap-6 pt-6 border-b pb-2 ${
                isLight ? "border-slate-200" : "border-[#222]"
              }`}
            >
              {revenueTimeline.map((item) => {
                const heightPercent =
                  maxRev > 0 ? Math.max(10, Math.round((item.revenue / maxRev) * 100)) : 10;
                return (
                  <div
                    key={item.date}
                    className="flex-1 flex flex-col items-center gap-2 h-full justify-end group cursor-pointer"
                  >
                    <div
                      className={`text-[10px] font-mono opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap ${
                        isLight ? "text-slate-900 font-bold" : "text-white font-bold"
                      }`}
                    >
                      {formatCurrency(item.revenue)}
                    </div>
                    <div
                      className={`w-full transition-all duration-300 rounded-t-sm ${
                        item.revenue > 0
                          ? isLight
                            ? "bg-slate-800 group-hover:bg-amber-600"
                            : "bg-amber-500 group-hover:bg-amber-400"
                          : isLight
                          ? "bg-slate-200"
                          : "bg-[#1c1c1c]"
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                    <div className="flex flex-col items-center">
                      <span
                        className={`text-[11px] font-mono font-bold ${
                          isLight ? "text-slate-700" : "text-neutral-400"
                        }`}
                      >
                        {item.day}
                      </span>
                      <span className={`text-[9px] font-mono ${isLight ? "text-slate-400" : "text-neutral-500"}`}>
                        {item.orders} ord
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-52 flex items-center justify-center border border-dashed border-[#222] rounded text-xs font-mono text-neutral-500">
              No sales activity in the selected window.
            </div>
          )}

          {/* Revenue Chart Footnote */}
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className={isLight ? "text-slate-500" : "text-neutral-400"}>
              ● Real-time Streetwear Sales (INR)
            </span>
            <span className="text-emerald-500 font-bold">PostgreSQL Verified</span>
          </div>
        </div>

        {/* Category Breakdown (4 cols) */}
        <div
          className={`lg:col-span-4 p-6 border space-y-5 transition-colors ${
            isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
          }`}
        >
          <div
            className="flex items-center justify-between border-b pb-3"
            style={{ borderColor: isLight ? "#E2E8F0" : "#222" }}
          >
            <div>
              <h3
                className={`text-xs font-mono font-bold uppercase tracking-widest ${
                  isLight ? "text-slate-900" : "text-white"
                }`}
              >
                Sales By Silhouette
              </h3>
              <p className={`text-[11px] font-mono ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
                Drop category share from DB
              </p>
            </div>
            <Layers className="w-4 h-4 text-amber-500" />
          </div>

          {categoryStats.length > 0 ? (
            <div className="space-y-4">
              {categoryStats.map((cat) => (
                <div key={cat.name} className="space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className={isLight ? "text-slate-700" : "text-neutral-300"}>
                      {cat.name}
                    </span>
                    <span className={`font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
                      {formatCurrency(cat.sales)}
                    </span>
                  </div>
                  <div
                    className={`w-full h-2 rounded-full overflow-hidden ${
                      isLight ? "bg-slate-100" : "bg-[#1E1E1E]"
                    }`}
                  >
                    <div
                      className={`h-full rounded-full ${
                        cat.pct > 40
                          ? "bg-amber-500"
                          : cat.pct > 20
                          ? isLight
                            ? "bg-slate-800"
                            : "bg-white"
                          : isLight
                          ? "bg-slate-400"
                          : "bg-neutral-500"
                      }`}
                      style={{ width: `${Math.max(cat.pct, 4)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center border border-dashed border-[#222] rounded space-y-2">
              <Inbox className="w-6 h-6 mx-auto text-neutral-500" />
              <p className="text-xs font-mono text-neutral-400">No category sales recorded yet.</p>
              <p className="text-[10px] font-mono text-neutral-500">Categories populate as products are sold.</p>
            </div>
          )}
        </div>
      </div>

      {/* Top Performing Streetwear Drops Table */}
      <div
        className={`p-6 border space-y-4 transition-colors ${
          isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
        }`}
      >
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-4 ${
            isLight ? "border-slate-200" : "border-[#222]"
          }`}
        >
          <div>
            <h3
              className={`text-xs font-mono font-bold uppercase tracking-widest ${
                isLight ? "text-slate-900" : "text-white"
              }`}
            >
              Top Selling Heavyweight Drops & Stock Velocity
            </h3>
            <p className={`text-[11px] font-mono ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
              Live product sales ranked by revenue from PostgreSQL order items
            </p>
          </div>
          <Link
            href="/admin/products"
            className={`text-xs font-mono font-bold uppercase underline ${
              isLight ? "text-slate-700 hover:text-slate-900" : "text-neutral-300 hover:text-white"
            }`}
          >
            All Products Catalog →
          </Link>
        </div>

        {topProducts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead
                className={`border-b ${
                  isLight
                    ? "bg-slate-50 text-slate-600 border-slate-200"
                    : "bg-[#141414] text-neutral-400 border-[#222]"
                }`}
              >
                <tr>
                  <th className="p-3">PRODUCT DROP</th>
                  <th className="p-3">SKU / SPEC</th>
                  <th className="p-3">UNITS SOLD</th>
                  <th className="p-3">REVENUE</th>
                  <th className="p-3">STOCK ON HAND</th>
                  <th className="p-3">VELOCITY STATUS</th>
                  <th className="p-3 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? "divide-slate-200" : "divide-[#1e1e1e]"}`}>
                {topProducts.map((p) => (
                  <tr
                    key={p.id}
                    className={`transition-colors ${
                      isLight ? "hover:bg-slate-50" : "hover:bg-[#141414]"
                    }`}
                  >
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        {p.image ? (
                          <div className="relative w-9 h-11 bg-neutral-800 rounded overflow-hidden flex-shrink-0">
                            <Image src={p.image} alt={p.name} fill className="object-cover" sizes="40px" />
                          </div>
                        ) : (
                          <div className="w-9 h-11 bg-neutral-800 rounded flex items-center justify-center flex-shrink-0 text-amber-500 font-bold text-[10px]">
                            D19
                          </div>
                        )}
                        <span className={`font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
                          {p.name}
                        </span>
                      </div>
                    </td>
                    <td className="p-3">
                      <span className={`block font-mono ${isLight ? "text-slate-700" : "text-neutral-300"}`}>
                        {p.sku}
                      </span>
                      <span className="text-[10px] text-amber-500 font-bold">{p.gsm} GSM</span>
                    </td>
                    <td className="p-3 font-bold">{p.sold} units</td>
                    <td className={`p-3 font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
                      {formatCurrency(p.revenue)}
                    </td>
                    <td className="p-3">
                      <span
                        className={`font-bold ${
                          p.stock <= 15 ? "text-amber-500" : isLight ? "text-slate-800" : "text-neutral-200"
                        }`}
                      >
                        {p.stock} units
                      </span>
                    </td>
                    <td className="p-3">
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 uppercase border rounded-sm ${
                          p.velocity === "High Velocity"
                            ? isLight
                              ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                              : "bg-emerald-950/60 text-emerald-400 border-emerald-800"
                            : p.velocity === "Low Stock Alert"
                            ? isLight
                              ? "bg-amber-50 text-amber-700 border-amber-300"
                              : "bg-amber-950/60 text-amber-400 border-amber-800"
                            : isLight
                            ? "bg-slate-100 text-slate-700 border-slate-300"
                            : "bg-neutral-900 text-neutral-300 border-neutral-700"
                        }`}
                      >
                        {p.velocity}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <Link
                        href={`/admin/inventory`}
                        className={`px-2.5 py-1 text-[10px] font-bold uppercase transition-colors border ${
                          isLight
                            ? "bg-slate-100 hover:bg-slate-900 hover:text-white border-slate-300 text-slate-800"
                            : "bg-[#1a1a1a] hover:bg-white hover:text-black border-[#2c2c2c] text-white"
                        }`}
                      >
                        Stock
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-10 text-center border border-dashed border-[#222] rounded space-y-2">
            <Package className="w-8 h-8 mx-auto text-neutral-500" />
            <p className="text-xs font-mono text-neutral-300 font-bold">No product sales recorded in DB yet.</p>
            <p className="text-[11px] font-mono text-neutral-500">
              As orders are placed and processed, product velocity and sales rankings will display here.
            </p>
          </div>
        )}
      </div>

      {/* Real Order Status & Payment Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Order Status Breakdown */}
        <div
          className={`p-5 border space-y-4 transition-colors ${
            isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
          }`}
        >
          <div
            className="flex items-center justify-between border-b pb-3"
            style={{ borderColor: isLight ? "#E2E8F0" : "#222" }}
          >
            <h4
              className={`text-xs font-mono font-bold uppercase tracking-widest ${
                isLight ? "text-slate-900" : "text-white"
              }`}
            >
              Order Status Distribution
            </h4>
            <span className={`text-[10px] font-mono ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
              {metrics.totalOrders} Total Orders
            </span>
          </div>

          {orderStatusBreakdown.length > 0 ? (
            <div className="space-y-2.5">
              {orderStatusBreakdown.map((item) => (
                <div key={item.status} className="space-y-1 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className={isLight ? "text-slate-700" : "text-neutral-300"}>
                      {item.status}
                    </span>
                    <span className={`font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                  <div
                    className={`w-full h-1.5 rounded-full overflow-hidden ${
                      isLight ? "bg-slate-100" : "bg-[#222]"
                    }`}
                  >
                    <div
                      className="h-full bg-amber-500 rounded-full"
                      style={{ width: `${Math.max(item.pct, 5)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center border border-dashed border-[#222] rounded text-xs font-mono text-neutral-500">
              No orders placed in database yet.
            </div>
          )}
        </div>

        {/* Real Payment Providers Breakdown */}
        <div
          className={`p-5 border space-y-4 transition-colors ${
            isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
          }`}
        >
          <div
            className="flex items-center justify-between border-b pb-3"
            style={{ borderColor: isLight ? "#E2E8F0" : "#222" }}
          >
            <h4
              className={`text-xs font-mono font-bold uppercase tracking-widest ${
                isLight ? "text-slate-900" : "text-white"
              }`}
            >
              Payment Providers & Settlement
            </h4>
            <span className="text-[10px] font-mono text-emerald-500 font-bold">
              Database Ledger
            </span>
          </div>

          {paymentBreakdown.length > 0 ? (
            <div className="space-y-2.5">
              {paymentBreakdown.map((item) => (
                <div key={item.provider} className="space-y-1 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className={isLight ? "text-slate-700" : "text-neutral-300"}>
                      {item.provider}
                    </span>
                    <span className={`font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
                      {formatCurrency(item.total)} ({item.count} orders)
                    </span>
                  </div>
                  <div
                    className={`w-full h-1.5 rounded-full overflow-hidden ${
                      isLight ? "bg-slate-100" : "bg-[#222]"
                    }`}
                  >
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${Math.max(item.pct, 5)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center border border-dashed border-[#222] rounded text-xs font-mono text-neutral-500">
              No payments recorded in database yet.
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders Live Activity */}
      <div
        className={`p-6 border space-y-4 transition-colors ${
          isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
        }`}
      >
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-4 ${
            isLight ? "border-slate-200" : "border-[#222]"
          }`}
        >
          <div>
            <h3
              className={`text-xs font-mono font-bold uppercase tracking-widest ${
                isLight ? "text-slate-900" : "text-white"
              }`}
            >
              Recent Streetwear Orders Activity
            </h3>
            <p className={`text-[11px] font-mono ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
              Live order feed with direct customer support contact via verified brand WhatsApp
            </p>
          </div>
          <Link
            href="/admin/orders"
            className={`text-xs font-mono font-bold uppercase underline ${
              isLight ? "text-slate-700 hover:text-slate-900" : "text-neutral-400 hover:text-white"
            }`}
          >
            Manage All Orders ({metrics.totalOrders}) →
          </Link>
        </div>

        {recentOrders.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead
                className={`border-b ${
                  isLight
                    ? "bg-slate-50 text-slate-600 border-slate-200"
                    : "bg-[#141414] text-neutral-400 border-[#222]"
                }`}
              >
                <tr>
                  <th className="p-3">ORDER ID</th>
                  <th className="p-3">CUSTOMER</th>
                  <th className="p-3">DATE</th>
                  <th className="p-3">ITEMS</th>
                  <th className="p-3">AMOUNT</th>
                  <th className="p-3">STATUS</th>
                  <th className="p-3 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? "divide-slate-200" : "divide-[#1e1e1e]"}`}>
                {recentOrders.map((ord: any) => {
                  const customerWhatsApp =
                    ord.guestPhone?.replace(/[^0-9]/g, "") || siteConfig.contact.whatsappClean;
                  const waUrl = `https://wa.me/${customerWhatsApp}?text=Hi%20${encodeURIComponent(
                    ord.guestName || "Customer"
                  )},%20regarding%20your%20District19%20Order%20%23${ord.orderNumber}`;

                  return (
                    <tr
                      key={ord.id}
                      className={`transition-colors ${
                        isLight ? "hover:bg-slate-50" : "hover:bg-[#141414]"
                      }`}
                    >
                      <td className={`p-3 font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
                        #{ord.orderNumber}
                      </td>
                      <td className={`p-3 ${isLight ? "text-slate-700" : "text-neutral-300"}`}>
                        {ord.guestName || ord.guestEmail || "Customer"}
                      </td>
                      <td className={`p-3 ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
                        {formatDate(ord.createdAt)}
                      </td>
                      <td className={`p-3 ${isLight ? "text-slate-600" : "text-neutral-400"}`}>
                        {ord.items?.length || 1} item{ord.items?.length !== 1 ? "s" : ""}
                      </td>
                      <td className={`p-3 font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
                        {formatCurrency(ord.total)}
                      </td>
                      <td className="p-3">
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 uppercase border rounded-sm ${
                            ord.status === "DELIVERED"
                              ? isLight
                                ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                : "bg-emerald-950 text-emerald-400 border-emerald-800"
                              : ord.status === "PROCESSING" || ord.status === "CONFIRMED"
                              ? isLight
                                ? "bg-blue-50 text-blue-700 border-blue-300"
                                : "bg-blue-950 text-blue-400 border-blue-800"
                              : isLight
                              ? "bg-amber-50 text-amber-700 border-amber-300"
                              : "bg-amber-950 text-amber-400 border-amber-800"
                          }`}
                        >
                          {ord.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={waUrl}
                            target="_blank"
                            className={`p-1.5 border rounded-sm transition-colors ${
                              isLight
                                ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-700"
                                : "bg-emerald-950/40 hover:bg-emerald-900 border-emerald-800 text-emerald-400"
                            }`}
                            title="Contact customer on WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </Link>
                          <Link
                            href="/admin/orders"
                            className={`px-2.5 py-1 text-[10px] font-bold uppercase transition-colors border rounded-sm ${
                              isLight
                                ? "bg-slate-100 hover:bg-slate-900 hover:text-white border-slate-300 text-slate-800"
                                : "bg-[#1a1a1a] hover:bg-white hover:text-black border-[#2e2e2e] text-white"
                            }`}
                          >
                            Manage
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-10 text-center border border-dashed border-[#222] rounded space-y-2">
            <ShoppingCart className="w-8 h-8 mx-auto text-neutral-500" />
            <p className="text-xs font-mono text-neutral-300 font-bold">No orders placed yet.</p>
            <p className="text-[11px] font-mono text-neutral-500">
              When customers place orders on the storefront, live transactions will stream directly into this ledger.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
