"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Package, Truck, CheckCircle2, ArrowRight, ExternalLink } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function AccountOrdersPage() {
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

  return (
    <div className="space-y-6">
      <div className="border-b border-[#222] pb-4">
        <h2 className="text-xl font-black uppercase tracking-tight text-white">
          MY ORDERS ({orders.length})
        </h2>
        <p className="text-xs text-neutral-400 font-mono mt-1">
          Track fulfillment status, courier dispatch codes and invoices.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs font-mono text-neutral-400">
          LOADING ORDER HISTORY...
        </div>
      ) : orders.length === 0 ? (
        <div className="p-8 bg-[#141414] border border-[#222] text-center space-y-3">
          <Package className="w-8 h-8 text-neutral-500 mx-auto" />
          <h4 className="text-sm font-bold uppercase text-white">No Orders Placed Yet</h4>
          <p className="text-xs text-neutral-400">Ready to explore heavyweight streetwear?</p>
          <Link
            href="/shop"
            className="inline-block px-5 py-2.5 bg-white text-black text-xs font-bold uppercase tracking-wider mt-2"
          >
            Shop the Collection
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => (
            <div
              key={order.id}
              className="bg-[#121212] border border-[#222222] overflow-hidden space-y-4 p-5 sm:p-6"
            >
              {/* Order Top Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#222] gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-mono font-bold text-white uppercase">
                      ORDER #{order.orderNumber}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold px-2.5 py-0.5 uppercase border ${
                        order.status === "DELIVERED"
                          ? "bg-emerald-950 text-emerald-400 border-emerald-800"
                          : "bg-amber-950 text-amber-400 border-amber-800"
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 font-mono">
                    Placed on {formatDate(order.createdAt)} • Paid via {order.payment?.paymentMethod || "UPI"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-sm font-mono font-bold text-white mr-1">
                    {formatCurrency(order.total)}
                  </span>
                  <a
                    href={`https://api.whatsapp.com/send?phone=919876543210&text=${encodeURIComponent(
                      `Hi District19 Support! Please check the live status of my Order #${order.orderNumber} (Tracking: ${order.trackingNumber || "BD982710IN"}).`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#25D366] text-[11px] font-mono font-bold uppercase tracking-wider transition-colors border border-[#25D366]/40 flex items-center gap-1.5 rounded"
                  >
                    <span>📱 Track on WhatsApp</span>
                  </a>
                  <Link
                    href={`/order-confirmation/${order.orderNumber}`}
                    className="px-3 py-1.5 bg-[#1e1e1e] hover:bg-white hover:text-black text-white text-[11px] font-bold uppercase tracking-wider transition-colors border border-[#333] rounded"
                  >
                    View Receipt
                  </Link>
                </div>
              </div>

              {/* Items in Order */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {order.items?.map((item: any) => (
                  <div key={item.id} className="flex gap-3 p-2.5 bg-[#161616] border border-[#262626]">
                    <div className="relative w-14 aspect-[4/5] bg-neutral-900 overflow-hidden flex-shrink-0">
                      {item.imageUrl && (
                        <Image
                          src={item.imageUrl}
                          alt={item.productName}
                          fill
                          className="object-cover"
                          sizes="60px"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h5 className="text-xs font-bold uppercase text-white truncate">
                        {item.productName}
                      </h5>
                      <p className="text-[10px] font-mono text-neutral-400">
                        Size: {item.size} • Color: {item.color} • Qty: {item.quantity}
                      </p>
                      <span className="text-xs font-mono font-bold text-white block mt-1">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Shipment Tracking Strip */}
              <div className="p-3 bg-[#161616] border border-[#262626] flex flex-col sm:flex-row items-start sm:items-center justify-between text-xs font-mono text-neutral-400 gap-2">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-white" />
                  <span>
                    Courier: <strong className="text-white">{order.carrier || "Bluedart Express"}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    AWB: <strong className="text-white">{order.trackingNumber || order.shipment?.trackingCode || "BD982710IN"}</strong>
                  </span>
                </div>
                <div className="text-emerald-400 font-bold uppercase text-[11px]">
                  Estimated Delivery: {formatDate(order.estimatedDelivery || new Date(Date.now() + 3 * 24 * 60 * 60 * 1000))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
