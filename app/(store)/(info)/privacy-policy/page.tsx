import React from "react";
import Link from "next/link";
import siteConfig from "@/config/site";

export const metadata = {
  title: "Privacy Policy",
  description: "How District19 collects, uses, and protects customer and payment information.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-neutral-300 font-sans text-sm leading-relaxed">
      <div className="border-b border-[#222] pb-6 space-y-2">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-amber-400">
          Data Protection &amp; Compliance
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white">
          PRIVACY POLICY
        </h1>
        <p className="text-xs font-mono text-neutral-400">
          Operated by [LEGAL BUSINESS NAME] · Last updated: [DATE]
        </p>
      </div>

      <div className="space-y-6">
        <p>
          At District19 (&quot;[LEGAL BUSINESS NAME]&quot;, &quot;we&quot;, &quot;us&quot;), we value your trust and are committed to protecting your personal information. This Privacy Policy explains how we collect, use, and safeguard your data when you visit{" "}
          <span className="text-white">district19.in</span> or purchase from our store.
        </p>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            1. Information We Collect
          </h2>
          <p>
            When you create an account, design custom apparel, or place an order, we collect necessary contact and delivery details (full name, email address, mobile number, shipping address, city, state, PIN code, optional Instagram handle, and order notes). We never store raw credit/debit card numbers, CVV codes, UPI PINs, or net banking passwords on our servers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            2. Online Payments via PayU
          </h2>
          <p>
            All prepaid transactions (UPI, Credit/Debit Cards, and Net Banking) are tokenized and processed securely through{" "}
            <strong className="text-white">PayU Hosted Checkout</strong>, a PCI-DSS Level 1 compliant payment gateway using 256-bit SSL encryption and server-side SHA-512 hash verification. Cash on Delivery is not supported.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            3. Order Updates &amp; Communications
          </h2>
          <p>
            We use your contact details to send transactional order confirmations, production updates, and shipment tracking alerts. Promotional drop updates are sent only if you opt in.
          </p>
        </section>

        <section className="space-y-2 border border-[#222] bg-[#0E0E0E] p-5">
          <h2 className="text-sm font-bold uppercase text-white tracking-wide">
            4. Business &amp; Grievance Contact Details
          </h2>
          <ul className="text-xs font-mono text-neutral-300 space-y-1.5">
            <li>Legal Entity: [LEGAL BUSINESS NAME]</li>
            <li>Registered Address: [REGISTERED OFFICE / STUDIO ADDRESS, CITY, STATE, PIN]</li>
            <li>Grievance Officer: [GRIEVANCE OFFICER NAME]</li>
            <li>
              Email:{" "}
              <a href={`mailto:${siteConfig.contact.email}`} className="text-amber-400 hover:underline">
                {siteConfig.contact.email}
              </a>
            </li>
            <li>
              Phone / WhatsApp:{" "}
              <a
                href={`tel:${siteConfig.contact.phone.replace(/\s+/g, "")}`}
                className="text-amber-400 hover:underline"
              >
                {siteConfig.contact.phoneFormatted}
              </a>
            </li>
          </ul>
          <p className="text-xs text-neutral-400 pt-2">
            You can also submit inquiries on our{" "}
            <Link href="/contact" className="text-amber-400 hover:underline">
              Contact Us
            </Link>{" "}
            page.
          </p>
        </section>
      </div>
    </div>
  );
}
