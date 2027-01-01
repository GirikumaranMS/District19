"use client";

import React, { useEffect, useState } from "react";
import { Mail, MapPin, Check, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import siteConfig, { getWhatsAppLink } from "@/config/site";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { InstagramGlyph } from "@/components/ui/BrandSocialGlyphs";
import { InstagramDmLink } from "@/components/ui/InstagramDmProvider";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [ticketNumber, setTicketNumber] = useState<string | null>(null);
  const [ticketLookup, setTicketLookup] = useState<{
    ticketNumber: string;
    subject: string;
    question: string;
    status: string;
    replyText: string | null;
    repliedAt: string | null;
    createdAt: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [formData, setFormData] = useState({ name: "", email: "", subject: "", message: "" });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const ticket = sp.get("ticket")?.trim();
    if (!ticket) return;
    fetch(`/api/contact/ticket?ticket=${encodeURIComponent(ticket)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.ticket) {
          setTicketLookup(data.ticket);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) return;
    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "web" },
        body: JSON.stringify({
          fullName: formData.name,
          email: formData.email,
          subject: formData.subject || "General Support Inquiry",
          message: formData.message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || "Could not send message. Please try again.");
        return;
      }
      setTicketNumber(data.ticketNumber || null);
      setSubmitted(true);
    } catch {
      setErrorMsg("Network error submitting your message.");
    } finally {
      setSubmitting(false);
    }
  };

  const hasAddress = Boolean(siteConfig.contact.addressLine1);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          District Support
        </span>
        <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white mt-1">
          CONTACT DISTRICT19
        </h1>
        <p className="text-xs sm:text-sm text-neutral-400 mt-1">
          Have questions about custom orders, sizing, delivery, or bulk drops? Our team is at your service.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Contact Form (7 cols) */}
        <div className="lg:col-span-7 bg-[#0E0E0E] border border-[#222] p-8 space-y-6">
          {ticketLookup && (
            <div className="p-5 bg-[#141414] border border-[#2A2A2A] rounded-lg space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Ticket #{ticketLookup.ticketNumber}
                </span>
                <span className="text-[11px] px-2.5 py-0.5 rounded bg-[#1F1F1F] text-neutral-300 border border-[#2E2E2E]">
                  {ticketLookup.status}
                </span>
              </div>
              <h4 className="text-sm font-bold text-white">{ticketLookup.subject}</h4>
              <div className="p-3 bg-[#1A1A1A] rounded border border-[#262626] text-xs text-neutral-300">
                <span className="text-neutral-400 block mb-1">You asked:</span>
                {ticketLookup.question}
              </div>
              {ticketLookup.replyText ? (
                <div className="p-3 bg-[#18160F] rounded border border-amber-500/30 text-xs text-neutral-100 whitespace-pre-line">
                  <span className="text-amber-400 font-semibold block mb-1">District19 reply:</span>
                  {ticketLookup.replyText}
                </div>
              ) : (
                <p className="text-xs text-neutral-400">
                  Waiting for team reply. We will email you as soon as an update is posted.
                </p>
              )}
            </div>
          )}

          <h3 className="text-base font-black uppercase text-white">Send Us A Message</h3>

          {submitted ? (
            <div className="p-6 bg-emerald-950/60 border border-emerald-800 text-emerald-400 text-xs font-mono space-y-2">
              <div className="flex items-center gap-2 font-bold uppercase">
                <Check className="w-5 h-5" /> Message Received{ticketNumber ? ` · #${ticketNumber}` : ""}
              </div>
              <p className="text-neutral-300 font-sans">
                Thank you for reaching out, {formData.name}. Your query is logged
                {ticketNumber ? ` under ticket #${ticketNumber}` : ""} and a confirmation email is on the way.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
                  {errorMsg}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="YOUR NAME"
                  placeholder="e.g. Rahul Sharma"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
                <Input
                  label="EMAIL ADDRESS"
                  type="email"
                  placeholder="name@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                />
              </div>

              <Input
                label="SUBJECT"
                placeholder="Custom artwork inquiry, bulk order, or order update"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                required
              />

              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-neutral-300 tracking-wider">
                  MESSAGE
                </label>
                <textarea
                  rows={5}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Provide details about your custom printing requirements or query..."
                  className="w-full bg-[#111] border border-[#262626] text-white text-xs font-mono p-3 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-colors"
                  required
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={submitting}
                className="w-full flex items-center justify-center gap-2 text-xs tracking-widest"
              >
                <span>SEND MESSAGE</span>
                <Send className="w-4 h-4" />
              </Button>
            </form>
          )}
        </div>

        {/* Contact Info (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
              Direct Contact
            </h4>
            <div className="space-y-3.5 text-xs font-mono text-neutral-300">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                <div>
                  <span className="text-neutral-500 block">Customer Care & Orders:</span>
                  <a href={`mailto:${siteConfig.contact.email}`} className="text-white hover:underline">
                    {siteConfig.contact.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <a
                  href={getWhatsAppLink()}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Chat with District19 on WhatsApp, opens in a new tab"
                  className="text-emerald-400 hover:text-emerald-300 mt-0.5 flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                >
                  <WhatsAppIcon variant="outline" size={16} />
                </a>
                <div>
                  <span className="text-neutral-500 block">Phone &amp; WhatsApp Care:</span>
                  <a
                    href={`tel:${siteConfig.contact.phone.replace(/\s+/g, "")}`}
                    aria-label={`Call District19 at ${siteConfig.contact.phoneFormatted}`}
                    className="min-h-[44px] inline-flex items-center text-emerald-400 hover:underline font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                  >
                    {siteConfig.contact.phoneFormatted}
                  </a>
                  <p className="text-[10px] text-neutral-500 mt-0.5">{siteConfig.contact.businessHours}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <InstagramDmLink
                  aria-label="DM District19 on Instagram, opens in a new tab"
                  className="text-pink-400 hover:text-pink-300 mt-0.5 flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                >
                  <InstagramGlyph className="w-4 h-4" />
                </InstagramDmLink>
                <div>
                  <span className="text-neutral-500 block">Instagram Direct:</span>
                  <InstagramDmLink
                    aria-label="DM District19 on Instagram, opens in a new tab"
                    className="min-h-[44px] inline-flex items-center text-white hover:text-amber-400 hover:underline font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                  >
                    DM {siteConfig.social.instagramHandle}
                  </InstagramDmLink>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                <div>
                  <span className="text-neutral-500 block">Business &amp; Studio Address:</span>
                  <span className="text-white">
                    {siteConfig.legalName || "[LEGAL BUSINESS NAME]"}
                  </span>
                  <p className="text-neutral-400">
                    {hasAddress
                      ? [siteConfig.contact.addressLine1, siteConfig.contact.city, siteConfig.contact.state]
                          .filter(Boolean)
                          .join(", ")
                      : "[REGISTERED OFFICE / STUDIO ADDRESS, CITY, STATE, PIN]"}
                  </p>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    GSTIN: {siteConfig.contact.gstin || "[GSTIN IF APPLICABLE]"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-6 bg-[#141414] border border-[#222] space-y-2">
            <h5 className="text-xs font-bold uppercase text-white">Custom Studio & Corporate Orders</h5>
            <p className="text-xs text-neutral-400">
              Need assistance placing your artwork or planning a bulk run for your team or event? Chat directly with our printing specialists on WhatsApp.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <a
                href={getWhatsAppLink()}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chat with District19 on WhatsApp, opens in a new tab"
                className="min-h-[44px] inline-flex items-center gap-2 text-xs font-bold text-black bg-emerald-400 hover:bg-emerald-300 px-3.5 py-2 uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <WhatsAppIcon variant="solid" size={16} />
                <span>Chat on WhatsApp</span>
              </a>
              <InstagramDmLink
                aria-label="DM District19 on Instagram, opens in a new tab"
                className="min-h-[44px] inline-flex items-center gap-2 text-xs font-bold text-white bg-[#1a1a1a] hover:bg-[#242424] border border-white/20 hover:border-amber-400 px-3.5 py-2 uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <InstagramGlyph className="w-4 h-4" />
                <span>DM on Instagram</span>
              </InstagramDmLink>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
