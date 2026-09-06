import React from "react";

export const metadata = {
  title: "Shipping & Delivery Policy — District19",
  description: "Information on dispatch timelines, shipping zones, courier partners and delivery speeds.",
};

export default function ShippingPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-neutral-300 font-sans text-sm leading-relaxed">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Courier Protocols
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
          SHIPPING & DELIVERY POLICY
        </h1>
      </div>

      <div className="space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">1. Processing & Dispatch</h2>
          <p>All orders placed on District19 are packed and dispatched from our primary fulfillment facility in Bengaluru within 24 to 48 business hours (excluding Sundays and national holidays).</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">2. Free Shipping Threshold</h2>
          <p>We provide <strong>FREE Standard Shipping</strong> across India on all cart values exceeding <strong>₹999</strong>. For orders with a subtotal below ₹999, a flat delivery fee of ₹99 is applied at checkout.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">3. Courier Partners & Tracking</h2>
          <p>We partner with premier express logistics carriers including Bluedart Express, Delhivery, and DTDC. Once your parcel has left the district, you will receive an automated SMS and email containing your live tracking AWB code.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">4. Estimated Delivery Timelines</h2>
          <ul className="list-disc list-inside space-y-1 font-mono text-xs text-neutral-400">
            <li>Metro Cities (Bengaluru, Mumbai, Delhi-NCR, Hyderabad, Chennai, Kolkata): 2–3 Business Days</li>
            <li>Tier 2 & 3 Cities: 3–5 Business Days</li>
            <li>North East & Remote Regions: 5–7 Business Days</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
