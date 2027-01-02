import React from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { CheckCircle2, Package, Truck, ArrowRight, Printer } from "lucide-react";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { formatCurrency, formatDate } from "@/lib/utils";
import { formatPlacementDisplayLabel } from "@/lib/customizer/config";
import { Button } from "@/components/ui/Button";
import siteConfig, { getWhatsAppLink } from "@/config/site";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { OrderConfirmationCartSync } from "@/components/cart/OrderConfirmationCartSync";

type OrderWithDetails = Prisma.OrderGetPayload<{
  include: {
    items: true;
    payment: true;
    shipment: true;
  };
}>;

interface Props {
  params: { id: string };
  searchParams?: { paid?: string };
}

export default async function OrderConfirmationPage({ params, searchParams }: Props) {
  const { id } = params;

  let order: OrderWithDetails | null = null;
  let dbUnavailable = false;

  try {
    order = await prisma.order.findFirst({
      where: {
        OR: [{ id }, { orderNumber: id }],
      },
      include: {
        items: true,
        payment: true,
        shipment: true,
      },
    });
  } catch (error) {
    console.error("Error fetching order confirmation:", error);
    dbUnavailable = true;
  }

  if (dbUnavailable) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-black uppercase tracking-tight text-white">
          ORDER DETAILS TEMPORARILY UNAVAILABLE
        </h1>
        <p className="text-xs text-neutral-400">
          Please refresh in a moment or contact our team on WhatsApp with order reference #{id}.
        </p>
        <Link
          href="/"
          className="inline-block px-6 py-2.5 bg-white text-black font-bold text-xs uppercase tracking-widest hover:bg-neutral-200 transition-colors"
        >
          RETURN HOME
        </Link>
      </div>
    );
  }

  if (!order) {
    notFound();
  }

  let shippingAddress: any = {};
  try {
    shippingAddress = typeof order.shippingAddress === "string" ? JSON.parse(order.shippingAddress) : order.shippingAddress;
  } catch {
    shippingAddress = {};
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10 animate-fade-in">
      <OrderConfirmationCartSync
        shouldClear={Boolean(searchParams?.paid === "1" && order.payment?.status === "COMPLETED")}
      />
      {/* Header Badge & Hero */}
      <div className="text-center space-y-4 bg-[#0E0E0E] border border-[#222222] p-8 sm:p-12">
        <div className="w-16 h-16 rounded-full bg-emerald-950 border border-emerald-500 text-emerald-400 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div className="space-y-1">
          <span className="text-xs font-mono font-bold tracking-widest text-emerald-400 uppercase">
            {order.payment?.status === "COMPLETED"
              ? "Order Confirmed & Paid"
              : "Order Received"}
          </span>
          <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
            WEAR YOUR DISTRICT
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 max-w-md mx-auto">
            Thanks for shopping with District19. Your order <strong className="text-white">#{order.orderNumber}</strong> is being prepared in our warehouse.
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-4 text-xs font-mono text-neutral-400">
          <span>Tracking ID: <strong className="text-white">{order.trackingNumber || order.shipment?.trackingCode || "BD982710IN"}</strong></span>
          <span>•</span>
          <span>Courier: <strong className="text-white">{order.carrier || "Bluedart Express"}</strong></span>
          <span>•</span>
          <span>Estimated Delivery: <strong className="text-white">{formatDate(order.estimatedDelivery || new Date(Date.now() + 3 * 24 * 60 * 60 * 1000))}</strong></span>
        </div>
      </div>

      {/* Grid: Order Items & Delivery Summary */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        {/* Purchased Items (7 cols) */}
        <div className="md:col-span-7 bg-[#0E0E0E] border border-[#222222] p-6 space-y-4">
          <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-3">
            Purchased Pieces ({order.items.reduce((s, i) => s + i.quantity, 0)})
          </h3>

          <div className="divide-y divide-[#222] space-y-3">
            {order.items.map((item) => {
              let snap: any = null;
              let placementsMeta: any = null;
              let breakdown: any[] | null = null;
              if (item.priceSnapshotJson) {
                try {
                  snap = JSON.parse(item.priceSnapshotJson);
                } catch {
                  snap = null;
                }
              }
              if (item.customPlacements) {
                try {
                  placementsMeta = JSON.parse(item.customPlacements);
                } catch {
                  placementsMeta = null;
                }
              }
              if (item.placementBreakdownJson) {
                try {
                  breakdown = JSON.parse(item.placementBreakdownJson);
                } catch {
                  breakdown = null;
                }
              }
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
                return {
                  label: formatPlacementDisplayLabel(rawId, pl.label),
                  price: Number(pl.amount ?? pl.price ?? 0),
                  artworkUrl: pl.artworkUrl || matchingPrint?.artworkUrl || null,
                  text: matchingPrint?.text as string | undefined,
                };
              });
              return (
              <div key={item.id} className="pt-3 flex gap-4 items-center">
                <div className="relative w-16 aspect-[4/5] bg-neutral-900 overflow-hidden flex-shrink-0 border border-[#222]">
                  {item.imageUrl && (
                    <Image
                      src={item.imageUrl}
                      alt={item.productName}
                      fill
                      className="object-cover"
                      sizes="80px"
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold uppercase text-white truncate">
                    {item.productName}
                  </h4>
                  <p className="text-[11px] font-mono text-neutral-400 flex flex-wrap items-center gap-1.5">
                    <span>Size: {item.size}</span>
                    <span>•</span>
                    <span>
                      {item.gsm || snap?.gsm || 240} GSM
                      {(item.weightLabel || snap?.weightLabel) ? ` · ${item.weightLabel || snap?.weightLabel}` : ""}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      {snap?.colorHex && (
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/25 inline-block"
                          style={{ backgroundColor: snap.colorHex }}
                        />
                      )}
                      <span>{item.color}</span>
                    </span>
                    <span>•</span>
                    <span>Qty: {item.quantity}</span>
                  </p>
                  {(snap || normalizedPlacements.length > 0) && (
                    <div className="mt-1 space-y-1">
                      {snap && (
                        <p className="text-[10px] font-mono text-neutral-400">
                          Base ₹{snap.basePrice}
                          {(() => {
                            const wd = Number(item.weightDelta ?? snap?.weightDelta ?? snap?.weightSurcharge ?? 0);
                            if (wd === 0) return "";
                            return wd < 0 ? ` · ${snap.gsm} GSM -₹${Math.abs(wd)}` : ` · ${snap.gsm} GSM +₹${wd}`;
                          })()}
                          {Number(snap.customColorSurcharge) > 0 ? ` · Custom hue +₹${snap.customColorSurcharge}` : ""}
                        </p>
                      )}
                      {normalizedPlacements.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-0.5">
                          {normalizedPlacements.map((pl, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1.5 text-[10px] font-mono text-neutral-300 bg-[#141414] border border-[#262626] px-2 py-0.5"
                            >
                              {pl.artworkUrl && (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={pl.artworkUrl}
                                  alt={`${pl.label} thumbnail`}
                                  className="w-4 h-4 object-contain rounded-sm bg-neutral-900"
                                />
                              )}
                              <span>
                                {pl.label}: {pl.price > 0 ? `+₹${pl.price}` : "Included"}
                                {pl.text ? ` ("${pl.text}")` : ""}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <span className="text-xs font-mono font-bold text-white">
                  {formatCurrency(item.price * item.quantity)}
                </span>
              </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#222] space-y-2 text-xs font-mono text-neutral-300">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="text-white">{formatCurrency(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Discount ({order.couponCode})</span>
                <span>-{formatCurrency(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Shipping</span>
              <span className="text-white">{order.shippingFee === 0 ? "FREE" : formatCurrency(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-[#222]">
              <span>Total Paid</span>
              <span>{formatCurrency(order.total)}</span>
            </div>
          </div>
        </div>

        {/* Shipping & Payment Meta (5 cols) */}
        <div className="md:col-span-5 space-y-6">
          <div className="bg-[#0E0E0E] border border-[#222222] p-6 space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
              Shipping Destination
            </h4>
            <p className="text-xs text-neutral-300 font-mono leading-relaxed">
              <strong className="text-white block">{shippingAddress.fullName}</strong>
              {shippingAddress.addressLine1} {shippingAddress.addressLine2 || ""}<br />
              {shippingAddress.city}, {shippingAddress.state} - {shippingAddress.postalCode}<br />
              Phone: {shippingAddress.phone}<br />
              Email: {order.guestEmail}
            </p>
          </div>

          <div className="bg-[#0E0E0E] border border-[#222222] p-6 space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
              Payment Details
            </h4>
            <div className="text-xs font-mono text-neutral-300 space-y-1">
              <div className="flex justify-between">
                <span>Method:</span>
                <span className="text-white font-bold">{order.payment?.paymentMethod || "UPI"}</span>
              </div>
              <div className="flex justify-between">
                <span>Transaction Ref:</span>
                <span className="text-neutral-400 truncate max-w-[140px]">{order.payment?.transactionId || "TXN_99210"}</span>
              </div>
              <div className="flex justify-between">
                <span>Status:</span>
                <span className="text-emerald-400 font-bold uppercase">{order.payment?.status || "COMPLETED"}</span>
              </div>
            </div>
          </div>

          {/* Flipkart / Amazon / Shopify Style WhatsApp Live Order Card */}
          <div className="bg-gradient-to-br from-[#0c1a10] to-[#0E0E0E] border border-[#25D366]/40 p-6 space-y-3 rounded-2xl">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#25D366] opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#25D366]" />
              </span>
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#25D366]">
                WhatsApp Live Delivery Updates
              </h4>
            </div>
            <p className="text-xs text-neutral-300 font-sans leading-relaxed">
              Get real-time dispatch, transit, out-for-delivery, and delivery OTP alerts directly on WhatsApp.
            </p>
            <a
              href={getWhatsAppLink(
                `Hi District19! Please send real-time WhatsApp updates for my Order #${order.orderNumber} (Tracking AWB: ${order.trackingNumber || "BD982710IN"}).`
              )}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat with District19 on WhatsApp, opens in a new tab"
              className="w-full min-h-[44px] py-2.5 px-4 rounded-full bg-[#25D366] hover:bg-[#20ba5a] text-black font-black uppercase text-xs tracking-wider flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <WhatsAppIcon variant="solid" size={16} />
              <span>TRACK ORDER ON WHATSAPP APP</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-[#222]">
        <Link href="/shop" className="w-full sm:w-auto">
          <Button variant="secondary" size="md" className="w-full sm:w-auto">
            CONTINUE SHOPPING
          </Button>
        </Link>
        <Link href="/account/orders" className="w-full sm:w-auto">
          <Button variant="primary" size="md" className="w-full sm:w-auto flex items-center justify-center gap-2">
            <span>TRACK IN YOUR ACCOUNT</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
