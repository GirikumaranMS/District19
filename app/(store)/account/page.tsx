"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Package, Heart, MapPin, ArrowRight, Truck, CheckCircle2, Gift } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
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

      {/* Referral Program Section (REQ-114) */}
      <div className="p-6 bg-[#141414] border border-[#222] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#222] pb-3">
          <div>
            <span className="text-[10px] font-mono uppercase text-amber-400 font-bold tracking-widest">
              D19 SQUAD REWARDS (REQ-114)
            </span>
            <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white mt-0.5">
              Refer a Friend & Earn ₹150 Store Credits
            </h3>
          </div>
          <span className="text-[11px] font-mono text-emerald-400 font-bold">
            ₹0 Earned · 0 Friends Joined
          </span>
        </div>

        <p className="text-xs text-neutral-300 font-mono">
          Share your exclusive District19 referral code with fellow streetwear lovers. When they complete their first order, they get ₹150 OFF and you earn ₹150 in D19 store credits!
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
          <div className="flex-1 flex items-center justify-between px-3.5 py-2.5 bg-[#0A0A0A] border border-[#262626]">
            <span className="text-[10px] font-mono uppercase text-neutral-400">YOUR REFERRAL CODE:</span>
            <span className="text-xs font-mono font-bold text-amber-400 tracking-wider">
              {user?.id ? `D19-VIP-${user.id.slice(-6).toUpperCase()}` : "D19-VIP-CREW"}
            </span>
          </div>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `Hey! Check out District19 Streetwear Drops. Use my invite code ${
                user?.id ? `D19-VIP-${user.id.slice(-6).toUpperCase()}` : "D19-VIP-CREW"
              } to get ₹150 OFF your first drop: https://district19.in`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-mono font-bold uppercase tracking-wider text-center transition-colors flex items-center justify-center gap-2"
          >
            <WhatsAppIcon variant="solid" size={14} />
            <span>Share on WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
}
