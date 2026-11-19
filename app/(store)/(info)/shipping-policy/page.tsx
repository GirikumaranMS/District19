import React from "react";
import siteConfig from "@/config/site";

export const metadata = {
  title: "PAN India Shipping & Delivery Policy — District19",
  description: "Information on PAN India express dispatch timelines, shipping coverage, courier partners, and delivery speeds.",
};

export default function ShippingPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-neutral-300 font-sans text-sm leading-relaxed">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-amber-400">
          Express Logistics Protocols • PAN India
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
          PAN INDIA SHIPPING & DELIVERY POLICY
        </h1>
      </div>

      <div className="space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">1. PAN India Coverage & Dispatch</h2>
          <p>
            District19 delivers to serviceable postal PIN codes across India. All orders are packaged with tamper-proof security seals and dispatched from our primary fulfillment center within 24 to 48 business hours.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">2. Free Express Shipping Threshold</h2>
          <p>
            We provide <strong>FREE Express Shipping</strong> across India on all cart values exceeding <strong>₹{siteConfig.shipping.freeShippingThreshold}</strong>. For orders with a subtotal below ₹{siteConfig.shipping.freeShippingThreshold}, a nominal flat delivery fee of ₹99 is applied at checkout.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">3. Courier Partners & Live Tracking</h2>
          <p>
            We partner with premier express logistics carriers including {siteConfig.shipping.defaultCarrier}, Delhivery Air, and DTDC. Once your parcel is dispatched, you will receive an update containing your live tracking AWB code to track your package in real-time.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">4. Estimated Delivery Timelines</h2>
          <p className="text-xs text-neutral-400">
            Standard delivery timeline is {siteConfig.shipping.minDays}–{siteConfig.shipping.maxDays} business days depending on delivery location:
          </p>
          <ul className="list-disc list-inside space-y-1 font-mono text-xs text-neutral-400">
            <li>Tier 1 Metro Hubs: 3–4 Business Days</li>
            <li>Tier 2 & 3 Cities: 4–6 Business Days</li>
            <li>Special Regions (Island territories, remote locations): 5–7 Business Days</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">5. Custom T-Shirt Studio (No MOQ) Orders</h2>
          <p>
            Custom printed t-shirts (DTF Transfers) crafted via our online Custom Studio undergo quality curing and print inspection before packing, adding approximately 24 hours to standard dispatch timelines.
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
