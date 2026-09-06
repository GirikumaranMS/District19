import React from "react";

export const metadata = {
  title: "Privacy Policy — District19",
  description: "How District19 protects and handles customer data.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-neutral-300 font-sans text-sm leading-relaxed">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Data Security
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
          PRIVACY POLICY
        </h1>
      </div>

      <div className="space-y-6">
        <p>At District19, we value your trust and are committed to protecting your personal information. This Privacy Policy details how we collect, use, and safeguard data when you visit or make a purchase from our website.</p>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">1. Information We Collect</h2>
          <p>When you place an order or create an account, we collect necessary shipping and contact details (name, email, phone number, address). We never store raw credit card numbers or banking passwords on our servers.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">2. Payment Security</h2>
          <p>All transactions are tokenized and processed through PCI-DSS Level 1 compliant payment gateways (Razorpay / Stripe) using 256-bit SSL encryption.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">3. Communications</h2>
          <p>We only send order transactional emails, dispatch tracking alerts, and priority drop notifications if you have opted into the District19 newsletter.</p>
        </section>
      </div>
    </div>
  );
}
