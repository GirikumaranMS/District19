import React from "react";
import Link from "next/link";
import siteConfig from "@/config/site";

export const metadata = {
  title: "Terms & Conditions",
  description:
    "Terms and conditions of service, prepaid payments, cancellation rules, and defective goods protocol for District19.",
};

export default function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-neutral-300 font-sans text-sm leading-relaxed">
      <div className="border-b border-[#222] pb-6 space-y-2">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-amber-400">
          Legal Agreement
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white">
          TERMS &amp; CONDITIONS
        </h1>
        <p className="text-xs font-mono text-neutral-400">
          Operated by [LEGAL BUSINESS NAME] · Last updated: [DATE]
        </p>
      </div>

      <div className="space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            1. Agreement to Terms
          </h2>
          <p>
            By browsing, configuring custom artwork, or purchasing from District19 (operated by [LEGAL BUSINESS NAME], referred to as &quot;we&quot;, &quot;us&quot;, &quot;our&quot;), you agree to be bound by these Terms &amp; Conditions, our{" "}
            <Link href="/privacy-policy" className="text-amber-400 hover:underline">
              Privacy Policy
            </Link>
            ,{" "}
            <Link href="/shipping-policy" className="text-amber-400 hover:underline">
              Shipping Policy
            </Link>
            , and{" "}
            <Link href="/returns-refunds" className="text-amber-400 hover:underline">
              Refund &amp; Cancellation Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            2. Pricing &amp; Prepaid Online Payments
          </h2>
          <p>
            All product prices are quoted in Indian Rupees (INR) and are subject to change without prior notice. Orders are strictly prepaid online via{" "}
            <strong className="text-white">PayU Hosted Checkout</strong> using UPI, Credit/Debit Cards, or Net Banking. Cash on Delivery (COD) is not available. An order is confirmed for production only after successful server-side payment verification.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            3. Intellectual Property &amp; Custom Artwork
          </h2>
          <p>
            All original graphics, brand marks, and typography displayed on District19 remain the property of [LEGAL BUSINESS NAME]. By uploading custom artwork to our Custom Studio, you represent and warrant that you own the copyright or hold valid licenses for that artwork.
          </p>
        </section>

        <section className="space-y-2 border-l-2 border-amber-400 pl-4 py-1">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">
            4. Made-to-Order Production, Cancellation &amp; Defects Protocol
          </h2>
          <p>{siteConfig.policies.noReturnsNotice}</p>
          <p>{siteConfig.policies.cancellationAndDefectsNotice}</p>
        </section>

        <section className="space-y-2 border border-[#222] bg-[#0E0E0E] p-5">
          <h2 className="text-sm font-bold uppercase text-white tracking-wide">
            5. Business Identity &amp; Governing Law
          </h2>
          <ul className="text-xs font-mono text-neutral-300 space-y-1.5">
            <li>Legal Business Name: [LEGAL BUSINESS NAME]</li>
            <li>Registered Office: [REGISTERED OFFICE ADDRESS, CITY, STATE, PIN]</li>
            <li>GSTIN: [GSTIN / TAX ID]</li>
            <li>Jurisdiction: Courts of [CITY, STATE], India</li>
            <li>
              Support:{" "}
              <a
                href={`tel:${siteConfig.contact.phone.replace(/\s+/g, "")}`}
                className="text-amber-400 hover:underline"
              >
                {siteConfig.contact.phoneFormatted}
              </a>{" "}
              ·{" "}
              <a href={`mailto:${siteConfig.contact.email}`} className="text-white hover:underline">
                {siteConfig.contact.email}
              </a>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
