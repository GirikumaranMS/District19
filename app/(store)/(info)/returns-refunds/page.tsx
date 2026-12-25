import React from "react";
import Link from "next/link";
import siteConfig from "@/config/site";

export const metadata = {
  title: "Returns & Refunds (Draft)",
  description:
    "Draft Returns, Cancellations, and Refunds policy template pending final store owner confirmation.",
};

export default function ReturnsRefundsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-[#D4D4D4] font-sans text-sm leading-relaxed">
      <div className="border-b border-white/10 pb-6 space-y-3">
        <div className="inline-flex items-center px-2.5 py-1 rounded-[4px] bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-mono uppercase tracking-wider">
          DRAFT TEMPLATE — FOR STORE OWNER REVIEW
        </div>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-[#F5F5F5]">
          RETURNS &amp; REFUNDS
        </h1>
        <p className="text-sm text-[#A3A3A3]">
          The sections below are placeholders to be finalized and approved by the District19 store owner before publishing binding timelines or fees.
        </p>
      </div>

      <div className="space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-[#F5F5F5] tracking-wide">
            1. Made-to-Order &amp; Custom-Printed Goods
          </h2>
          <p>{siteConfig.policies.noReturnsNotice}</p>
        </section>

        <section className="space-y-2 border-l-2 border-amber-400 pl-4 py-1">
          <h2 className="text-base font-bold uppercase text-[#F5F5F5] tracking-wide">
            2. Defective, Damaged, or Incorrect Items (Owner Review Required)
          </h2>
          <p>{siteConfig.policies.cancellationAndDefectsNotice}</p>
          <p className="text-xs font-mono text-amber-300">
            [OWNER TO CONFIRM: reporting window in days, required photo/video evidence, and resolution type.]
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-[#F5F5F5] tracking-wide">
            3. Order Cancellation Window (Owner Review Required)
          </h2>
          <p className="text-xs font-mono text-amber-300">
            [OWNER TO CONFIRM: cutoff window prior to print production start.]
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-[#F5F5F5] tracking-wide">
            4. Refund Processing &amp; Shipping Responsibility (Owner Review Required)
          </h2>
          <p className="text-xs font-mono text-amber-300">
            [OWNER TO CONFIRM: refund method, business-day processing timeline, and return-pickup shipping payer.]
          </p>
        </section>

        <section className="pt-4 border-t border-white/10 text-sm text-[#A3A3A3] flex flex-wrap gap-4">
          <Link href="/contact" className="text-amber-400 hover:underline">
            Contact Us ({siteConfig.contact.email})
          </Link>
          <Link href="/terms" className="text-[#F5F5F5] hover:text-amber-400 hover:underline">
            Terms &amp; Conditions
          </Link>
        </section>
      </div>
    </div>
  );
}
