import React from "react";
import Link from "next/link";
import siteConfig from "@/config/site";

export const metadata = {
  title: "Shipping Policy",
  description:
    "PAN India dispatch timelines, prepaid shipping charges, courier partners, and delivery windows for District19.",
};

export default function ShippingPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-neutral-300 font-sans text-sm leading-relaxed">
      <div className="border-b border-[#222] pb-6 space-y-2">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-amber-400">
          Fulfillment &amp; Delivery Protocols • PAN India
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white">
          PAN INDIA SHIPPING &amp; DELIVERY POLICY
        </h1>
        <p className="text-xs font-mono text-neutral-400">
          Dispatched from [WAREHOUSE CITY, STATE] · Operated by [LEGAL BUSINESS NAME]
        </p>
      </div>

      <div className="space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            1. PAN India Coverage &amp; Dispatch
          </h2>
          <p>
            District19 delivers to serviceable postal PIN codes across India. All items are produced to order, packaged with tamper-proof security seals at our facility ([DISPATCH STUDIO / WAREHOUSE ADDRESS]), and follow our {siteConfig.shipping.dispatchLabel.toLowerCase()} fulfillment schedule.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            2. Free Shipping Threshold &amp; Prepaid Orders
          </h2>
          <p>
            All orders are prepaid online via UPI, Credit/Debit Cards, or Net Banking through Cashfree Payments (Cash on Delivery is unavailable). We provide{" "}
            <strong>FREE Standard Shipping</strong> across India on all orders of{" "}
            <strong>₹{siteConfig.shipping.freeShippingThreshold} and above</strong>. For orders below ₹{siteConfig.shipping.freeShippingThreshold}, a flat standard delivery charge of ₹{siteConfig.shipping.flatShippingFee} applies at checkout.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            3. Courier Partners &amp; Live Tracking
          </h2>
          <p>
            We partner with trusted national logistics providers including {siteConfig.shipping.defaultCarrier}, Delhivery, and DTDC. Once dispatched, you will receive an AWB tracking number so you can monitor your parcel on our{" "}
            <Link href="/track-order" className="text-amber-400 hover:underline">
              Track Order
            </Link>{" "}
            page.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            4. Estimated Delivery Timelines
          </h2>
          <p className="text-xs text-neutral-400">
            {siteConfig.shipping.dispatchLabel} ({siteConfig.shipping.minDays}–{siteConfig.shipping.maxDays} business days depending on destination PIN code and courier connectivity).
          </p>
        </section>

        <section className="space-y-2 border-l-2 border-amber-400 pl-4 py-1">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            5. Delivery Issues, Cancellations &amp; Transit Damage
          </h2>
          <p>
            Because every garment is printed on demand, returns or size exchanges are not accepted after delivery. For damaged parcels, missing items, or pre-production cancellations, review our{" "}
            <Link href="/returns-refunds" className="text-amber-400 hover:underline">
              Refund &amp; Cancellation Policy
            </Link>{" "}
            or{" "}
            <Link href="/contact" className="text-amber-400 hover:underline">
              Contact Us
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
