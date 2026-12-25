"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, HelpCircle, ArrowRight } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Reveal } from "@/components/ui/Reveal";

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQS: FaqItem[] = [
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
    answer:
      `${siteConfig.shipping.dispatchLabel} pan-India via ${siteConfig.shipping.defaultCarrier}. Free shipping applies on orders over ₹${siteConfig.shipping.freeShippingThreshold}. Live AWB tracking is provided once shipped.`,
  },
  {
    id: "returns-cancellation",
    question: "What is your policy regarding returns, cancellations, and defects?",
    answer:
      `${siteConfig.policies.noReturnsNotice} ${siteConfig.policies.cancellationAndDefectsNotice}`,
  },
  {
    id: "artwork-upload-specs",
    question: "What file formats can I upload for custom artwork?",
    answer:
      "We accept high-resolution PNG, JPEG, and WebP files up to 10MB. For best printing fidelity, we recommend uploading PNG artwork at 300 DPI with a transparent background.",
  },
];

export function SeoFaqBlock() {
  const [openId, setOpenId] = useState<string | null>("garment-spec");

  const toggleFaq = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section id="faq" className="py-20 bg-[#080808] border-b border-[#1A1A1A]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Header */}
        <Reveal>
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-mono font-bold tracking-widest uppercase">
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

        {/* Accordion */}
        <Reveal delay={100}>
          <div className="space-y-3">
            {FAQS.map((faq) => {
              const isOpen = openId === faq.id;
              return (
                <div
                  key={faq.id}
                  className={`border rounded-sm transition-all duration-200 overflow-hidden ${
                    isOpen
                      ? "bg-[#111111] border-amber-500/50 shadow-lg"
                      : "bg-[#0C0C0C] border-[#222] hover:border-[#333]"
                  }`}
                >
                  <button
                    onClick={() => toggleFaq(faq.id)}
                    aria-expanded={isOpen}
                    className="w-full p-5 sm:p-6 text-left flex items-center justify-between gap-4 focus:outline-none"
                  >
                    <span className="text-sm sm:text-base font-bold text-white uppercase font-mono tracking-tight">
                      {faq.question}
                    </span>
                    <div
                      className={`p-1.5 rounded bg-[#181818] border border-[#2a2a2a] text-neutral-400 transition-transform duration-200 flex-shrink-0 ${
                        isOpen ? "rotate-180 text-amber-400 border-amber-500/40" : ""
                      }`}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-6 pt-1 text-xs sm:text-sm text-neutral-300 font-sans leading-relaxed border-t border-[#1C1C1C] animate-fade-in">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Reveal>

        {/* Bottom Callout */}
        <Reveal>
          <div className="p-6 bg-[#0E0E0E] border border-[#222] rounded-sm flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <div className="space-y-1">
              <div className="text-xs font-bold text-white uppercase font-mono">
                Have a question not listed here?
              </div>
              <div className="text-[11px] font-mono text-neutral-400">
                Our direct support desk is available {siteConfig.contact.businessHours}.
              </div>
            </div>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#181818] hover:bg-amber-500 hover:text-black border border-[#333] hover:border-amber-400 text-white text-xs font-mono font-bold uppercase rounded-sm transition-colors"
            >
              <span>CONTACT SUPPORT</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
