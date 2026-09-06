"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Search, Filter, Eye, Printer, Truck, CheckCircle2, X } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState("SHIPPED");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [carrier, setCarrier] = useState("Bluedart Express");
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/orders?status=${statusFilter}&search=${encodeURIComponent(search)}`);
      const data = await res.json();
      if (data.orders) setOrders(data.orders);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter]);

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setIsUpdating(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: selectedOrder.id,
          status: newStatus,
          trackingNumber,
          carrier,
        }),
      });
      if (res.ok) {
        setIsStatusModalOpen(false);
        fetchOrders();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsUpdating(false);
    }
  };

  const statuses = ["ALL", "PROCESSING", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#222] pb-6">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
            Fulfillment Center
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
            ORDERS MANAGEMENT ({orders.length})
          </h1>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="SEARCH BY ORDER ID, CUSTOMER, OR EMAIL..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchOrders()}
            className="w-full bg-[#111111] border border-[#222] pl-10 pr-4 py-2.5 text-xs font-mono uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-white"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap gap-1 bg-[#111111] p-1 border border-[#222]">
          {statuses.map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 text-[11px] font-mono font-bold uppercase transition-colors ${
                statusFilter === s ? "bg-white text-black" : "text-neutral-400 hover:text-white"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="border border-[#222] bg-[#0E0E0E] overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead className="bg-[#141414] text-neutral-400 border-b border-[#222]">
            <tr>
              <th className="p-3">ORDER ID</th>
              <th className="p-3">CUSTOMER</th>
              <th className="p-3">ITEMS</th>
              <th className="p-3">AMOUNT</th>
              <th className="p-3">PAYMENT</th>
              <th className="p-3">STATUS</th>
              <th className="p-3 text-right">ACTION</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1c1c1c]">
            {orders.map((order) => (
              <tr key={order.id} className="hover:bg-[#141414] transition-colors">
                <td className="p-3 font-bold text-white">#{order.orderNumber}</td>
                <td className="p-3">
                  <span className="text-white block">{order.guestName || "Customer"}</span>
                  <span className="text-[10px] text-neutral-500">{order.guestEmail}</span>
                </td>
                <td className="p-3 text-neutral-300">
                  {order.items?.length || 1} pieces
                </td>
                <td className="p-3 font-bold text-white">{formatCurrency(order.total)}</td>
                <td className="p-3">
                  <span className="text-neutral-400">{order.payment?.paymentMethod || "UPI"}</span>
                </td>
                <td className="p-3">
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 uppercase border ${
                      order.status === "DELIVERED"
                        ? "bg-emerald-950 text-emerald-400 border-emerald-800"
                        : order.status === "SHIPPED"
                        ? "bg-blue-950 text-blue-400 border-blue-800"
                        : "bg-amber-950 text-amber-400 border-amber-800"
                    }`}
                  >
                    {order.status}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <button
                    onClick={() => {
                      setSelectedOrder(order);
                      setNewStatus(order.status);
                      setTrackingNumber(order.trackingNumber || "");
                      setIsStatusModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-[#181818] hover:bg-white hover:text-black text-white text-[10px] font-bold uppercase transition-colors border border-[#2a2a2a]"
                  >
                    Update Status
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Order Status & Tracking Modal */}
      <Modal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        title={`UPDATE ORDER #${selectedOrder?.orderNumber}`}
      >
        <form onSubmit={handleUpdateStatus} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Fulfillment Status
            </label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className="w-full bg-[#141414] border border-[#2a2a2a] px-3 py-3 text-xs font-mono uppercase text-white focus:outline-none focus:border-white"
            >
              <option value="PROCESSING">PROCESSING</option>
              <option value="PACKED">PACKED</option>
              <option value="SHIPPED">SHIPPED</option>
              <option value="OUT_FOR_DELIVERY">OUT_FOR_DELIVERY</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Logistics Carrier
            </label>
            <input
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              className="w-full bg-[#141414] border border-[#2a2a2a] px-3 py-3 text-xs font-mono text-white focus:outline-none focus:border-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Courier Tracking Code (AWB)
            </label>
            <input
              placeholder="e.g. BD984729182IN"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              className="w-full bg-[#141414] border border-[#2a2a2a] px-3 py-3 text-xs font-mono text-white focus:outline-none focus:border-white"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={isUpdating}
            className="w-full mt-4 text-xs tracking-widest"
          >
            CONFIRM STATUS UPDATE
          </Button>
        </form>
      </Modal>
    </div>
  );
}
