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
  Clock,
  ShoppingCart,
  Sparkles,
  Activity,
  RefreshCw,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getWeightTierLabel } from "@/config/garments";
import { formatPlacementDisplayLabel } from "@/lib/customizer/config";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useAdminTheme } from "@/lib/store/admin-theme-context";
import siteConfig, { getWhatsAppLink } from "@/config/site";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";

export default function AdminOrdersPage() {
  const { isLight } = useAdminTheme();
  const [activeTab, setActiveTab] = useState<"ORDERS" | "ABANDONED">("ORDERS");
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [inspectOrder, setInspectOrder] = useState<any | null>(null);
  const [newStatus, setNewStatus] = useState("SHIPPED");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [carrier, setCarrier] = useState("Bluedart Express");
  const [isUpdating, setIsUpdating] = useState(false);
  const [livePolling, setLivePolling] = useState(true);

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

  const fetchOrders = async (overrideSearch?: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const q = overrideSearch !== undefined ? overrideSearch : search;
      const [ordersRes, cartsRes] = await Promise.all([
        fetch(`/api/admin/orders?status=${statusFilter}&search=${encodeURIComponent(q)}`),
        fetch("/api/admin/abandoned-carts"),
      ]);
      const data = await ordersRes.json();
      if (data.orders) setOrders(data.orders);
      if (cartsRes.ok) {
        const cartsData = await cartsRes.json();
        if (Array.isArray(cartsData.abandonedCarts)) {
          setAbandonedCarts(cartsData.abandonedCarts);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const initialSearch = params.get("search") || "";
      if (initialSearch && !search) {
        setSearch(initialSearch);
        fetchOrders(initialSearch);
        return;
      }
    }
    fetchOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    if (!livePolling) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchOrders(undefined, true);
      }
    }, 15000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [livePolling, statusFilter, search]);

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

  const statuses = [
    "ALL",
    "PENDING",
    "PROCESSING",
    "CONFIRMED",
    "DESIGN_REVIEW",
    "PRINTING",
    "QUALITY_CHECK",
    "PACKED",
    "SHIPPED",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "ON_HOLD",
    "CANCELLED",
  ];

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

        {/* View Mode Switcher + Live 15s Polling */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLivePolling((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-[11px] font-mono font-bold uppercase transition-colors ${
              livePolling
                ? isLight
                  ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                  : "bg-emerald-950/60 border-emerald-700 text-emerald-400"
                : isLight
                ? "bg-white border-slate-300 text-slate-500"
                : "bg-[#141414] border-[#262626] text-neutral-400"
            }`}
          >
            <Activity className={`w-3.5 h-3.5 ${livePolling ? "animate-pulse" : ""}`} />
            <span>{livePolling ? "Live 15s" : "Paused"}</span>
          </button>

          <button
            type="button"
            onClick={() => fetchOrders()}
            className={`p-2 border transition-colors ${
              isLight
                ? "bg-white hover:bg-slate-100 border-slate-300 text-slate-700"
                : "bg-[#121212] hover:bg-[#1f1f1f] border-[#262626] text-neutral-300"
            }`}
            title="Refresh Orders"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-amber-500" : ""}`} />
          </button>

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
                  <th className="p-3">TYPE / AUTH</th>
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
                    <td colSpan={8} className="p-10 text-center text-neutral-500 font-mono">
                      No customer orders found matching current filter criteria.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const customerPhone =
                      order.guestPhone?.replace(/[^0-9]/g, "") || siteConfig.contact.whatsappClean;
                    const isRegistered = Boolean(order.userId || order.user?.id);
                    const authMethod =
                      order.loginMethod ||
                      (isRegistered ? order.user?.lastLoginMethod || "password" : "guest");
                    return (
                      <tr key={order.id} className={`transition-colors ${isLight ? "hover:bg-slate-50" : "hover:bg-[#141414]"}`}>
                        <td className={`p-3 font-bold ${isLight ? "text-slate-900" : "text-white"}`}>#{order.orderNumber}</td>
                        <td className="p-3">
                          <span className={`block font-bold ${isLight ? "text-slate-900" : "text-white"}`}>{order.guestName || "Customer"}</span>
                          <span className={`block text-[10px] ${isLight ? "text-slate-500" : "text-neutral-500"}`}>{order.guestEmail}</span>
                          {order.guestPhone && (
                            <span className={`block text-[10px] ${isLight ? "text-slate-600" : "text-neutral-400"}`}>{order.guestPhone}</span>
                          )}
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-block text-[9px] font-bold px-1.5 py-0.5 uppercase border rounded-sm ${
                              isRegistered
                                ? isLight
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                  : "bg-emerald-950 text-emerald-400 border-emerald-800"
                                : isLight
                                ? "bg-amber-50 text-amber-700 border-amber-300"
                                : "bg-amber-950 text-amber-400 border-amber-800"
                            }`}
                          >
                            {isRegistered ? "REGISTERED" : "GUEST"}
                          </span>
                          <span className={`block text-[10px] uppercase mt-1 ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
                            {authMethod}
                          </span>
                        </td>
                        <td className={`p-3 ${isLight ? "text-slate-700" : "text-neutral-300"}`}>
                          <div>{order.items?.length || 1} pieces</div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {(order.items || []).map((item: any) => {
                              let snap: any = null;
                              try {
                                if (item.priceSnapshotJson) snap = JSON.parse(item.priceSnapshotJson);
                              } catch {}
                              const gsm = item.gsm || snap?.gsm;
                              if (!gsm) return null;
                              const label =
                                item.weightLabel ||
                                snap?.weightLabel ||
                                getWeightTierLabel(gsm, item.garmentSlug || snap?.garmentSlug || item.productName);
                              return (
                                <span
                                  key={item.id}
                                  className={`inline-block text-[9px] font-bold px-1.5 py-0.5 border rounded-sm ${
                                    isLight
                                      ? "bg-slate-100 text-slate-800 border-slate-300"
                                      : "bg-[#1a1a1a] text-amber-400 border-[#2e2e2e]"
                                  }`}
                                >
                                  {gsm} GSM · {label}
                                </span>
                              );
                            })}
                          </div>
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
                            <button
                              type="button"
                              onClick={() => setInspectOrder(order)}
                              className={`px-2.5 py-1 text-[10px] font-bold uppercase transition-colors border rounded-sm inline-flex items-center gap-1 ${
                                isLight
                                  ? "bg-white hover:bg-slate-900 hover:text-white border-slate-300 text-slate-800"
                                  : "bg-[#141414] hover:bg-white hover:text-black border-[#2a2a2a] text-neutral-200"
                              }`}
                              title="View colour hex, GSM & placement details"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Specs</span>
                            </button>
                            <Link
                              href={getWhatsAppLink(
                                `Hi ${order.guestName || "Customer"}, regarding your District19 Order #${order.orderNumber}`,
                                customerPhone
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="WhatsApp customer, opens in a new tab"
                              className={`p-1.5 border rounded-sm transition-colors inline-flex items-center justify-center ${
                                isLight
                                  ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-700"
                                  : "bg-emerald-950/40 hover:bg-emerald-900 border-emerald-800 text-emerald-400"
                              }`}
                              title="WhatsApp customer"
                            >
                              <WhatsAppIcon variant="outline" size={14} />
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
                        {(() => {
                          const mins = Math.max(
                            1,
                            Math.round((Date.now() - new Date(ac.abandonedAt).getTime()) / 60000)
                          );
                          const ago =
                            mins < 60
                              ? `${mins}m ago`
                              : mins < 1440
                              ? `${Math.floor(mins / 60)}h ago`
                              : `${Math.floor(mins / 1440)}d ago`;
                          return `${ago} · ${formatDate(ac.abandonedAt)}`;
                        })()}
                      </td>
                      <td className="p-3 text-right">
                        <a
                          href={getWhatsAppLink(
                            `Hey ${ac.customerName}! We noticed you left the ${ac.itemsSummary} in your District19 cart. Complete your drop order now and use code ${ac.recoveryCode} for an instant discount: https://district19.in/cart`,
                            ac.phone
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Recover on WhatsApp, opens in a new tab"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-mono font-bold uppercase tracking-wider rounded-sm transition-colors"
                        >
                          <WhatsAppIcon variant="solid" size={12} />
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
              <option value="PENDING">PENDING</option>
              <option value="PROCESSING">PROCESSING</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="DESIGN_REVIEW">DESIGN_REVIEW</option>
              <option value="PRINTING">PRINTING</option>
              <option value="QUALITY_CHECK">QUALITY_CHECK</option>
              <option value="PACKED">PACKED</option>
              <option value="SHIPPED">SHIPPED</option>
              <option value="OUT_FOR_DELIVERY">OUT_FOR_DELIVERY</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="ON_HOLD">ON_HOLD</option>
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

      {/* Order Production Specs Modal (Colour Hex, GSM, Placements & Price Snapshot) */}
      <Modal
        isOpen={Boolean(inspectOrder)}
        onClose={() => setInspectOrder(null)}
        title={`PRODUCTION SPECS #${inspectOrder?.orderNumber || ""}`}
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs font-mono">
          {(inspectOrder?.items || []).map((item: any) => {
            let snap: any = null;
            let placementsMeta: any = null;
            let breakdown: any[] | null = null;
            try {
              if (item.priceSnapshotJson) snap = JSON.parse(item.priceSnapshotJson);
            } catch {}
            try {
              if (item.customPlacements) placementsMeta = JSON.parse(item.customPlacements);
            } catch {}
            try {
              if (item.placementBreakdownJson) breakdown = JSON.parse(item.placementBreakdownJson);
            } catch {}

            const printsList: any[] = Array.isArray(placementsMeta?.prints) ? placementsMeta.prints : [];
            const rawPlacements: any[] = Array.isArray(breakdown)
              ? breakdown
              : Array.isArray(snap?.placements)
                ? snap.placements
                : printsList;

            const normalizedPlacements = rawPlacements.map((pl: any) => {
              const rawId = pl.id || pl.key || pl.placementKey || "";
              const matchingPrint = printsList.find(
                (pr: any) => pr.placementKey === rawId || pr.placementKey === pl.key
              );
              const artUrl = pl.artworkUrl || matchingPrint?.artworkUrl || null;
              const priceVal = Number(pl.amount ?? pl.price ?? 0);
              return {
                id: rawId,
                label: formatPlacementDisplayLabel(rawId, pl.label),
                price: priceVal,
                artworkUrl: artUrl,
                text: matchingPrint?.text as string | undefined,
                dimensions:
                  matchingPrint?.widthCm && matchingPrint?.heightCm
                    ? `${matchingPrint.widthCm} × ${matchingPrint.heightCm} cm`
                    : null,
              };
            });

            const colorHex = snap?.colorHex || placementsMeta?.colorHex || null;
            const gsm = item.gsm || snap?.gsm || placementsMeta?.gsm || 240;
            const weightLabel =
              item.weightLabel ||
              snap?.weightLabel ||
              placementsMeta?.weightLabel ||
              getWeightTierLabel(gsm, item.garmentSlug || snap?.garmentSlug || item.productName);
            const weightDelta = Number(
              item.weightDelta ?? snap?.weightDelta ?? snap?.weightSurcharge ?? placementsMeta?.weightDelta ?? 0
            );
            const weightDeltaDisplay =
              weightDelta === 0
                ? "Included"
                : weightDelta < 0
                  ? `-₹${Math.abs(weightDelta)}`
                  : `+₹${weightDelta}`;

            return (
              <div key={item.id} className="p-3.5 bg-[#141414] border border-[#262626] rounded space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-white uppercase">{item.productName}</div>
                    <div className="text-[11px] text-neutral-400 mt-0.5 flex flex-wrap items-center gap-2">
                      <span>SKU: {item.sku}</span>
                      <span>•</span>
                      <span>Size: <strong className="text-white">{item.size}</strong></span>
                      <span>•</span>
                      <span>
                        Weight:{" "}
                        <strong className="text-amber-400">
                          {gsm} GSM · {weightLabel}
                        </strong>
                      </span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1.5">
                        {colorHex && (
                          <span
                            className="w-3 h-3 rounded-full border border-white/30 inline-block"
                            style={{ backgroundColor: colorHex }}
                          />
                        )}
                        <strong className="text-white">{item.color}</strong>
                        {colorHex && <span className="text-neutral-400">({colorHex})</span>}
                      </span>
                      <span>•</span>
                      <span>Qty: {item.quantity}</span>
                    </div>
                  </div>
                  <span className="font-bold text-white">{formatCurrency(item.total)}</span>
                </div>

                {(snap || normalizedPlacements.length > 0) && (
                  <div className="pt-2 border-t border-[#222] text-[11px] text-neutral-300 space-y-2">
                    <div className="text-[10px] text-neutral-400 uppercase font-bold">
                      Price & Placement Snapshot
                    </div>
                    {snap && (
                      <div className="flex flex-wrap gap-2">
                        <span className="px-2 py-0.5 bg-[#1c1c1c] border border-[#2a2a2a]">
                          Base: ₹{snap.basePrice}
                        </span>
                        <span className="px-2 py-0.5 bg-[#1c1c1c] border border-[#2a2a2a]">
                          Weight ({gsm} GSM · {weightLabel}): {weightDeltaDisplay}
                        </span>
                        {snap.isCustomColor && (
                          <span className="px-2 py-0.5 bg-[#1c1c1c] border border-[#2a2a2a]">
                            Custom Colour ({snap.colorHex}):{" "}
                            {snap.customColorSurcharge > 0 ? `+₹${snap.customColorSurcharge}` : "Included"}
                          </span>
                        )}
                      </div>
                    )}
                    {normalizedPlacements.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[10px] text-neutral-500 uppercase">
                          Placements & Artwork ({normalizedPlacements.length})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {normalizedPlacements.map((pl, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2.5 p-2 bg-[#1c1c1c] border border-[#2a2a2a] rounded"
                            >
                              {pl.artworkUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={pl.artworkUrl}
                                  alt={`${pl.label} artwork`}
                                  className="w-10 h-10 object-contain rounded bg-neutral-900 border border-[#333] shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded bg-neutral-900 border border-[#333] flex items-center justify-center text-[9px] text-neutral-500 shrink-0">
                                  {pl.text ? "TXT" : "—"}
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-white truncate">{pl.label}</div>
                                <div className="text-[10px] text-neutral-400 truncate">
                                  {pl.price > 0 ? `+₹${pl.price}` : "Included"}
                                  {pl.dimensions ? ` · ${pl.dimensions}` : ""}
                                  {pl.text ? ` · "${pl.text}"` : ""}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {item.customNotes && (
                  <pre className="text-[10px] text-neutral-400 bg-[#0d0d0d] border border-[#222] p-2 rounded whitespace-pre-wrap">
                    {item.customNotes}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
