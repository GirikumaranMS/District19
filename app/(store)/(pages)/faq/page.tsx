"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

export default function FAQPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: "What makes District19 T-shirts heavyweight?",
      a: "Our signature tees are spun from 100% combed ring-spun cotton at 240+ GSM (grams per square meter), compared to industry average tees which are 140–160 GSM. This gives them a substantial handfeel, structured drape, and prevents cling.",
    },
    {
      q: "How should I choose my size for an oversized fit?",
      a: "Our T-shirts are already engineered with an intentional oversized boxy cut and dropped shoulders. If you want the relaxed streetwear look shown on our models, order your regular size. If you prefer a traditional standard fit, size down by one.",
    },
    {
      q: "How fast is shipping across India?",
      a: "All orders are processed and dispatched from our Bengaluru fulfillment center within 24–48 hours. Metro cities receive delivery in 2–3 business days; other regions take 3–5 business days.",
    },
    {
      q: "Is shipping free?",
      a: "Yes! Free standard Bluedart express shipping is automatically applied at checkout for all orders over ₹999. For orders under ₹999, a flat ₹99 shipping fee applies.",
    },
    {
      q: "What is the return & exchange policy?",
      a: "We offer a 7-day hassle-free return and exchange policy from the date of delivery. Items must be unworn, unwashed, and have the original District19 tags intact. We provide doorstep courier pickup.",
    },
    {
      q: "How do I care for 240 GSM heavy cotton?",
      a: "Machine wash cold inside out with like colors. Use mild detergent. Line dry in shade or tumble dry low. Do not iron directly on puff prints or graphics.",
    },
    {
      q: "Will Limited Drops be restocked?",
      a: "Limited Drops and numbered capsules (such as 19/19) are produced in strictly one-time batches. Once sold out, they are archived permanently in our vault.",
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
