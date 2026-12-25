"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Search, ExternalLink } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "REGISTERED" | "GUEST">("ALL");

  useEffect(() => {
    fetch("/api/admin/customers")
      .then((res) => res.json())
      .then((data) => {
        if (data.customers) setCustomers(data.customers);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const filtered = customers.filter((c) => {
    if (typeFilter !== "ALL" && c.customerType !== typeFilter) return false;
    const q = search.toLowerCase();
    return (
      (c.name || "").toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q) ||
      (c.phone || "").toLowerCase().includes(q)
    );
  });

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

      {/* Filter & Search Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="SEARCH CUSTOMERS BY NAME, EMAIL, OR PHONE..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#111111] border border-[#222] pl-10 pr-4 py-2.5 text-xs font-mono uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-white"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#111111] border border-[#222]">
          {(["ALL", "REGISTERED", "GUEST"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 text-[11px] font-mono font-bold uppercase transition-colors ${
                typeFilter === t
                  ? "bg-white text-black font-black"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Customers Table */}
      <div className="border border-[#222] bg-[#0E0E0E] overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead className="bg-[#141414] text-neutral-400 border-b border-[#222]">
            <tr>
              <th className="p-3">CUSTOMER NAME</th>
              <th className="p-3">TYPE</th>
              <th className="p-3">EMAIL</th>
              <th className="p-3">PHONE</th>
              <th className="p-3">ORDERS</th>
              <th className="p-3">LIFETIME SPEND</th>
              <th className="p-3">LAST LOGIN</th>
              <th className="p-3 text-right">ACTION</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1c1c1c]">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-neutral-500">
                  Loading customers...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-neutral-500">
                  No customers found.
                </td>
              </tr>
            ) : (
              filtered.map((c) => {
                const searchQuery =
                  c.email && c.email !== "N/A" ? c.email : c.phone !== "N/A" ? c.phone : c.name;
                return (
                  <tr key={c.id} className="hover:bg-[#141414] transition-colors">
                    <td className="p-3 font-bold text-white uppercase">{c.name}</td>
                    <td className="p-3">
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 uppercase border ${
                          c.customerType === "REGISTERED"
                            ? "bg-emerald-950 text-emerald-400 border-emerald-800"
                            : "bg-amber-950 text-amber-400 border-amber-800"
                        }`}
                      >
                        {c.customerType}
                      </span>
                    </td>
                    <td className="p-3 text-neutral-300">{c.email}</td>
                    <td className="p-3 text-neutral-400">{c.phone || "N/A"}</td>
                    <td className="p-3 font-bold text-white">{c.orderCount ?? 0}</td>
                    <td className="p-3 font-bold text-emerald-400">
                      {formatCurrency(c.totalSpent ?? 0)}
                    </td>
                    <td className="p-3 text-neutral-400">
                      {c.lastLoginAt ? formatDate(c.lastLoginAt) : "—"}
                    </td>
                    <td className="p-3 text-right">
                      <Link
                        href={`/admin/orders?search=${encodeURIComponent(searchQuery || "")}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#181818] hover:bg-white hover:text-black border border-[#2a2a2a] text-[10px] font-bold uppercase text-white transition-colors"
                      >
                        <span>Orders</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
