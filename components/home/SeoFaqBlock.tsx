"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, HelpCircle, ArrowRight } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Reveal } from "@/components/ui/Reveal";

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
  category?: string;
}

const FALLBACK_FAQS: FaqEntry[] = [
  {
    id: "garment-spec",
    question: "What garments and fabrics does District19 offer?",
    answer:
      "District19 garments are crafted from quality cotton knits in multiple fabric weights (GSM), featuring relaxed dropped shoulders and durable ribbed collars designed to maintain their shape through daily wear.",
  },
  {
    id: "custom-process",
    question: "How does the custom made-to-order printing work?",
    answer:
      "You can configure your custom apparel in our Custom Studio. Select your garment silhouette, pick your print placement, upload your artwork, and our team prints each order with precision direct printing.",
  },
  {
    id: "shipping-timeline",
    question: "How long does PAN-India shipping take to deliver?",
    answer: `${siteConfig.shipping.dispatchLabel} pan-India via ${siteConfig.shipping.defaultCarrier}. Free shipping starts at ₹${siteConfig.shipping.freeShippingThreshold}. Live AWB tracking is provided once shipped.`,
  },
];

export function SeoFaqBlock({ initialFaqs }: { initialFaqs?: FaqEntry[] }) {
  const [faqs, setFaqs] = useState<FaqEntry[]>(
    initialFaqs && initialFaqs.length > 0 ? initialFaqs : FALLBACK_FAQS
  );
  const [openId, setOpenId] = useState<string | null>(
    (initialFaqs && initialFaqs[0]?.id) || FALLBACK_FAQS[0]?.id || null
  );

  useEffect(() => {
    if (initialFaqs && initialFaqs.length > 0) return;
    fetch("/api/faqs?home=1")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.faqs) && data.faqs.length > 0) {
          setFaqs(data.faqs);
          setOpenId((prev) => prev || data.faqs[0].id);
        }
      })
      .catch(() => {});
  }, [initialFaqs]);

  const toggleFaq = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section id="faq" className="py-20 bg-[#080808] border-b border-[#1A1A1A]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <Reveal>
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-mono font-bold tracking-widest uppercase">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>KNOWLEDGE BASE & FAQ</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-tight text-white">
              FREQUENTLY ASKED QUESTIONS
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400 font-mono max-w-xl mx-auto">
              Everything you need to know about our garments, custom prints, shipping windows, and made-to-order protocols.
            </p>
          </div>
        </Reveal>

        <Reveal delay={100}>
          <div className="space-y-3">
            {faqs.map((faq) => {
              const isOpen = openId === faq.id;
              return (
                <div
                  key={faq.id}
                  className={`border rounded-2xl transition-all duration-200 overflow-hidden ${
                    isOpen
                      ? "bg-[#111111] border-amber-500/50 shadow-lg"
                      : "bg-[#0C0C0C] border-[#222] hover:border-[#333]"
                  }`}
                >
                  <button
                    onClick={() => toggleFaq(faq.id)}
                    aria-expanded={isOpen}
                    className="w-full p-5 sm:p-6 flex items-center justify-between text-left gap-4"
                  >
                    <span className="text-sm sm:text-base font-bold uppercase tracking-tight text-white">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-neutral-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-amber-400" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-0 text-xs sm:text-sm text-neutral-300 leading-relaxed font-sans border-t border-[#1E1E1E] mt-1 pt-4 animate-fade-in">
                      <p>{faq.answer}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Reveal>

        <Reveal delay={200}>
          <div className="text-center pt-4">
            <Link
              href="/faq"
              className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-widest text-amber-400 hover:text-amber-300 transition-colors"
            >
              <span>View Full Knowledge Base &amp; Policies</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
