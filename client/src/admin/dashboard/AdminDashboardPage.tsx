import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AlertTriangle, Factory, IndianRupee, PackageCheck } from "lucide-react";
import { adminApi } from "@/services/api";

export default function AdminDashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => adminApi.getDashboard(),
  });

  if (isLoading) {
    return <div className="py-12 text-xs font-mono text-neutral-400">Loading operations KPIs...</div>;
  }

  if (error || !data?.data) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-[#111111] p-6 text-sm text-red-400">
        {error instanceof Error ? error.message : "Could not load dashboard metrics."}
      </div>
    );
  }

  const { kpis, ordersByStatus } = data.data;

  const cards = [
    {
      label: "Paid Revenue",
      value: `₹${kpis.totalRevenueInr.toLocaleString("en-IN")}`,
      sub: `${kpis.paidOrders} paid / ${kpis.totalOrders} total orders`,
      icon: IndianRupee,
      to: "/admin/orders",
    },
    {
      label: "Active Print Jobs",
      value: String(kpis.activeProductionJobs),
      sub: "Design review → Packing",
      icon: Factory,
      to: "/admin/production",
    },
    {
      label: "Low Stock SKUs",
      value: String(kpis.lowStockSkuCount),
      sub: "Variant blanks at/below reorder",
      icon: AlertTriangle,
      to: "/admin/inventory",
    },
    {
      label: "Low Materials",
      value: String(kpis.lowStockMaterialCount),
      sub: "Inks / films / mailers",
      icon: PackageCheck,
      to: "/admin/inventory",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-black uppercase text-white">Operations Overview</h1>
        <p className="text-xs font-mono text-neutral-400 mt-1">
          Live metrics computed from Supabase PostgreSQL orders, inventory & manufacturing ledgers.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className="rounded-xl border border-white/10 bg-[#111111] p-5 hover:border-amber-400/60 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase text-neutral-400">{c.label}</span>
                <Icon className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl font-black font-mono text-white">{c.value}</p>
              <p className="text-[11px] text-neutral-500">{c.sub}</p>
            </Link>
          );
        })}
      </div>

      <div className="rounded-xl border border-white/10 bg-[#111111] p-6 space-y-4">
        <h2 className="text-xs font-mono uppercase tracking-wider text-amber-400">
          Orders By Status
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {Object.entries(ordersByStatus).length === 0 ? (
            <p className="text-xs text-neutral-500 col-span-full">No orders recorded yet.</p>
          ) : (
            Object.entries(ordersByStatus).map(([status, count]) => (
              <div key={status} className="p-3 rounded-lg bg-[#181818] border border-white/10">
                <span className="block text-[10px] font-mono text-neutral-400">
                  {status.replace(/_/g, " ")}
                </span>
                <span className="text-xl font-black font-mono text-white">{count}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
