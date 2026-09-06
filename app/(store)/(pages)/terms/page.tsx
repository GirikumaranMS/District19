import React from "react";

export const metadata = {
  title: "Terms & Conditions — District19",
  description: "Terms and conditions of service for District19 website.",
};

export default function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-neutral-300 font-sans text-sm leading-relaxed">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Legal Agreement
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
          TERMS & CONDITIONS
        </h1>
      </div>

      <div className="space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">1. Agreement to Terms</h2>
          <p>By browsing, accessing, or purchasing from District19 (&quot;the website&quot;), you agree to be bound by these Terms and Conditions and our Privacy Policy.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">2. Product Availability & Pricing</h2>
          <p>All prices are listed in Indian Rupees (INR) inclusive of applicable taxes. We reserve the right to modify prices or limit order quantities on limited numbered capsules.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">3. Intellectual Property</h2>
          <p>All trademarks, graphics, typography, photography, and brand assets displayed on District19 are the exclusive intellectual property of District19 Apparel Labs.</p>
        </section>
      </div>
    </div>
  );
}
