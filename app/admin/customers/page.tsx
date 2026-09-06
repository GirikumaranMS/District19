"use client";

import React, { useState, useEffect } from "react";
import { Search, Mail, Phone, Calendar, ShoppingBag } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/admin/customers")
      .then((res) => res.json())
      .then((data) => {
        if (data.customers) setCustomers(data.customers);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Audience Database
        </span>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
          CUSTOMERS MANAGEMENT ({customers.length})
        </h1>
      </div>

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="SEARCH CUSTOMERS BY NAME OR EMAIL..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-[#111111] border border-[#222] pl-10 pr-4 py-2.5 text-xs font-mono uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-white"
        />
      </div>

      {/* Customers Table */}
      <div className="border border-[#222] bg-[#0E0E0E] overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead className="bg-[#141414] text-neutral-400 border-b border-[#222]">
            <tr>
              <th className="p-3">CUSTOMER NAME</th>
              <th className="p-3">EMAIL</th>
              <th className="p-3">PHONE</th>
              <th className="p-3">ORDERS</th>
              <th className="p-3">LIFETIME SPEND</th>
              <th className="p-3">JOINED DATE</th>
              <th className="p-3">STATUS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1c1c1c]">
            {filtered.map((c) => (
              <tr key={c.id} className="hover:bg-[#141414] transition-colors">
                <td className="p-3 font-bold text-white uppercase">{c.name}</td>
                <td className="p-3 text-neutral-300">{c.email}</td>
                <td className="p-3 text-neutral-400">{c.phone || "N/A"}</td>
                <td className="p-3 font-bold text-white">{c.orderCount || 1}</td>
                <td className="p-3 font-bold text-emerald-400">{formatCurrency(c.totalSpent || 2998)}</td>
                <td className="p-3 text-neutral-400">{formatDate(c.createdAt)}</td>
                <td className="p-3">
                  <span className="text-[9px] font-bold px-2 py-0.5 uppercase bg-emerald-950 text-emerald-400 border border-emerald-800">
                    ACTIVE
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
