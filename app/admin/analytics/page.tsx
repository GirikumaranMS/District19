"use client";

import React, { useState, useEffect, useCallback } from "react";
import { DollarSign, ShoppingBag, Users, AlertTriangle, RefreshCw, Activity } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

type RangeOption = "today" | "7d" | "30d" | "90d";

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState<RangeOption>("30d");
  const [livePolling, setLivePolling] = useState(true);

  const loadAnalytics = useCallback(
    (range: RangeOption, silent = false) => {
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
    },
    []
  );

  useEffect(() => {
    loadAnalytics(timeRange);
  }, [timeRange, loadAnalytics]);

  useEffect(() => {
    if (!livePolling) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadAnalytics(timeRange, true);
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [livePolling, timeRange, loadAnalytics]);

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
      ? "Today"
      : timeRange === "7d"
        ? "Last 7 Days"
        : timeRange === "30d"
          ? "Last 30 Days"
          : "Last 90 Days";

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#222] pb-6">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
            Financial Intelligence & Catalog Analytics
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
            PERFORMANCE ANALYTICS
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setLivePolling((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-[11px] font-mono font-bold uppercase transition-colors ${
              livePolling
                ? "bg-emerald-950/60 border-emerald-700 text-emerald-400"
                : "bg-[#141414] border-[#262626] text-neutral-400"
            }`}
          >
            <Activity className={`w-3.5 h-3.5 ${livePolling ? "animate-pulse" : ""}`} />
            <span>{livePolling ? "Live 15s" : "Paused"}</span>
          </button>

          <button
            type="button"
            onClick={() => loadAnalytics(timeRange)}
            disabled={isRefreshing}
            className="p-2 bg-[#141414] hover:bg-[#1f1f1f] border border-[#262626] text-neutral-300"
            title="Refresh Analytics"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin text-amber-500" : ""}`} />
          </button>

          <div className="flex items-center border border-[#262626] bg-[#121212] p-0.5">
            {(["today", "7d", "30d", "90d"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTimeRange(t)}
                className={`px-3 py-1.5 text-xs font-mono font-bold uppercase transition-all ${
                  timeRange === t
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {t === "today" ? "Today" : t === "7d" ? "7 Days" : t === "30d" ? "30 Days" : "90 Days"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Top Real DB Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-1">
          <div className="flex items-center justify-between text-neutral-400">
            <span className="text-xs font-mono uppercase">Gross Revenue ({rangeLabel})</span>
            <DollarSign className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black font-mono text-white">
            {loading ? "..." : formatCurrency(metrics.totalRevenue ?? 0)}
          </div>
          <span className="text-[10px] text-neutral-500 font-mono">
            All-time: {formatCurrency(metrics.allTimeRevenue ?? metrics.totalRevenue ?? 0)}
          </span>
        </div>

        <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-1">
          <div className="flex items-center justify-between text-neutral-400">
            <span className="text-xs font-mono uppercase">Average Order Value</span>
            <ShoppingBag className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-white">
            {loading ? "..." : formatCurrency(metrics.averageOrderValue ?? 0)}
          </div>
          <span className="text-[10px] text-neutral-500 font-mono">
            {metrics.totalOrders ?? 0} orders in {rangeLabel.toLowerCase()}
          </span>
        </div>

        <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-1">
          <div className="flex items-center justify-between text-neutral-400">
            <span className="text-xs font-mono uppercase">Registered Customers</span>
            <Users className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-black font-mono text-white">
            {loading ? "..." : (metrics.totalCustomers ?? 0)}
          </div>
          <span className="text-[10px] text-neutral-500 font-mono">User accounts in DB</span>
        </div>

        <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-1">
          <div className="flex items-center justify-between text-neutral-400">
            <span className="text-xs font-mono uppercase">Low Stock SKUs</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black font-mono text-amber-400">
            {loading ? "..." : (metrics.lowStockCount ?? 0)}
          </div>
          <span className="text-[10px] text-neutral-500 font-mono">Variants ≤ 15 units</span>
        </div>
      </div>

      {/* Category Revenue Share */}
      {categoryStats.length > 0 && (
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
          <div className="flex items-center justify-between border-b border-[#222] pb-3">
            <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
              Revenue By Category ({rangeLabel})
            </h3>
            <span className="text-[10px] font-mono text-neutral-500">Excludes cancelled orders</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categoryStats.map((cat) => (
              <div key={cat.name} className="p-4 bg-[#141414] border border-[#222] space-y-1.5 font-mono">
                <div className="text-xs font-bold text-white uppercase">{cat.name}</div>
                <div className="text-lg font-black text-amber-400">{formatCurrency(cat.sales)}</div>
                <div className="text-[10px] text-neutral-400">
                  {cat.units} units · {cat.pct}% share
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Products Table */}
      <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
        <div className="flex items-center justify-between border-b border-[#222] pb-3">
          <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
            Top Streetwear Drops By Revenue ({rangeLabel})
          </h3>
          <span className="text-[10px] font-mono text-neutral-500">Live DB Ledger</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs font-mono text-neutral-500">
            Loading sales ledger...
          </div>
        ) : topProducts.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-[#222] rounded space-y-2">
            <p className="text-xs font-mono text-neutral-400">
              No product sales recorded in this period.
            </p>
            <p className="text-[11px] font-mono text-neutral-600">
              Top performing drops will populate here as customer orders are fulfilled.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#141414] text-neutral-400 border-b border-[#222]">
                <tr>
                  <th className="p-3">PRODUCT</th>
                  <th className="p-3">UNITS SOLD</th>
                  <th className="p-3 text-right">TOTAL REVENUE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1c1c1c]">
                {topProducts.map((p) => (
                  <tr key={p.id || p.name} className="hover:bg-[#141414] transition-colors">
                    <td className="p-3 font-bold text-white uppercase">{p.name}</td>
                    <td className="p-3 text-neutral-300">{p.sold ?? 0} units</td>
                    <td className="p-3 text-right font-bold text-white">{formatCurrency(p.revenue ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
