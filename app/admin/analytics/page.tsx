"use client";

import React, { useState, useEffect } from "react";
import { DollarSign, ShoppingBag, Users, AlertTriangle } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then((res) => res.json())
      .then((d) => setData(d))
      .catch((err) => console.error("Analytics fetch error:", err))
      .finally(() => setLoading(false));
  }, []);

  const metrics = data?.metrics || {};
  const topProducts: Array<{ name: string; sales: number; units: number }> = data?.topProducts || [];

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Financial Intelligence & Catalog Analytics
        </span>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
          PERFORMANCE ANALYTICS
        </h1>
      </div>

      {/* Top Real DB Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-1">
          <div className="flex items-center justify-between text-neutral-400">
            <span className="text-xs font-mono uppercase">Gross Order Revenue</span>
            <DollarSign className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black font-mono text-white">
            {loading ? "..." : formatCurrency(metrics.totalRevenue ?? 0)}
          </div>
          <span className="text-[10px] text-neutral-500 font-mono">Real-time DB orders</span>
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
            {metrics.totalOrders ?? 0} total placed orders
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

      {/* Top Products Table */}
      <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
        <div className="flex items-center justify-between border-b border-[#222] pb-3">
          <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
            Top Streetwear Drops By Revenue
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
              No product sales recorded yet.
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
                  <tr key={p.name} className="hover:bg-[#141414] transition-colors">
                    <td className="p-3 font-bold text-white uppercase">{p.name}</td>
                    <td className="p-3 text-neutral-300">{p.units} units</td>
                    <td className="p-3 text-right font-bold text-white">{formatCurrency(p.sales)}</td>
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
