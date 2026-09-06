"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Package, Heart, MapPin, ArrowRight, Truck, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import { useWishlist } from "@/lib/store/wishlist-context";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function AccountOverviewPage() {
  const { user } = useAuth();
  const { wishlistCount } = useWishlist();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/orders")
      .then((res) => res.json())
      .then((data) => {
        if (data.orders) setOrders(data.orders);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const totalSpent = orders.reduce((sum, o) => sum + (o.total || 0), 0);
  const deliveredOrders = orders.filter((o) => o.status === "DELIVERED").length;
  const inTransitOrders = orders.filter((o) => o.status === "SHIPPED" || o.status === "PROCESSING" || o.status === "PACKED").length;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-black uppercase tracking-tight text-white">
          ACCOUNT OVERVIEW
        </h2>
        <p className="text-xs text-neutral-400 font-mono mt-1">
          Manage your streetwear orders, saved pieces and profile details.
        </p>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-[#141414] border border-[#222]">
          <span className="text-[10px] font-mono uppercase text-neutral-400">Total Orders</span>
          <div className="text-2xl font-black font-mono text-white mt-1">{orders.length}</div>
        </div>

        <div className="p-4 bg-[#141414] border border-[#222]">
          <span className="text-[10px] font-mono uppercase text-neutral-400">Active Shipments</span>
          <div className="text-2xl font-black font-mono text-amber-400 mt-1">{inTransitOrders}</div>
        </div>

        <div className="p-4 bg-[#141414] border border-[#222]">
          <span className="text-[10px] font-mono uppercase text-neutral-400">Delivered Pieces</span>
          <div className="text-2xl font-black font-mono text-emerald-400 mt-1">{deliveredOrders}</div>
        </div>

        <div className="p-4 bg-[#141414] border border-[#222]">
          <span className="text-[10px] font-mono uppercase text-neutral-400">Wishlist Items</span>
          <div className="text-2xl font-black font-mono text-white mt-1">{wishlistCount}</div>
        </div>
      </div>

      {/* Recent Orders Section */}
      <div className="space-y-4 pt-4 border-t border-[#222]">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white">
            Recent Orders
          </h3>
          <Link
            href="/account/orders"
            className="text-xs font-mono uppercase text-neutral-400 hover:text-white underline"
          >
            View All Orders
          </Link>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs font-mono text-neutral-400">
            LOADING ORDERS...
          </div>
        ) : orders.length === 0 ? (
          <div className="p-8 bg-[#141414] border border-[#222] text-center space-y-2">
            <p className="text-xs text-neutral-400 font-mono">You haven&apos;t placed any orders yet.</p>
            <Link href="/shop" className="inline-block text-xs font-bold uppercase text-white hover:underline">
              Start Shopping
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.slice(0, 3).map((order) => (
              <div
                key={order.id}
                className="p-4 bg-[#141414] border border-[#222] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-white uppercase">
                      #{order.orderNumber}
                    </span>
                    <span
                      className={`text-[9px] font-mono font-bold px-2 py-0.5 uppercase border ${
                        order.status === "DELIVERED"
                          ? "bg-emerald-950 text-emerald-400 border-emerald-800"
                          : "bg-amber-950 text-amber-400 border-amber-800"
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-neutral-400 mt-1">
                    Placed on {formatDate(order.createdAt)} • {order.items?.length || 1} items
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <span className="text-xs font-mono font-bold text-white">
                    {formatCurrency(order.total)}
                  </span>
                  <Link
                    href={`/order-confirmation/${order.orderNumber}`}
                    className="px-3 py-1.5 bg-[#202020] hover:bg-white hover:text-black text-white text-[11px] font-bold uppercase tracking-wider transition-colors"
                  >
                    View Receipt
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
