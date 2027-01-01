"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  Eye,
  Activity,
  RefreshCw,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getWeightTierLabel } from "@/config/garments";
import { formatPlacementDisplayLabel } from "@/lib/customizer/config";
import { Modal } from "@/components/ui/Modal";
import siteConfig, { getWhatsAppLink } from "@/config/site";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import {
  AdminPageHeader,
  AdminCard,
  AdminButton,
  AdminBadge,
  AdminField,
  adminInputClass,
  adminSelectClass,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";

export default function AdminOrdersPage() {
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
      <AdminPageHeader
        title={`Orders (${orders.length})`}
        subtitle="Manage customer orders, fulfillment statuses, production specs, and abandoned checkouts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLivePolling((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-medium transition-colors ${
                livePolling
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                  : "bg-[var(--admin-surface)] border-[var(--admin-border)] text-[var(--admin-text-muted)]"
              }`}
            >
              <Activity className={`w-3.5 h-3.5 ${livePolling ? "animate-pulse" : ""}`} />
              <span>{livePolling ? "Live 15s" : "Paused"}</span>
            </button>

            <AdminButton type="button" variant="secondary" size="sm" onClick={() => fetchOrders()}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </AdminButton>

            <div className="inline-flex items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab("ORDERS")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  activeTab === "ORDERS"
                    ? "bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] font-semibold"
                    : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                }`}
              >
                Confirmed orders ({orders.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("ABANDONED")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  activeTab === "ABANDONED"
                    ? "bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] font-semibold"
                    : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                }`}
              >
                <span>Abandoned carts</span>
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                  {abandonedCarts.length}
                </span>
              </button>
            </div>
          </div>
        }
      />

      {activeTab === "ORDERS" ? (
        <>
          {/* Filter and Search Bar */}
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            <div className="relative flex-1 min-w-[260px] max-w-md">
              <Search className="w-4 h-4 text-[var(--admin-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by order ID, customer, or email"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchOrders()}
                className={`${adminInputClass} pl-9`}
              />
            </div>

            {/* Status Filter Tabs */}
            <div className="flex flex-wrap gap-1 p-1 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface)]">
              {statuses.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    statusFilter === s
                      ? "bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] font-semibold"
                      : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  }`}
                >
                  {s === "ALL" ? "All" : s.replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase())}
                </button>
              ))}
            </div>
          </div>

          {/* Orders Table */}
          <AdminCard noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[var(--admin-surface-2)]">
                  <tr>
                    <th className={adminThClass}>Order ID</th>
                    <th className={adminThClass}>Customer</th>
                    <th className={adminThClass}>Type</th>
                    <th className={adminThClass}>Items</th>
                    <th className={adminThClass}>Amount</th>
                    <th className={adminThClass}>Payment</th>
                    <th className={adminThClass}>Status</th>
                    <th className={`${adminThClass} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-10 text-center text-sm text-[var(--admin-text-muted)]">
                        No orders found matching the selected filter.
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
                      const statusTone =
                        order.status === "DELIVERED"
                          ? "success"
                          : order.status === "SHIPPED" || order.status === "OUT_FOR_DELIVERY"
                          ? "info"
                          : order.status === "CANCELLED"
                          ? "danger"
                          : "warning";

                      return (
                        <tr key={order.id} className="hover:bg-[var(--admin-surface-2)]/60 transition-colors">
                          <td className={`${adminTdClass} font-semibold whitespace-nowrap`}>
                            #{order.orderNumber}
                          </td>
                          <td className={adminTdClass}>
                            <div className="font-medium text-[var(--admin-text)]">
                              {order.guestName || "Customer"}
                            </div>
                            <div className="text-xs text-[var(--admin-text-muted)]">{order.guestEmail}</div>
                            {order.guestPhone && (
                              <div className="text-xs text-[var(--admin-text-subtle)]">{order.guestPhone}</div>
                            )}
                          </td>
                          <td className={adminTdClass}>
                            <AdminBadge tone={isRegistered ? "success" : "warning"}>
                              {isRegistered ? "Registered" : "Guest"}
                            </AdminBadge>
                            <div className="text-xs text-[var(--admin-text-subtle)] mt-1 capitalize">
                              {authMethod}
                            </div>
                          </td>
                          <td className={adminTdClass}>
                            <div>{order.items?.length || 1} items</div>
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
                                    className="inline-block text-[11px] font-medium px-1.5 py-0.5 rounded bg-[var(--admin-surface-2)] border border-[var(--admin-border)] text-[var(--admin-text-muted)]"
                                  >
                                    {gsm} GSM · {label}
                                  </span>
                                );
                              })}
                            </div>
                          </td>
                          <td className={`${adminTdClass} font-semibold tabular-nums whitespace-nowrap`}>
                            {formatCurrency(order.total)}
                          </td>
                          <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>
                            {order.payment?.paymentMethod || "Online"}
                          </td>
                          <td className={adminTdClass}>
                            <AdminBadge tone={statusTone}>{order.status}</AdminBadge>
                          </td>
                          <td className={`${adminTdClass} text-right`}>
                            <div className="flex items-center justify-end gap-2">
                              <AdminButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => setInspectOrder(order)}
                                title="View colour hex, GSM and placement details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Specs</span>
                              </AdminButton>
                              <Link
                                href={getWhatsAppLink(
                                  `Hi ${order.guestName || "Customer"}, regarding your District19 Order #${order.orderNumber}`,
                                  customerPhone
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="WhatsApp customer, opens in a new tab"
                                className="h-8 w-8 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 inline-flex items-center justify-center transition-colors"
                                title="WhatsApp customer"
                              >
                                <WhatsAppIcon variant="outline" size={14} />
                              </Link>
                              <AdminButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setSelectedOrder(order);
                                  setNewStatus(order.status);
                                  setTrackingNumber(order.trackingNumber || "");
                                  setIsStatusModalOpen(true);
                                }}
                              >
                                Update status
                              </AdminButton>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </AdminCard>
        </>
      ) : (
        <AdminCard
          title="Abandoned checkout recovery"
          subtitle="Trigger 1-click WhatsApp recovery messages with drop discount codes."
          actions={
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Recoverable: {formatCurrency(abandonedCarts.reduce((acc, curr) => acc + (curr.total || 0), 0))}
            </span>
          }
          noPadding
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[var(--admin-surface-2)]">
                <tr>
                  <th className={adminThClass}>Customer</th>
                  <th className={adminThClass}>Phone</th>
                  <th className={adminThClass}>Items</th>
                  <th className={adminThClass}>Cart value</th>
                  <th className={adminThClass}>Dropped</th>
                  <th className={`${adminThClass} text-right`}>Recovery</th>
                </tr>
              </thead>
              <tbody>
                {abandonedCarts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-sm text-[var(--admin-text-muted)]">
                      No abandoned checkouts detected.
                    </td>
                  </tr>
                ) : (
                  abandonedCarts.map((ac) => (
                    <tr key={ac.id} className="hover:bg-[var(--admin-surface-2)]/60 transition-colors">
                      <td className={`${adminTdClass} font-medium`}>{ac.customerName}</td>
                      <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>{ac.phone}</td>
                      <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>{ac.itemsSummary}</td>
                      <td className={`${adminTdClass} font-semibold tabular-nums`}>
                        {formatCurrency(ac.total)}
                      </td>
                      <td className={`${adminTdClass} text-amber-600 dark:text-amber-400 font-medium`}>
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
                      <td className={`${adminTdClass} text-right`}>
                        <a
                          href={getWhatsAppLink(
                            `Hey ${ac.customerName}! We noticed you left the ${ac.itemsSummary} in your District19 cart. Complete your drop order now and use code ${ac.recoveryCode} for an instant discount: https://district19.in/cart`,
                            ac.phone
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Recover on WhatsApp, opens in a new tab"
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors"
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
        </AdminCard>
      )}

      {/* Order Status & Tracking Modal */}
      <Modal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        title={`Update order #${selectedOrder?.orderNumber || ""}`}
      >
        <form onSubmit={handleUpdateStatus} className="space-y-4">
          <AdminField label="Fulfillment status">
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className={adminSelectClass}
            >
              <option value="PENDING">Pending</option>
              <option value="PROCESSING">Processing</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="DESIGN_REVIEW">Design review</option>
              <option value="PRINTING">Printing</option>
              <option value="QUALITY_CHECK">Quality check</option>
              <option value="PACKED">Packed</option>
              <option value="SHIPPED">Shipped</option>
              <option value="OUT_FOR_DELIVERY">Out for delivery</option>
              <option value="DELIVERED">Delivered</option>
              <option value="ON_HOLD">On hold</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </AdminField>

          <AdminField label="Logistics carrier">
            <input
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              className={adminInputClass}
            />
          </AdminField>

          <AdminField label="Courier tracking code (AWB)">
            <input
              placeholder="e.g. BD984729182IN"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              className={adminInputClass}
            />
          </AdminField>

          <AdminButton type="submit" isLoading={isUpdating} className="w-full">
            Save order status
          </AdminButton>
        </form>
      </Modal>

      {/* Order Production Specs Modal */}
      <Modal
        isOpen={Boolean(inspectOrder)}
        onClose={() => setInspectOrder(null)}
        title={`Production specs #${inspectOrder?.orderNumber || ""}`}
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs">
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
              <div
                key={item.id}
                className="p-4 rounded-lg bg-[var(--admin-surface-2)] border border-[var(--admin-border)] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[var(--admin-text)]">{item.productName}</div>
                    <div className="text-xs text-[var(--admin-text-muted)] mt-0.5 flex flex-wrap items-center gap-2">
                      <span>SKU: {item.sku}</span>
                      <span>·</span>
                      <span>Size: <strong className="text-[var(--admin-text)]">{item.size}</strong></span>
                      <span>·</span>
                      <span>
                        Weight: <strong className="text-[var(--admin-text)]">{gsm} GSM · {weightLabel}</strong>
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1.5">
                        {colorHex && (
                          <span
                            className="w-3 h-3 rounded-full border border-[var(--admin-border-strong)] inline-block"
                            style={{ backgroundColor: colorHex }}
                          />
                        )}
                        <strong className="text-[var(--admin-text)]">{item.color}</strong>
                        {colorHex && <span>({colorHex})</span>}
                      </span>
                      <span>·</span>
                      <span>Qty: {item.quantity}</span>
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-[var(--admin-text)]">
                    {formatCurrency(item.total)}
                  </span>
                </div>

                {(snap || normalizedPlacements.length > 0) && (
                  <div className="pt-2 border-t border-[var(--admin-border)] text-xs text-[var(--admin-text-muted)] space-y-2">
                    <div className="font-medium text-[var(--admin-text)]">Price and placement snapshot</div>
                    {snap && (
                      <div className="flex flex-wrap gap-2">
                        <span className="px-2 py-0.5 rounded bg-[var(--admin-surface)] border border-[var(--admin-border)]">
                          Base: ₹{snap.basePrice}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[var(--admin-surface)] border border-[var(--admin-border)]">
                          Weight ({gsm} GSM · {weightLabel}): {weightDeltaDisplay}
                        </span>
                        {snap.isCustomColor && (
                          <span className="px-2 py-0.5 rounded bg-[var(--admin-surface)] border border-[var(--admin-border)]">
                            Custom colour ({snap.colorHex}):{" "}
                            {snap.customColorSurcharge > 0 ? `+₹${snap.customColorSurcharge}` : "Included"}
                          </span>
                        )}
                      </div>
                    )}
                    {normalizedPlacements.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs text-[var(--admin-text-subtle)]">
                          Placements & artwork ({normalizedPlacements.length})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {normalizedPlacements.map((pl, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2.5 p-2 rounded-lg bg-[var(--admin-surface)] border border-[var(--admin-border)]"
                            >
                              {pl.artworkUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={pl.artworkUrl}
                                  alt={`${pl.label} artwork`}
                                  className="w-10 h-10 object-contain rounded bg-[var(--admin-surface-2)] border border-[var(--admin-border)] shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded bg-[var(--admin-surface-2)] border border-[var(--admin-border)] flex items-center justify-center text-[10px] text-[var(--admin-text-subtle)] shrink-0">
                                  {pl.text ? "TXT" : "—"}
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="font-medium text-[var(--admin-text)] truncate">{pl.label}</div>
                                <div className="text-xs text-[var(--admin-text-muted)] truncate">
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
                  <pre className="text-xs text-[var(--admin-text-muted)] bg-[var(--admin-surface)] border border-[var(--admin-border)] p-2.5 rounded-lg whitespace-pre-wrap">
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
