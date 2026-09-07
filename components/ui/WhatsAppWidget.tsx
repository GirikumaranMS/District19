"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { MessageCircle, X, Send, ShieldCheck, ArrowUpRight, CheckCheck, Smartphone } from "lucide-react";

interface WhatsAppWidgetProps {
  phoneNumber?: string;
  defaultMessage?: string;
}

export function WhatsAppWidget({
  phoneNumber = "919944415849",
  defaultMessage = "Hi District19 Team, I have an inquiry about custom orders & sizing.",
}: WhatsAppWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [customMsg, setCustomMsg] = useState("");
  const [livePhone, setLivePhone] = useState(phoneNumber);
  const [liveGreeting, setLiveGreeting] = useState(defaultMessage);
  const [isEnabled, setIsEnabled] = useState(true);

  // Load live configured WhatsApp settings from database
  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) {
          if (data.settings.enableWhatsAppWidget === false) {
            setIsEnabled(false);
          }
          if (data.settings.whatsappNumber) {
            setLivePhone(data.settings.whatsappNumber);
          }
          if (data.settings.whatsappGreeting) {
            setLiveGreeting(data.settings.whatsappGreeting);
          }
        }
      })
      .catch(() => {});
  }, []);

  if (!isEnabled) return null;

  const cleanPhone = livePhone.replace(/[^0-9]/g, "") || "919944415849";

  const quickPrompts = [
    {
      title: "🎨 Custom Bulk / Company Order",
      text: "Hi District19 Team, I want to discuss a custom printed Men's 240-250 GSM French Terry T-shirt order for my brand/company (No MOQ).",
    },
    {
      title: "📦 Order Status & Live Tracking",
      text: "Hi District19 Support, I would like to check the PAN India express shipping status of my order.",
    },
    {
      title: "👕 240-250 GSM Sizing Assistance",
      text: "Hi District19 Team, I need help selecting the perfect oversized boxy fit size.",
    },
    {
      title: "💬 Chat with Streetwear Stylist",
      text: liveGreeting,
    },
  ];

  const handleLaunchWhatsApp = (messageText: string) => {
    const text = encodeURIComponent(messageText.trim() || liveGreeting);
    const appUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${text}`;
    window.open(appUrl, "_blank", "noopener,noreferrer");
    setIsOpen(false);
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 font-mono">
      {/* Expanded Chat Popup Window */}
      {isOpen && (
        <div className="mb-3 w-[320px] sm:w-[360px] bg-[#0E0E0E] border border-[#282828] shadow-2xl overflow-hidden animate-fade-in text-white rounded-md">
          {/* Header */}
          <div className="bg-[#121212] p-4 border-b border-[#242424] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10 rounded-full overflow-hidden border border-neutral-700 bg-neutral-900 flex-shrink-0 flex items-center justify-center">
                <Image
                  src="/images/logo.png"
                  alt="District19 Logo"
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs uppercase text-white tracking-wider">
                    DISTRICT19
                  </span>
                  <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#25D366] text-black text-[9px] font-black" title="Verified Business">
                    ✓
                  </span>
                </div>
                <span className="text-[10px] text-neutral-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Replies in ~2 mins • Online
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 text-neutral-400 hover:text-white transition-colors"
              aria-label="Close WhatsApp Chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body Content */}
          <div className="p-4 space-y-3 bg-[#0A0A0A]">
            <button
              type="button"
              onClick={() => handleLaunchWhatsApp(liveGreeting)}
              className="w-full py-2.5 px-3 bg-[#25D366] hover:bg-[#20ba5a] text-black font-black uppercase text-xs tracking-wider flex items-center justify-center gap-2 rounded transition-all shadow-md active:scale-95"
            >
              <Smartphone className="w-4 h-4" />
              <span>OPEN IN WHATSAPP APP</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>

            <div className="p-3 bg-[#141414] border border-[#222] text-xs text-neutral-300 space-y-1 rounded">
              <p className="font-bold text-white uppercase text-[11px] flex items-center gap-1">
                <span>👋 Welcome to District19</span>
              </p>
              <p className="text-[11px] text-neutral-400">
                Official support for order tracking, custom printing (No MOQ), sizing & VIP drops. Tap an option below:
              </p>
            </div>

            {/* Quick Action Prompt Chips */}
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase text-neutral-500 font-bold block">
                Quick Inquiries (Opens WhatsApp App):
              </span>
              {quickPrompts.map((qp, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleLaunchWhatsApp(qp.text)}
                  className="w-full text-left p-2.5 bg-[#121212] hover:bg-[#1C1C1C] border border-[#222] hover:border-[#25D366]/60 text-neutral-300 hover:text-white text-xs transition-colors flex items-center justify-between group rounded"
                >
                  <span className="text-[11px] font-bold">{qp.title}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-neutral-500 group-hover:text-[#25D366] transition-colors" />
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
                  className="flex-1 bg-[#141414] border border-[#282828] px-3 py-2 text-xs uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-[#25D366] rounded-l"
                />
                <button
                  type="button"
                  onClick={() => handleLaunchWhatsApp(customMsg)}
                  className="bg-[#25D366] hover:bg-[#20ba5a] text-black px-3.5 py-2 font-bold transition-colors flex items-center justify-center rounded-r"
                  title="Send via WhatsApp"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Footer badge */}
          <div className="bg-[#121212] p-2.5 border-t border-[#222] text-center text-[10px] text-neutral-400 flex items-center justify-center gap-1.5">
            <CheckCheck className="w-3.5 h-3.5 text-[#25D366]" />
            <span>Official WhatsApp Business Verified</span>
          </div>
        </div>
      )}

      {/* Floating Action Trigger Button: WhatsApp Logo by default, expands 'Chat on WhatsApp' on hover */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative group flex items-center bg-[#25D366] hover:bg-[#20ba5a] text-black shadow-2xl transition-all duration-300 transform hover:scale-105 active:scale-95 rounded-full p-3.5 overflow-hidden"
        aria-label="Direct WhatsApp Inquiry"
      >
        <svg
          className="w-6 h-6 fill-current flex-shrink-0"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
        </svg>

        <span className="max-w-0 overflow-hidden whitespace-nowrap group-hover:max-w-xs transition-all duration-300 ease-out font-black text-xs uppercase tracking-wider pl-0 group-hover:pl-2.5">
          Chat on WhatsApp
        </span>
      </button>
    </div>
  );
}
