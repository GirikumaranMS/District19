"use client";

import React, { useState } from "react";
import Image from "next/image";
import { MessageCircle, X, Send, Sparkles, ShieldCheck, ArrowUpRight } from "lucide-react";

interface WhatsAppWidgetProps {
  phoneNumber?: string;
  defaultMessage?: string;
}

export function WhatsAppWidget({
  phoneNumber = "919876543210",
  defaultMessage = "Hi District19 Team, I have an inquiry about your streetwear collection.",
}: WhatsAppWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [customMsg, setCustomMsg] = useState("");

  const quickPrompts = [
    {
      title: "🎨 Custom Bulk / Company Order",
      text: "Hi District19 Team, I want to discuss a custom printed T-shirt order for my company/team.",
    },
    {
      title: "📦 Order Status Tracking",
      text: "Hi District19 Support, I would like to check the shipping status of my recent order.",
    },
    {
      title: "👕 Sizing & Fit Assistance",
      text: "Hi District19 Team, I need help selecting the perfect size for an oversized heavyweight tee.",
    },
    {
      title: "💬 Chat with Brand Stylist",
      text: "Hi District19, I'd like some styling recommendations on the new drop.",
    },
  ];

  const handleLaunchWhatsApp = (messageText: string) => {
    const text = encodeURIComponent(messageText.trim() || defaultMessage);
    const url = `https://wa.me/${phoneNumber.replace(/[^0-9]/g, "")}?text=${text}`;
    window.open(url, "_blank");
    setIsOpen(false);
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 font-mono">
      {/* Expanded Chat Popup Window */}
      {isOpen && (
        <div className="mb-3 w-[320px] sm:w-[360px] bg-[#0E0E0E] border border-[#282828] shadow-2xl overflow-hidden animate-fade-in text-white rounded-sm">
          {/* Header */}
          <div className="bg-[#161616] p-4 border-b border-[#282828] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10 rounded-full overflow-hidden border border-neutral-700 bg-black flex-shrink-0">
                <Image
                  src="/images/logo.png"
                  alt="District19 Logo"
                  fill
                  className="object-cover"
                  sizes="40px"
                />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs uppercase text-white tracking-wider">
                    DISTRICT19 LIVE
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <span className="text-[10px] text-neutral-400 block">
                  Streetwear Stylist • Online
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 text-neutral-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body Content */}
          <div className="p-4 space-y-3 bg-[#0A0A0A]">
            <div className="p-3 bg-[#141414] border border-[#222] text-xs text-neutral-300 space-y-1">
              <p className="font-bold text-white uppercase text-[11px]">
                👋 Welcome to District19!
              </p>
              <p className="text-[11px] text-neutral-400">
                Need help with sizing, custom logo printing, or tracking your order? Tap a quick option or type below:
              </p>
            </div>

            {/* Quick Action Prompt Chips */}
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase text-neutral-500 font-bold block">
                Quick Inquiries:
              </span>
              {quickPrompts.map((qp, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleLaunchWhatsApp(qp.text)}
                  className="w-full text-left p-2 bg-[#121212] hover:bg-[#1C1C1C] border border-[#222] hover:border-neutral-500 text-neutral-300 hover:text-white text-xs transition-colors flex items-center justify-between group"
                >
                  <span className="text-[11px] font-bold">{qp.title}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-neutral-500 group-hover:text-white transition-colors" />
                </button>
              ))}
            </div>

            {/* Custom Input */}
            <div className="pt-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="TYPE YOUR MESSAGE..."
                  value={customMsg}
                  onChange={(e) => setCustomMsg(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handleLaunchWhatsApp(customMsg);
                    }
                  }}
                  className="flex-1 bg-[#141414] border border-[#282828] px-3 py-2 text-xs uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-white"
                />
                <button
                  type="button"
                  onClick={() => handleLaunchWhatsApp(customMsg)}
                  className="bg-[#25D366] hover:bg-[#20ba5a] text-black px-3 py-2 font-bold transition-colors flex items-center justify-center"
                  title="Send via WhatsApp"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Footer badge */}
          <div className="bg-[#121212] p-2 border-t border-[#222] text-center text-[10px] text-neutral-500 flex items-center justify-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Direct WhatsApp Encryption</span>
          </div>
        </div>
      )}

      {/* Floating Action Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative group flex items-center gap-2.5 px-4 py-3 bg-[#25D366] hover:bg-[#20ba5a] text-black font-black uppercase text-xs tracking-wider shadow-2xl transition-all duration-200 transform hover:scale-105 active:scale-95 rounded-full"
        aria-label="Direct WhatsApp Inquiry"
      >
        {/* Pulsing radar ping */}
        <span className="absolute -top-1 -right-1 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-600" />
        </span>

        <MessageCircle className="w-5 h-5 fill-current" />
        <span className="hidden sm:inline font-black">CHAT WITH US</span>
      </button>
    </div>
  );
}

