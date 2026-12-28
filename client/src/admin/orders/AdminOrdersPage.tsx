import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { adminApi, ordersApi } from "@/services/api";

const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "DESIGN_REVIEW",
  "IN_PRODUCTION",
  "QUALITY_CHECK",
  "PACKED",
  "DISPATCHED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

export default function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-orders", statusFilter],
    queryFn: () =>
      ordersApi.listOrders({
        scope: "all",
        status: statusFilter || undefined,
        limit: 50,
      }),
  });

  const orders = data?.data ?? [];

  async function handleStatusChange(orderId: string, nextStatus: string) {
    try {
      await adminApi.updateOrderStatus(orderId, nextStatus);
      toast.success(`Updated order status to ${nextStatus}`);
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update order.");
    }
  }

  async function handleRefund(orderId: string) {
    try {
      await adminApi.refundOrder(orderId, "Admin console refund");
      toast.success("Razorpay refund issued.");
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Refund failed.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-black uppercase text-white">Order Management</h1>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#111111] border border-white/15 text-xs font-mono text-white"
        >
          <option value="">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="py-12 text-xs font-mono text-neutral-400">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#111111] p-10 text-center text-sm text-neutral-400">
          No orders found.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-xl border border-white/10 bg-[#111111] p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-white">{order.orderNumber}</span>
                  <Badge variant={order.paymentStatus === "PAID" ? "success" : "neutral"}>
                    {order.paymentStatus}
                  </Badge>
                  <Badge variant="amber">{order.status}</Badge>
                </div>
                <p className="text-xs text-neutral-400">
                  {order.shippingAddress.fullName} · {order.shippingAddress.city} ·{" "}
                  {(order.items ?? []).length} line(s)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-amber-400 mr-2">
                  ₹{order.totalInr.toLocaleString("en-IN")}
                </span>
                <select
                  aria-label="Update order status"
                  value={order.status}
                  onChange={(e) => handleStatusChange(order.id, e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-[#181818] border border-white/15 text-xs font-mono text-white"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {order.paymentStatus === "PAID" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleRefund(order.id)}
                  >
                    Refund
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
