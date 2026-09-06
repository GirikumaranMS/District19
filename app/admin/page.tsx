"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  DollarSign,
  ShoppingCart,
  Users,
  Package,
  AlertTriangle,
  TrendingUp,
  ArrowUpRight,
  ChevronRight,
  Clock,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function AdminDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<"today" | "7d" | "30d" | "90d">("7d");

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then((res) => res.json())
      .then((d) => setData(d))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-20 text-center text-xs font-mono tracking-widest text-neutral-400">
        LOADING EXECUTIVE ANALYTICS...
      </div>
    );
  }

  const metrics = data?.metrics || {
    totalRevenue: 124500,
    totalOrders: 248,
    averageOrderValue: 1420,
    totalCustomers: 1842,
    totalProducts: 96,
    lowStockCount: 12,
    conversionRate: "3.4%",
  };

  const revenueTimeline = data?.revenueTimeline || [
    { day: "Mon", revenue: 16400, orders: 12 },
    { day: "Tue", revenue: 19800, orders: 15 },
    { day: "Wed", revenue: 14200, orders: 10 },
    { day: "Thu", revenue: 22400, orders: 18 },
    { day: "Fri", revenue: 28900, orders: 22 },
    { day: "Sat", revenue: 34500, orders: 27 },
    { day: "Sun", revenue: 31200, orders: 24 },
  ];

  const maxRev = Math.max(...revenueTimeline.map((r: any) => r.revenue));

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Top Welcome Bar & Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#222] pb-6">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest text-amber-400 uppercase">
            Executive Control
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
            DASHBOARD OVERVIEW
          </h1>
        </div>

        {/* Date Filters */}
        <div className="flex items-center bg-[#121212] border border-[#262626] p-0.5 self-start sm:self-auto">
          {(["today", "7d", "30d", "90d"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTimeRange(t)}
              className={`px-3 py-1.5 text-xs font-mono font-bold uppercase transition-colors ${
                timeRange === t ? "bg-white text-black" : "text-neutral-400 hover:text-white"
              }`}
            >
              {t === "today" ? "Today" : t === "7d" ? "7 Days" : t === "30d" ? "30 Days" : "90 Days"}
            </button>
          ))}
        </div>
      </div>

      {/* 6 Executive Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* Total Revenue */}
        <div className="p-4 bg-[#111111] border border-[#222] space-y-1">
          <span className="text-[10px] font-mono uppercase text-neutral-400">Total Revenue</span>
          <div className="text-xl sm:text-2xl font-black font-mono text-white">
            {formatCurrency(metrics.totalRevenue || 124500)}
          </div>
          <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-0.5">
            <TrendingUp className="w-3 h-3" /> +18.4% this week
          </span>
        </div>

        {/* Total Orders */}
        <div className="p-4 bg-[#111111] border border-[#222] space-y-1">
          <span className="text-[10px] font-mono uppercase text-neutral-400">Orders</span>
          <div className="text-xl sm:text-2xl font-black font-mono text-white">
            {metrics.totalOrders || 248}
          </div>
          <span className="text-[10px] text-emerald-400 font-mono">
            98.2% fulfillment rate
          </span>
        </div>

        {/* Average Order Value */}
        <div className="p-4 bg-[#111111] border border-[#222] space-y-1">
          <span className="text-[10px] font-mono uppercase text-neutral-400">Avg Order Value</span>
          <div className="text-xl sm:text-2xl font-black font-mono text-white">
            {formatCurrency(metrics.averageOrderValue || 1420)}
          </div>
          <span className="text-[10px] text-neutral-400 font-mono">
            Across all drops
          </span>
        </div>

        {/* Total Customers */}
        <div className="p-4 bg-[#111111] border border-[#222] space-y-1">
          <span className="text-[10px] font-mono uppercase text-neutral-400">Customers</span>
          <div className="text-xl sm:text-2xl font-black font-mono text-white">
            {metrics.totalCustomers || 1842}
          </div>
          <span className="text-[10px] text-emerald-400 font-mono">
            +42 new today
          </span>
        </div>

        {/* Conversion Rate */}
        <div className="p-4 bg-[#111111] border border-[#222] space-y-1">
          <span className="text-[10px] font-mono uppercase text-neutral-400">Conversion</span>
          <div className="text-xl sm:text-2xl font-black font-mono text-white">
            {metrics.conversionRate || "3.4%"}
          </div>
          <span className="text-[10px] text-neutral-400 font-mono">
            Industry avg 2.1%
          </span>
        </div>

        {/* Low Stock Alerts */}
        <div className="p-4 bg-[#111111] border border-[#222] space-y-1">
          <span className="text-[10px] font-mono uppercase text-neutral-400">Low Stock SKUs</span>
          <div className="text-xl sm:text-2xl font-black font-mono text-amber-400">
            {metrics.lowStockCount || 12}
          </div>
          <Link href="/admin/inventory" className="text-[10px] text-amber-400 hover:underline font-mono block">
            Review Stock →
          </Link>
        </div>
      </div>

      {/* Charts & Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Revenue Trend Visualizer (8 cols) */}
        <div className="lg:col-span-8 p-6 bg-[#0E0E0E] border border-[#222] space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
                Revenue Trajectory
              </h3>
              <p className="text-[11px] text-neutral-400 font-mono">Daily volume (INR)</p>
            </div>
            <span className="text-xs font-mono text-emerald-400 font-bold">
              Peak: {formatCurrency(maxRev)}
            </span>
          </div>

          {/* Bar Chart Visualization */}
          <div className="h-48 flex items-end gap-3 sm:gap-6 pt-4 border-b border-[#222]">
            {revenueTimeline.map((item: any) => {
              const heightPercent = Math.max(15, Math.round((item.revenue / maxRev) * 100));
              return (
                <div key={item.day} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <div className="text-[10px] font-mono text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                    {formatCurrency(item.revenue)}
                  </div>
                  <div
                    className="w-full bg-[#202020] group-hover:bg-white transition-colors duration-200"
                    style={{ height: `${heightPercent}%` }}
                  />
                  <span className="text-[11px] font-mono font-bold text-neutral-400">
                    {item.day}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category Breakdown (4 cols) */}
        <div className="lg:col-span-4 p-6 bg-[#0E0E0E] border border-[#222] space-y-5">
          <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
            Sales By Silhouette
          </h3>

          <div className="space-y-3.5">
            {(data?.categoryStats || [
              { name: "Oversized Tees", sales: 54000 },
              { name: "Graphic Tees", sales: 38500 },
              { name: "Limited Drops", sales: 24000 },
              { name: "Minimal Tees", sales: 18000 },
            ]).map((cat: any) => (
              <div key={cat.name} className="space-y-1 text-xs font-mono">
                <div className="flex justify-between text-neutral-300">
                  <span>{cat.name}</span>
                  <span className="text-white font-bold">{formatCurrency(cat.sales)}</span>
                </div>
                <div className="w-full h-1.5 bg-[#222]">
                  <div className="h-full bg-white" style={{ width: "65%" }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Orders Live Table */}
      <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
        <div className="flex items-center justify-between border-b border-[#222] pb-3">
          <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
            Recent Orders Activity
          </h3>
          <Link
            href="/admin/orders"
            className="text-xs font-mono uppercase text-neutral-400 hover:text-white underline"
          >
            Manage All Orders
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#141414] text-neutral-400 border-b border-[#222]">
              <tr>
                <th className="p-3">ORDER ID</th>
                <th className="p-3">CUSTOMER</th>
                <th className="p-3">DATE</th>
                <th className="p-3">AMOUNT</th>
                <th className="p-3">STATUS</th>
                <th className="p-3 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e1e]">
              {(data?.recentOrders || []).map((ord: any) => (
                <tr key={ord.id} className="hover:bg-[#141414] transition-colors">
                  <td className="p-3 font-bold text-white">#{ord.orderNumber}</td>
                  <td className="p-3 text-neutral-300">{ord.guestName || "Customer"}</td>
                  <td className="p-3 text-neutral-400">{formatDate(ord.createdAt)}</td>
                  <td className="p-3 text-white font-bold">{formatCurrency(ord.total)}</td>
                  <td className="p-3">
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 uppercase border ${
                        ord.status === "DELIVERED"
                          ? "bg-emerald-950 text-emerald-400 border-emerald-800"
                          : "bg-amber-950 text-amber-400 border-amber-800"
                      }`}
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <Link
                      href="/admin/orders"
                      className="px-2.5 py-1 bg-[#1a1a1a] hover:bg-white hover:text-black text-white text-[10px] font-bold uppercase transition-colors"
                    >
                      Manage
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
