import React from "react";
import Link from "next/link";
import { Package, ArrowRight, ShieldCheck } from "lucide-react";
import siteConfig from "@/config/site";

export const metadata = {
  title: "Track Order — District19",
  description: "Track your District19 streetwear and custom print orders in real-time.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function TrackOrderPage() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-16 bg-[#0A0A0A]">
      <div className="max-w-md w-full border border-neutral-800 bg-[#121212] p-8 rounded-xl text-center space-y-6 shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-amber-400/10 border border-amber-400/30 flex items-center justify-center mx-auto text-amber-400">
          <Package className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="text-[10px] font-mono font-bold tracking-widest uppercase text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded">
            Live Order Tracking • Launching Phase 6
          </span>
          <h1 className="text-2xl font-black uppercase tracking-tight text-white">
            TRACK YOUR FIT
          </h1>
          <p className="text-sm text-neutral-400 leading-relaxed">
            Our real-time order tracking portal with milestone events, DTF print inspection logs, and live carrier tracking is launching in Phase 6.
          </p>
        </div>

        <div className="border-t border-neutral-800 pt-6 space-y-3">
          <p className="text-xs text-neutral-400">
            Need an immediate update on your order status? Reach our support team:
          </p>
          <div className="flex flex-col gap-2">
            <a
              href={siteConfig.contact.whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-white font-mono text-xs uppercase px-4 py-2.5 rounded-lg transition-colors"
            >
              WhatsApp Support ({siteConfig.contact.phoneFormatted})
            </a>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 text-amber-400 hover:text-amber-300 font-mono text-xs uppercase pt-2 transition-colors"
            >
              Back to Home <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 text-[11px] font-mono text-neutral-500 pt-2">
          <ShieldCheck className="w-3.5 h-3.5 text-neutral-400" />
          <span>District19 Order Security</span>
        </div>
      </div>
    </div>
  );
}
