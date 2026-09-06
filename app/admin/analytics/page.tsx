"use client";

import React, { useState, useEffect } from "react";
import { BarChart3, TrendingUp, DollarSign, ShoppingBag, Users, ArrowUpRight } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then((res) => res.json())
      .then((d) => setData(d))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const topProducts = [
    { name: "District19 Heavyweight Oversized Tee", sales: 42800, units: 28, growth: "+24%" },
    { name: "District19 Street Code Graphic Tee", sales: 34975, units: 25, growth: "+18%" },
    { name: "District19 19/19 Limited Edition Drop", sales: 27184, units: 16, growth: "+31%" },
    { name: "District19 Core Minimalist Tee", sales: 19980, units: 20, growth: "+12%" },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Financial Intelligence
        </span>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
          PERFORMANCE & CONVERSION ANALYTICS
        </h1>
      </div>

      {/* Top Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-1">
          <span className="text-xs font-mono uppercase text-neutral-400">Total Net Volume</span>
          <div className="text-2xl font-black font-mono text-white">₹1,24,500</div>
          <span className="text-[10px] text-emerald-400 font-mono">Top performing month</span>
        </div>

        <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-1">
          <span className="text-xs font-mono uppercase text-neutral-400">Average Order Value</span>
          <div className="text-2xl font-black font-mono text-white">₹1,420</div>
          <span className="text-[10px] text-neutral-400 font-mono">2.1 items per cart</span>
        </div>

        <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-1">
          <span className="text-xs font-mono uppercase text-neutral-400">Storefront Conversion</span>
          <div className="text-2xl font-black font-mono text-white">3.4%</div>
          <span className="text-[10px] text-emerald-400 font-mono">+0.8% vs last month</span>
        </div>

        <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-1">
          <span className="text-xs font-mono uppercase text-neutral-400">Return Rate</span>
          <div className="text-2xl font-black font-mono text-emerald-400">1.8%</div>
          <span className="text-[10px] text-neutral-400 font-mono">Industry low</span>
        </div>
      </div>

      {/* Top Products Table */}
      <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
        <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-3">
          Top Streetwear Drops By Revenue
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#141414] text-neutral-400 border-b border-[#222]">
              <tr>
                <th className="p-3">PRODUCT</th>
                <th className="p-3">UNITS SOLD</th>
                <th className="p-3">TOTAL REVENUE</th>
                <th className="p-3 text-right">MOMENTUM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c1c1c]">
              {topProducts.map((p) => (
                <tr key={p.name} className="hover:bg-[#141414] transition-colors">
                  <td className="p-3 font-bold text-white uppercase">{p.name}</td>
                  <td className="p-3 text-neutral-300">{p.units} units</td>
                  <td className="p-3 font-bold text-white">{formatCurrency(p.sales)}</td>
                  <td className="p-3 text-right text-emerald-400 font-bold">{p.growth}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
