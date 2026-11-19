import React from "react";
import siteConfig from "@/config/site";

export const metadata = {
  title: "Terms & Conditions — District19",
  description: "Terms and conditions of service, cancellation policy, and defective goods protocol for District19.",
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
          <p>
            By browsing, accessing, configuring artwork, or purchasing from District19 (&quot;the website&quot;, &quot;we&quot;, &quot;us&quot;), you agree to be bound by these Terms and Conditions and our Privacy Policy. If you do not agree to all terms, please discontinue use of this site immediately.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">2. Product Specifications & Pricing</h2>
          <p>
            All products, silhouettes, French Terry fabrics (240–250 GSM), and print placements are described as accurately as possible. Prices are quoted in Indian Rupees (INR) and are subject to change without prior notice. We reserve the right to limit order quantities on limited numbered capsules and seasonal drops.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">3. Intellectual Property & Custom Artwork</h2>
          <p>
            All original graphics, brand marks, and typography displayed on District19 remain our exclusive property. By uploading custom artwork or designs to our Custom Studio, you represent and warrant that you own the rights to such artwork or have obtained appropriate licenses. District19 reserves the right to reject designs that infringe on third-party trademarks or contain unlawful content.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">4. Custom Printing, Made-to-Order & No-Return Policy</h2>
          <p>
            All District19 custom and made-to-order garments are individually printed, heat-pressed, and tailored according to your specific specifications (garment color, sizing, GSM, and print placements). Consequently, <strong>we do not accept cancellations once production/printing has commenced, and general returns or size-preference exchanges are strictly not offered</strong>. Customers are strongly encouraged to inspect the detailed Size Guide and placement specifications prior to placing an order.
          </p>
        </section>

        <section className="space-y-2 border-l-2 border-amber-400 pl-4 py-1">
          <h2 className="text-base font-bold uppercase text-white tracking-wide">5. Cancellation & Defects (Consumer Protection Notice)</h2>
          <p>
            {siteConfig.policies.cancellationAndDefectsNotice}
          </p>
          <p className="pt-2 text-xs text-neutral-400">
            For defective claims, please reach out directly to customer support via WhatsApp at{" "}
            <a
              href={siteConfig.contact.whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-400 hover:underline"
            >
              {siteConfig.contact.phoneFormatted}
            </a>{" "}
            or email{" "}
            <a href={`mailto:${siteConfig.contact.email}`} className="text-white hover:underline">
              {siteConfig.contact.email}
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
