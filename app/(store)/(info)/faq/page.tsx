"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

interface FaqRow {
  id: string;
  question: string;
  answer: string;
  category?: string;
}

export default function FAQPage() {
  const [faqs, setFaqs] = useState<FaqRow[]>([]);
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/faqs")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.faqs)) {
          setFaqs(data.faqs);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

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

      {loading ? (
        <div className="p-8 border border-[#222] bg-[#0E0E0E] text-xs font-mono text-neutral-400">
          Loading frequently asked questions...
        </div>
      ) : faqs.length === 0 ? (
        <div className="p-8 border border-[#222] bg-[#0E0E0E] text-xs font-mono text-neutral-400">
          No FAQs published yet.
        </div>
      ) : (
        <div className="divide-y divide-[#222] border border-[#222] bg-[#0E0E0E]">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={faq.id || idx} className="p-6">
                <button
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between text-left gap-4 text-sm sm:text-base font-bold uppercase tracking-tight text-white hover:text-neutral-300 transition-colors"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-neutral-400 transition-transform duration-200 flex-shrink-0 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="pt-4 text-xs sm:text-sm text-neutral-300 leading-relaxed font-sans animate-fade-in">
                    <p>{faq.answer}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
