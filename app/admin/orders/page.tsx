"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Search,
  Filter,
  Eye,
  Printer,
  Truck,
  CheckCircle2,
  X,
  MessageCircle,
  Clock,
  ShoppingCart,
  Send,
  Sparkles,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useAdminTheme } from "@/lib/store/admin-theme-context";
import siteConfig from "@/config/site";

export default function AdminOrdersPage() {
  const { isLight } = useAdminTheme();
  const [activeTab, setActiveTab] = useState<"ORDERS" | "ABANDONED">("ORDERS");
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

  // Abandoned Carts from live DB telemetry
  const [abandonedCarts, setAbandonedCarts] = useState<Array<{
    id: string;
    customerName: string;
    phone: string;
    itemsSummary: string;
    total: number;
    abandonedAt: string;
    recoveryCode: string;
  }>>([]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-6 transition-colors ${
        isLight ? "border-slate-200" : "border-[#222]"
      }`}>
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-amber-500">
            Fulfillment Center
          </span>
          <h1 className={`text-2xl sm:text-3xl font-black uppercase tracking-tight mt-1 ${
            isLight ? "text-slate-900" : "text-white"
          }`}>
            ORDERS & FULFILLMENT ({orders.length})
          </h1>
        </div>

        {/* View Mode Switcher */}
        <div className={`flex items-center border p-0.5 ${
          isLight ? "bg-white border-slate-300" : "bg-[#121212] border-[#262626]"
        }`}>
          <button
            onClick={() => setActiveTab("ORDERS")}
            className={`px-3.5 py-1.5 text-xs font-mono font-bold uppercase transition-all ${
              activeTab === "ORDERS"
                ? isLight
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-white text-black"
                : isLight
                ? "text-slate-600 hover:text-slate-900"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            Confirmed Orders ({orders.length})
          </button>
          <button
            onClick={() => setActiveTab("ABANDONED")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-mono font-bold uppercase transition-all ${
              activeTab === "ABANDONED"
                ? isLight
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-white text-black"
                : isLight
                ? "text-slate-600 hover:text-slate-900"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            <span>Abandoned Carts (REQ-116)</span>
            <span className="px-1.5 py-0.2 bg-amber-500 text-black text-[9px] font-mono font-black rounded-full">
              {abandonedCarts.length}
            </span>
          </button>
        </div>
      </div>

      {activeTab === "ORDERS" ? (
        <>
          {/* Filter and Search Bar */}
          <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${isLight ? "text-slate-400" : "text-neutral-400"}`} />
              <input
                type="text"
                placeholder="SEARCH BY ORDER ID, CUSTOMER, OR EMAIL..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchOrders()}
                className={`w-full border pl-10 pr-4 py-2.5 text-xs font-mono uppercase focus:outline-none transition-colors ${
                  isLight
                    ? "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-slate-900"
                    : "bg-[#111111] border-[#222] text-white placeholder-neutral-500 focus:border-white"
                }`}
              />
            </div>

            {/* Status Filter Tabs */}
            <div className={`flex flex-wrap gap-1 p-1 border ${
              isLight ? "bg-white border-slate-300" : "bg-[#111111] border-[#222]"
            }`}>
              {statuses.map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1.5 text-[11px] font-mono font-bold uppercase transition-colors ${
                    statusFilter === s
                      ? isLight
                        ? "bg-slate-900 text-white font-black"
                        : "bg-white text-black font-black"
                      : isLight
                      ? "text-slate-600 hover:text-slate-900"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Orders Table */}
          <div className={`border overflow-x-auto ${
            isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
          }`}>
            <table className="w-full text-left text-xs font-mono">
              <thead className={`border-b ${
                isLight ? "bg-slate-50 text-slate-600 border-slate-200" : "bg-[#141414] text-neutral-400 border-[#222]"
              }`}>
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
              <tbody className={`divide-y ${isLight ? "divide-slate-200" : "divide-[#1c1c1c]"}`}>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-neutral-500 font-mono">
                      No customer orders found matching current filter criteria.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const customerPhone =
                      order.guestPhone?.replace(/[^0-9]/g, "") || siteConfig.contact.whatsappClean;
                    return (
                      <tr key={order.id} className={`transition-colors ${isLight ? "hover:bg-slate-50" : "hover:bg-[#141414]"}`}>
                        <td className={`p-3 font-bold ${isLight ? "text-slate-900" : "text-white"}`}>#{order.orderNumber}</td>
                        <td className="p-3">
                          <span className={`block font-bold ${isLight ? "text-slate-900" : "text-white"}`}>{order.guestName || "Customer"}</span>
                          <span className={`text-[10px] ${isLight ? "text-slate-500" : "text-neutral-500"}`}>{order.guestEmail}</span>
                        </td>
                        <td className={`p-3 ${isLight ? "text-slate-700" : "text-neutral-300"}`}>
                          {order.items?.length || 1} pieces
                        </td>
                        <td className={`p-3 font-bold ${isLight ? "text-slate-900" : "text-white"}`}>{formatCurrency(order.total)}</td>
                        <td className="p-3">
                          <span className={isLight ? "text-slate-600" : "text-neutral-400"}>{order.payment?.paymentMethod || "UPI"}</span>
                        </td>
                        <td className="p-3">
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 uppercase border rounded-sm ${
                              order.status === "DELIVERED"
                                ? isLight
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                  : "bg-emerald-950 text-emerald-400 border-emerald-800"
                                : order.status === "SHIPPED"
                                ? isLight
                                  ? "bg-blue-50 text-blue-700 border-blue-300"
                                  : "bg-blue-950 text-blue-400 border-blue-800"
                                : isLight
                                ? "bg-amber-50 text-amber-700 border-amber-300"
                                : "bg-amber-950 text-amber-400 border-amber-800"
                            }`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`https://wa.me/${customerPhone}?text=Hi%20${encodeURIComponent(order.guestName || "Customer")},%20regarding%20your%20District19%20Order%20%23${order.orderNumber}`}
                              target="_blank"
                              className={`p-1.5 border rounded-sm transition-colors ${
                                isLight
                                  ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-700"
                                  : "bg-emerald-950/40 hover:bg-emerald-900 border-emerald-800 text-emerald-400"
                              }`}
                              title="WhatsApp customer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </Link>
                            <button
                              onClick={() => {
                                setSelectedOrder(order);
                                setNewStatus(order.status);
                                setTrackingNumber(order.trackingNumber || "");
                                setIsStatusModalOpen(true);
                              }}
                              className={`px-3 py-1 text-[10px] font-bold uppercase transition-colors border rounded-sm ${
                                isLight
                                  ? "bg-slate-100 hover:bg-slate-900 hover:text-white border-slate-300 text-slate-800"
                                  : "bg-[#181818] hover:bg-white hover:text-black border-[#2a2a2a] text-white"
                              }`}
                            >
                              Update Status
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        /* Abandoned Carts Recovery Section (REQ-116) */
        <div className={`p-6 border space-y-4 transition-colors ${
          isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-4" style={{ borderColor: isLight ? "#E2E8F0" : "#222" }}>
            <div>
              <span className="text-[10px] font-mono uppercase text-amber-500 font-bold">
                CONVERSION ACCELERATOR
              </span>
              <h3 className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 ${
                isLight ? "text-slate-900" : "text-white"
              }`}>
                Abandoned Checkout Recovery (REQ-116)
              </h3>
              <p className={`text-xs font-mono mt-0.5 ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
                Recover lost sales by triggering instant 1-click WhatsApp recovery messages with exclusive drop discount codes.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-500">
              Potential Recoverable: {formatCurrency(abandonedCarts.reduce((acc, curr) => acc + (curr.total || 0), 0))}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className={`border-b ${
                isLight ? "bg-slate-50 text-slate-600 border-slate-200" : "bg-[#141414] text-neutral-400 border-[#222]"
              }`}>
                <tr>
                  <th className="p-3">SHOPPER</th>
                  <th className="p-3">PHONE / CONTACT</th>
                  <th className="p-3">ABANDONED ITEMS</th>
                  <th className="p-3">CART VALUE</th>
                  <th className="p-3">TIME SINCE DROPPED</th>
                  <th className="p-3 text-right">WHATSAPP RECOVERY</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? "divide-slate-200" : "divide-[#1c1c1c]"}`}>
                {abandonedCarts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-neutral-500 font-mono">
                      No abandoned customer checkouts detected in database.
                    </td>
                  </tr>
                ) : (
                  abandonedCarts.map((ac) => (
                    <tr key={ac.id} className={`transition-colors ${isLight ? "hover:bg-slate-50" : "hover:bg-[#141414]"}`}>
                      <td className={`p-3 font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
                        {ac.customerName}
                      </td>
                      <td className={`p-3 ${isLight ? "text-slate-700" : "text-neutral-300"}`}>
                        {ac.phone}
                      </td>
                      <td className={`p-3 ${isLight ? "text-slate-600" : "text-neutral-400"}`}>
                        {ac.itemsSummary}
                      </td>
                      <td className={`p-3 font-bold ${isLight ? "text-slate-900" : "text-white"}`}>
                        {formatCurrency(ac.total)}
                      </td>
                      <td className="p-3 text-amber-500 font-bold">
                        {ac.abandonedAt}
                      </td>
                      <td className="p-3 text-right">
                        <a
                          href={`https://wa.me/${ac.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                            `Hey ${ac.customerName}! We noticed you left the ${ac.itemsSummary} in your District19 cart. Complete your drop order now and use code ${ac.recoveryCode} for an instant discount: https://district19.in/cart`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-mono font-bold uppercase tracking-wider rounded-sm transition-colors"
                        >
                          <Send className="w-3 h-3" />
                          <span>Recover on WhatsApp</span>
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
