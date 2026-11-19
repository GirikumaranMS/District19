"use client";

import React, { useState } from "react";
import { Mail, Phone, MapPin, Check, Send, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import siteConfig, { getWhatsAppUrl } from "@/config/site";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({ name: "", email: "", subject: "", message: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name && formData.email && formData.message) {
      setSubmitted(true);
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
          <h3 className="text-base font-black uppercase text-white">Send Us A Message</h3>

          {submitted ? (
            <div className="p-6 bg-emerald-950/60 border border-emerald-800 text-emerald-400 text-xs font-mono space-y-2">
              <div className="flex items-center gap-2 font-bold uppercase">
                <Check className="w-5 h-5" /> Message Received
              </div>
              <p className="text-neutral-300 font-sans">
                Thank you for reaching out, {formData.name}. A District Care specialist will respond within 24 hours.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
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
                <MessageCircle className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                <div>
                  <span className="text-neutral-500 block">WhatsApp Care:</span>
                  <a
                    href={getWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-400 hover:underline font-bold"
                  >
                    {siteConfig.contact.phoneFormatted}
                  </a>
                  <p className="text-[10px] text-neutral-500 mt-0.5">{siteConfig.contact.businessHours}</p>
                </div>
              </div>

              {hasAddress && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <span className="text-neutral-500 block">Fulfillment Center:</span>
                    <span className="text-white">District19 Apparel Labs</span>
                    <p className="text-neutral-400">
                      {[siteConfig.contact.addressLine1, siteConfig.contact.city, siteConfig.contact.state]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="p-6 bg-[#141414] border border-[#222] space-y-2">
            <h5 className="text-xs font-bold uppercase text-white">Custom Studio & Corporate Orders</h5>
            <p className="text-xs text-neutral-400">
              Need assistance placing your artwork or planning a bulk run for your team or event? Chat directly with our printing specialists on WhatsApp.
            </p>
            <div className="pt-2">
              <a
                href={getWhatsAppUrl("Hi District19 team! I'm looking for assistance with custom printing / bulk t-shirts.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-xs font-bold text-black bg-emerald-400 hover:bg-emerald-300 px-3.5 py-2 uppercase tracking-wider transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
