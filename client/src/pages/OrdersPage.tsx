import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Package } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ordersApi } from "@/services/api";
import { AccountLayout } from "./AccountPages";

export function OrderHistoryPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => ordersApi.listOrders({ scope: "mine" }),
  });

  const orders = data?.data ?? [];

  return (
    <AccountLayout activeTab="orders">
      <div className="space-y-4">
        <h2 className="text-lg font-black uppercase text-white">Order History</h2>

        {isLoading ? (
          <div className="py-12 text-xs font-mono text-neutral-400">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#111111] p-10 text-center space-y-4">
            <Package className="w-8 h-8 text-amber-400 mx-auto" />
            <p className="text-sm text-neutral-300">No orders placed yet.</p>
            <Button asChild size="sm">
              <Link to="/shop">Explore Shop</Link>
            </Button>
          </div>
        ) : (
          orders.map((order) => (
            <Link
              key={order.id}
              to={`/account/orders/${order.id}`}
              className="block rounded-xl border border-white/10 bg-[#111111] p-4 hover:border-amber-400/50 transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-black font-mono text-white">{order.orderNumber}</p>
                  <p className="text-[11px] font-mono text-neutral-400">
                    {new Date(order.createdAt).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={order.paymentStatus === "PAID" ? "success" : "neutral"}>
                    {order.paymentStatus}
                  </Badge>
                  <Badge variant="amber">{order.status.replace(/_/g, " ")}</Badge>
                  <span className="text-sm font-mono font-bold text-amber-400 ml-2">
                    ₹{order.totalInr.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </AccountLayout>
  );
}

export function OrderDetailPage() {
  const { orderId = "" } = useParams();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["order-detail", orderId],
    queryFn: () => ordersApi.getOrder(orderId),
    enabled: Boolean(orderId),
  });

  const order = data?.data.order;

  async function handleCancel() {
    if (!order) return;
    try {
      await ordersApi.cancelOrder(order.id, "Cancelled from customer account");
      toast.success("Order cancelled and stock released.");
      queryClient.invalidateQueries({ queryKey: ["order-detail", orderId] });
      queryClient.invalidateQueries({ queryKey: ["my-orders"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not cancel order.");
    }
  }

  return (
    <AccountLayout activeTab="orders">
      <Link
        to="/account/orders"
        className="inline-flex items-center gap-1.5 text-xs font-mono text-neutral-400 hover:text-white mb-4"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Orders
      </Link>

      {isLoading || !order ? (
        <div className="py-12 text-xs font-mono text-neutral-400">Loading order details...</div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-xl border border-white/10 bg-[#111111] p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-black font-mono text-white">{order.orderNumber}</h2>
              <p className="text-xs font-mono text-neutral-400">
                Status: <span className="text-amber-400">{order.status.replace(/_/g, " ")}</span> ·
                Payment: <span className="text-white">{order.paymentStatus}</span>
              </p>
            </div>
            {["PENDING_PAYMENT", "CONFIRMED"].includes(order.status) && (
              <Button variant="secondary" size="sm" onClick={handleCancel}>
                Cancel Order
              </Button>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-[#111111] p-5 space-y-3">
            <h3 className="text-xs font-mono uppercase text-amber-400">Items</h3>
            {(order.items ?? []).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 border-b border-white/10 pb-3 last:border-0 last:pb-0 text-sm"
              >
                <div>
                  <p className="font-bold text-white">
                    {String(item.productSnapshot.name ?? "District19 Garment")}
                  </p>
                  <p className="text-xs font-mono text-neutral-400">
                    {String(item.productSnapshot.colorName ?? "")} · Size{" "}
                    {String(item.productSnapshot.size ?? "")} · Qty {item.quantity} ·{" "}
                    {item.itemType === "CUSTOM" ? "Custom Studio Print" : "Ready-Made"}
                  </p>
                </div>
                <span className="font-mono font-bold text-white">
                  ₹{item.lineTotalInr.toLocaleString("en-IN")}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-white/10 bg-[#111111] p-5 text-xs space-y-1">
              <p className="font-mono uppercase text-amber-400 mb-2">Shipping To</p>
              <p className="font-bold text-white">{order.shippingAddress.fullName}</p>
              <p className="text-neutral-300">{order.shippingAddress.addressLine1}</p>
              <p className="text-neutral-300">
                {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
                {order.shippingAddress.postalCode}
              </p>
              <p className="font-mono text-neutral-400">{order.shippingAddress.phone}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#111111] p-5 text-xs space-y-2">
              <p className="font-mono uppercase text-amber-400 mb-2">Totals (INR)</p>
              <div className="flex justify-between">
                <span className="text-neutral-400">Subtotal</span>
                <span className="font-mono">₹{order.subtotalInr.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Discount</span>
                <span className="font-mono text-emerald-400">
                  -₹{order.discountInr.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">GST + Shipping</span>
                <span className="font-mono">
                  ₹{(order.taxInr + order.shippingInr).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between font-black text-white text-sm border-t border-white/10 pt-2">
                <span>Total Paid</span>
                <span className="font-mono text-amber-400">
                  ₹{order.totalInr.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </AccountLayout>
  );
}
