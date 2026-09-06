"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

export default function FAQPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: "What makes District19 Men's T-shirts 240–250 GSM French Terry so special?",
      a: "Our signature oversized tees are crafted from 100% loopback French Terry combed cotton at an ultra-dense 240–250 GSM (grams per square meter). Unlike standard flimsy 140–160 GSM tees, this heavyweight luxury knit delivers structured architectural drape, zero cling, extreme durability, and stays fresh through countless washes.",
    },
    {
      q: "Are all District19 designs strictly for Men?",
      a: "Yes. District19 is an exclusive Men's Oversized Streetwear label. Our proportions, dropped-shoulder measurements, sleeve lengths, and neck ribs are engineered precisely for men's streetwear aesthetics.",
    },
    {
      q: "How does the Custom T-Shirt Studio work and is there an MOQ?",
      a: "Our Custom Studio operates with absolutely NO MOQ (No Minimum Order Quantity). You can customize a single 1-piece 240–250 GSM French Terry tee with your custom artwork, company logo, text, or graphic presets. Bulk tier discounts automatically apply up to 40% for 50+ pieces.",
    },
    {
      q: "What is DTF (Direct-to-Film) printing and why is it superior?",
      a: "DTF (Direct-to-Film) is a cutting-edge digital printing technology that transfers ultra-high-definition, full-color designs with photographic detail and vibrant tones directly into the cotton fibers. It creates a soft, stretchable, breathable finish that will not crack, peel, or fade even after 50+ wash cycles.",
    },
    {
      q: "How should I choose my size for an oversized fit?",
      a: "All District19 tees feature an intentional dropped-shoulder boxy cut. Order your true standard t-shirt size to achieve the relaxed streetwear drape shown on our models. If you prefer a closer regular fit, order one size down.",
    },
    {
      q: "Do you deliver PAN India and how fast is shipping?",
      a: "We provide PAN India Shipping across all 19,000+ Indian PIN codes using premium express couriers (Bluedart Express, Delhivery). Orders are dispatched within 24–48 hours. Metro cities arrive in 2–3 days; other regions in 3–5 days.",
    },
    {
      q: "Is shipping free?",
      a: "Yes! Free Express Delivery is automatically applied at checkout for all orders over ₹999. For orders below ₹999, a nominal ₹99 shipping fee applies.",
    },
    {
      q: "Can I order or chat directly on WhatsApp?",
      a: "Absolutely! Click our floating WhatsApp widget or the 'INQUIRE / ORDER ON WHATSAPP' button on any product or custom design to instantly chat with our styling and production team.",
    },
    {
      q: "What is the return & exchange policy?",
      a: "We offer a 7-day hassle-free return and exchange policy for ready-to-wear streetwear items with original tags. (Customized pieces printed to order are covered for manufacturing or print defects).",
    },
    {
      q: "How do I care for 240–250 GSM French Terry & DTF prints?",
      a: "Machine wash cold inside out with like colors using mild liquid detergent. Line dry in the shade. Do not iron directly on DTF graphics or puff prints — iron on reverse on low heat.",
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
