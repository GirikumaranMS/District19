import React from "react";
import Link from "next/link";
import siteConfig, { getWhatsAppLink } from "@/config/site";

export const metadata = {
  title: "Account & Data Deletion",
  description:
    "Instructions on how to request permanent deletion of your District19 account and associated personal data.",
};

export default function DataDeletionPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-[#D4D4D4] font-sans text-sm leading-relaxed">
      <div className="border-b border-white/10 pb-6 space-y-2">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-amber-400">
          Privacy &amp; Compliance
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-[#F5F5F5]">
          DATA &amp; ACCOUNT DELETION
        </h1>
        <p className="text-sm text-[#A3A3A3]">
          How District19 customers can permanently remove account, social login, and personal profile data.
        </p>
      </div>

      <div className="space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-[#F5F5F5] tracking-wide">
            1. What Gets Deleted
          </h2>
          <p>
            Upon verifying your request, District19 deletes or anonymizes your user profile, linked Google or Facebook OAuth identifiers, saved shipping addresses, wishlist items, saved Custom Studio drafts, and active login sessions. Order invoices required by statutory tax law are retained strictly as anonymized accounting records.
          </p>
        </section>

        <section className="space-y-2 border-l-2 border-amber-400 pl-4 py-1">
          <h2 className="text-base font-bold uppercase text-[#F5F5F5] tracking-wide">
            2. How to Request Data Deletion
          </h2>
          <ol className="list-decimal pl-5 space-y-2">
            <li>
              Email{" "}
              <a href={`mailto:${siteConfig.contact.email}`} className="text-amber-400 hover:underline font-medium">
                {siteConfig.contact.email}
              </a>{" "}
              from your registered email address with the subject line{" "}
              <strong className="text-[#F5F5F5]">Delete My District19 Data</strong>.
            </li>
            <li>
              Or reach our support desk on WhatsApp at{" "}
              <a
                href={getWhatsAppLink()}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chat with District19 on WhatsApp, opens in a new tab"
                className="text-amber-400 hover:underline font-medium"
              >
                {siteConfig.contact.phoneFormatted}
              </a>{" "}
              with your registered email or order number so we can verify ownership.
            </li>
            <li>
              If you signed in via Facebook, you can also revoke District19 app access from your Facebook Settings &rarr; Apps and Websites panel, then email us to clear stored profile data.
            </li>
          </ol>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold uppercase text-[#F5F5F5] tracking-wide">
            3. Confirmation
          </h2>
          <p>
            We send an email confirmation once your account and linked OAuth data have been deleted from our database. For additional questions, review our{" "}
            <Link href="/privacy-policy" className="text-amber-400 hover:underline">
              Privacy Policy
            </Link>{" "}
            or visit{" "}
            <Link href="/contact" className="text-amber-400 hover:underline">
              Contact Us
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
