import React from "react";

export const metadata = {
  title: "Returns & Exchanges — District19",
  description: "Hassle-free 7-day doorstep return and size exchange policy.",
};

export default function ReturnsPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-neutral-300 font-sans text-sm leading-relaxed">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Customer Satisfaction
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
          7-DAY RETURNS & EXCHANGES
        </h1>
      </div>

      <div className="space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">1. 7-Day Window</h2>
          <p>We want you to feel 100% confident in your district pieces. If the fit or style isn&apos;t right, you may initiate a return or size exchange within <strong>7 days</strong> of delivery confirmation.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">2. Condition Guidelines</h2>
          <p>Garments must be unworn, unwashed, free of perfume/stains, and returned in their original packaging with all District19 brand tags and labels attached.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">3. Doorstep Pickup & Refunds</h2>
          <p>Our courier partner will arrange a reverse pickup directly from your address. Once the item is inspected at our facility, refunds are processed within 48 hours to your original payment method (UPI / Bank Account).</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">4. Limited Drop Exclusions</h2>
          <p className="text-xs text-neutral-400 font-mono">
            * Note: Numbered limited capsules (e.g. 19/19 Vault drops) are strictly exchangeable for size only, subject to inventory availability, due to limited piece counts.
          </p>
        </section>
      </div>
    </div>
  );
}
