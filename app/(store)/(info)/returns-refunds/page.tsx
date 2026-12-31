import React from "react";
import Link from "next/link";
import siteConfig from "@/config/site";

export const metadata = {
  title: "Refund & Cancellation Policy",
  description:
    "Refund, return, and order cancellation policy for District19 prepaid online orders.",
};

export default function ReturnsRefundsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-[#D4D4D4] font-sans text-sm leading-relaxed">
      <div className="border-b border-white/10 pb-6 space-y-2">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-amber-400">
          Order Policies · Prepaid Online Orders Only
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-[#F5F5F5]">
          REFUND &amp; CANCELLATION POLICY
        </h1>
        <p className="text-xs font-mono text-[#A3A3A3]">
          Operated by [LEGAL BUSINESS NAME] · Last updated: [DATE]
        </p>
      </div>

      <div className="space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-[#F5F5F5] tracking-wide">
            1. Made-to-Order &amp; Custom-Printed Garments
          </h2>
          <p>{siteConfig.policies.noReturnsNotice}</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-[#F5F5F5] tracking-wide">
            2. Order Cancellation Window
          </h2>
          <p>
            Orders paid online via Cashfree (UPI, Credit/Debit Cards, Net Banking) may be cancelled prior to entering print production (within [CANCELLATION WINDOW, e.g. 4 hours] of placing the order) from your{" "}
            <Link href="/account/orders" className="text-amber-400 hover:underline">
              My Orders
            </Link>{" "}
            page or by contacting our support desk. Once custom printing or garment preparation has started, cancellation requests cannot be accommodated.
          </p>
        </section>

        <section className="space-y-2 border-l-2 border-amber-400 pl-4 py-1">
          <h2 className="text-base font-bold uppercase text-[#F5F5F5] tracking-wide">
            3. Defective, Damaged, or Incorrect Items
          </h2>
          <p>{siteConfig.policies.cancellationAndDefectsNotice}</p>
          <p className="text-xs font-mono text-neutral-400">
            Please report damaged or incorrect deliveries within [REPORTING WINDOW, e.g. 48 hours] of delivery along with unboxing photos/video and your order ID (`#D19-...`).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-[#F5F5F5] tracking-wide">
            4. Refund Processing
          </h2>
          <p>
            Approved refunds (for pre-production cancellations or verified defective/transit-damaged items) are issued strictly back to the{" "}
            <strong className="text-white">original online payment method used on Cashfree</strong> (UPI, Card, or Net Banking) within [REFUND TIMELINE, e.g. 5–7 business days]. Because Cash on Delivery is not offered, no cash refunds apply.
          </p>
        </section>

        <section className="border border-white/10 bg-[#0E0E0E] p-5 space-y-1.5 text-xs font-mono text-neutral-300">
          <div className="font-bold uppercase text-white">Refund Support Desk</div>
          <div>Business Name: [LEGAL BUSINESS NAME]</div>
          <div>Return Address: [STUDIO / WAREHOUSE ADDRESS, CITY, STATE, PIN]</div>
          <div>
            Email:{" "}
            <a href={`mailto:${siteConfig.contact.email}`} className="text-amber-400 hover:underline">
              {siteConfig.contact.email}
            </a>{" "}
            · Phone:{" "}
            <a
              href={`tel:${siteConfig.contact.phone.replace(/\s+/g, "")}`}
              className="text-amber-400 hover:underline"
            >
              {siteConfig.contact.phoneFormatted}
            </a>
          </div>
        </section>

        <section className="pt-2 border-t border-white/10 text-sm text-[#A3A3A3] flex flex-wrap gap-4">
          <Link href="/contact" className="text-amber-400 hover:underline">
            Contact Us
          </Link>
          <Link href="/shipping-policy" className="text-[#F5F5F5] hover:text-amber-400 hover:underline">
            Shipping Policy
          </Link>
          <Link href="/terms" className="text-[#F5F5F5] hover:text-amber-400 hover:underline">
            Terms &amp; Conditions
          </Link>
        </section>
      </div>
    </div>
  );
}
