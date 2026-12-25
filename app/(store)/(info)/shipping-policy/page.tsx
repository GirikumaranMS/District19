import React from "react";
import siteConfig from "@/config/site";

export const metadata = {
  title: "Shipping Policy",
  description: "Information on PAN India dispatch timelines, shipping coverage, courier partners, and delivery windows.",
};

export default function ShippingPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-neutral-300 font-sans text-sm leading-relaxed">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-amber-400">
          Fulfillment &amp; Delivery Protocols • PAN India
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
          PAN INDIA SHIPPING &amp; DELIVERY POLICY
        </h1>
      </div>

      <div className="space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">1. PAN India Coverage &amp; Dispatch</h2>
          <p>
            District19 delivers to serviceable postal PIN codes across India. All items are produced to order, packaged with tamper-proof security seals, and follow our {siteConfig.shipping.dispatchLabel.toLowerCase()} fulfillment schedule.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">2. Free Shipping Threshold</h2>
          <p>
            We provide <strong>FREE Standard Shipping</strong> across India on all cart values exceeding <strong>₹{siteConfig.shipping.freeShippingThreshold}</strong>. For orders with a subtotal below ₹{siteConfig.shipping.freeShippingThreshold}, a flat delivery fee of ₹{siteConfig.shipping.flatShippingFee} is applied at checkout.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">3. Courier Partners &amp; Live Tracking</h2>
          <p>
            We partner with reliable logistics carriers including {siteConfig.shipping.defaultCarrier}, Delhivery, and DTDC. Once your parcel is dispatched, you will receive an update containing your live tracking AWB code to track your package in real-time.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">4. Estimated Delivery Timelines</h2>
          <p className="text-xs text-neutral-400">
            {siteConfig.shipping.dispatchLabel} ({siteConfig.shipping.minDays}–{siteConfig.shipping.maxDays} business days depending on destination PIN code).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">5. Custom T-Shirt Studio Orders</h2>
          <p>
            Custom printed garments crafted via our Custom Studio undergo quality curing and print inspection before packing as part of our {siteConfig.shipping.dispatchLabel.toLowerCase()} window.
          </p>
        </section>

        <section className="space-y-2 border-l-2 border-amber-400 pl-4 py-1">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">6. Delivery & Cancellation Note</h2>
          <p>
            Because all District19 items are produced on-demand or custom-printed, general returns or size exchanges are not accepted once delivered. For any transit damage or manufacturing defects, refer to our Cancellation & Defects clause in the{" "}
            <a href="/terms" className="text-amber-400 hover:underline">Terms of Service</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
