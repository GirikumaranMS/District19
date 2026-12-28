"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Package, Search, Truck, CheckCircle2, ArrowRight, ShieldCheck } from "lucide-react";
import siteConfig, { getInstagramDmLink, getWhatsAppLink } from "@/config/site";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { InstagramGlyph } from "@/components/ui/BrandSocialGlyphs";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface TrackingData {
  orderNumber: string;
  status: string;
  total: number;
  createdAt: string;
  estimatedDelivery: string | null;
  carrier: string | null;
  trackingCode: string | null;
  shipmentStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  items: Array<{
    id: string;
    productName: string;
    color: string;
    size: string;
    gsm: number | null;
    weightLabel: string | null;
    quantity: number;
    total: number;
  }>;
  events: Array<{
    id: string;
    status: string;
    note: string | null;
    createdAt: string;
  }>;
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tracking, setTracking] = useState<TrackingData | null>(null);

  const performLookup = async (ord: string, ctc: string) => {
    if (!ord.trim()) return;
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ order: ord.trim() });
      if (ctc.trim()) qs.set("contact", ctc.trim());
      const res = await fetch(`/api/orders/track?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setTracking(null);
        setError(data.message || "Could not look up that order.");
        return;
      }
      setTracking(data.tracking);
    } catch {
      setError("Network error checking order status.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const ord = params.get("order") || "";
    const ctc = params.get("email") || params.get("phone") || params.get("contact") || "";
    if (ord) {
      setOrderNumber(ord);
      if (ctc) setContact(ctc);
      void performLookup(ord, ctc);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLookup(orderNumber, contact);
  };

  return (
    <div className="min-h-[65vh] px-4 py-12 bg-[#0A0A0A]">
      <div className="max-w-2xl mx-auto space-y-8">
        <div className="border border-neutral-800 bg-[#121212] p-8 rounded-xl space-y-6 shadow-2xl">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
              <Package className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-mono font-bold tracking-widest uppercase text-amber-400">
                Live Shipment & Fulfillment Status
              </span>
              <h1 className="text-2xl font-black uppercase tracking-tight text-white">
                TRACK YOUR FIT
              </h1>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Order Number"
                placeholder="e.g. D19-2026-104829"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                required
              />
              <Input
                label="Email or 10-digit Phone"
                placeholder="Email or mobile used at checkout"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={loading}
              className="w-full flex items-center justify-center gap-2 text-xs tracking-widest"
            >
              <Search className="w-4 h-4" />
              <span>TRACK ORDER STATUS</span>
            </Button>
          </form>

          {error && (
            <div className="p-3 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
              {error}
            </div>
          )}

          {tracking && (
            <div className="pt-4 border-t border-neutral-800 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-neutral-400">ORDER #{tracking.orderNumber}</div>
                  <div className="text-lg font-black text-white uppercase">
                    Status: {tracking.status.replace(/_/g, " ")}
                  </div>
                </div>
                <div className="text-right font-mono text-xs">
                  <div className="text-white font-bold">₹{tracking.total.toLocaleString("en-IN")}</div>
                  <div className="text-neutral-400">
                    {tracking.paymentMethod} · {tracking.paymentStatus}
                  </div>
                </div>
              </div>

              <div className="p-3.5 bg-[#0A0A0A] border border-neutral-800 rounded flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                <div className="flex items-center gap-2 text-neutral-300">
                  <Truck className="w-4 h-4 text-amber-400" />
                  <span>
                    {tracking.carrier || "Bluedart Express"} ·{" "}
                    <strong className="text-white">
                      {tracking.trackingCode || "Preparing AWB"}
                    </strong>
                  </span>
                </div>
                {tracking.estimatedDelivery && (
                  <span className="text-neutral-400">
                    Est. Delivery: {new Date(tracking.estimatedDelivery).toLocaleDateString()}
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-mono font-bold uppercase text-neutral-400">
                  Milestone Timeline
                </h3>
                <div className="space-y-2">
                  {tracking.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3 bg-[#181818] border border-neutral-800 rounded flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-white uppercase">
                            {ev.status.replace(/_/g, " ")}
                          </div>
                          {ev.note && <div className="text-neutral-400 mt-0.5">{ev.note}</div>}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-neutral-500 shrink-0">
                        {new Date(ev.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="border-t border-neutral-800 pt-5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <a
                href={getWhatsAppLink()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-neutral-300 hover:text-white font-mono"
              >
                <WhatsAppIcon variant="outline" size={16} />
                <span>WhatsApp Support ({siteConfig.contact.phoneFormatted})</span>
              </a>
              <a
                href={getInstagramDmLink()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-neutral-300 hover:text-amber-400 font-mono"
              >
                <InstagramGlyph className="w-4 h-4" />
                <span>DM on Instagram</span>
              </a>
            </div>
            <Link
              href="/account/orders"
              className="inline-flex items-center gap-1.5 text-amber-400 hover:text-amber-300 font-mono uppercase"
            >
              My Account Orders <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="flex items-center justify-center gap-2 text-[11px] font-mono text-neutral-500">
            <ShieldCheck className="w-3.5 h-3.5 text-neutral-400" />
            <span>District19 Order Security</span>
          </div>
        </div>
      </div>
    </div>
  );
}
