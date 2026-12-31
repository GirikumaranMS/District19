"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import siteConfig from "@/config/site";

export default function FAQPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: "What makes District19 garments and cotton knits distinctive?",
      a: "Our custom tees, hoodies, and sweatshirts are available in multiple fabric weights (GSM) so you can choose a lighter breathable feel or a denser, structured drape with dropped shoulders and durable ribbed necklines.",
    },
    {
      q: "How does the Custom T-Shirt Studio work?",
      a: "Our Custom Studio allows you to select a garment silhouette, choose your color, pick your print placement, and upload your high-resolution artwork. Each order is custom printed and quality inspected before dispatch.",
    },
    {
      q: "What printing methods are used?",
      a: "We utilize precision direct digital printing that transfers high-definition, vibrant graphics into the cotton fibers. The print is flexible, stretchable, and engineered to resist peeling or fading through regular laundering.",
    },
    {
      q: "How should I choose my size for a streetwear fit?",
      a: "All District19 tees feature an intentional dropped-shoulder boxy cut. Order your true standard size for a relaxed streetwear silhouette. If you prefer a closer regular fit, consider ordering one size down.",
    },
    {
      q: "Do you deliver PAN India and what are the shipping timelines?",
      a: `We deliver across India with reliable courier partners. ${siteConfig.shipping.dispatchLabel} (${siteConfig.shipping.minDays}–${siteConfig.shipping.maxDays} business days depending on destination PIN code).`,
    },
    {
      q: "Is shipping free?",
      a: `Yes! Free delivery is automatically applied at checkout for all orders of ₹${siteConfig.shipping.freeShippingThreshold} or more. For orders below ₹${siteConfig.shipping.freeShippingThreshold}, a delivery fee of ₹${siteConfig.shipping.flatShippingFee} applies.`,
    },
    {
      q: "Can I order or chat directly on WhatsApp?",
      a: "Absolutely! Click our floating WhatsApp widget or the contact links on any custom design to instantly chat with our team regarding custom requirements or order queries.",
    },
    {
      q: "What payment methods are accepted?",
      a: "We accept 100% online prepaid payments via PayU Hosted Checkout, supporting UPI (GPay, PhonePe, Paytm, QR), Credit & Debit Cards (Visa, Mastercard, RuPay), and Net Banking. Cash on Delivery (COD) is not available.",
    },
    {
      q: "What is your return and cancellation policy?",
      a: "Because all District19 items are produced to order, orders cannot be cancelled once in production and returns or size exchanges are not accepted. If your order arrives damaged, defective or with a printing error, contact us on WhatsApp +91 94453 77955 or district19official@gmail.com with photos and your order ID, and we will review it.",
    },
    {
      q: "How do I care for my printed tees?",
      a: "Machine wash cold inside out with like colors using mild detergent. Line dry in the shade. Do not iron directly on printed graphics — iron on reverse on low heat.",
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="border-b border-[#222] pb-6 space-y-2">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Knowledge Base
        </span>
        <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
          FREQUENTLY ASKED QUESTIONS
        </h1>
        <p className="text-xs sm:text-sm text-neutral-400">
          Everything you need to know about fabric specs, sizing, drops and deliveries.
        </p>
      </div>

      <div className="divide-y divide-[#222] border border-[#222] bg-[#0E0E0E]">
        {faqs.map((faq, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={idx} className="p-6">
              <button
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="w-full flex items-center justify-between text-left gap-4 text-sm sm:text-base font-bold uppercase tracking-tight text-white hover:text-neutral-300 transition-colors"
              >
                <span>{faq.q}</span>
                <ChevronDown
                  className={`w-5 h-5 text-neutral-400 transition-transform duration-200 flex-shrink-0 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isOpen && (
                <div className="pt-4 text-xs sm:text-sm text-neutral-300 leading-relaxed font-sans animate-fade-in">
                  <p>{faq.a}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
