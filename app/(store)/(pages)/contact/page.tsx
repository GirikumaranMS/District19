"use client";

import React, { useState } from "react";
import { Mail, Phone, MapPin, Check, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({ name: "", email: "", subject: "", message: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name && formData.email && formData.message) {
      setSubmitted(true);
    }
  };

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
          Have questions about sizing, delivery or wholesale? Our team is at your service.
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
                  label="Your Name"
                  placeholder="e.g. Rohan V."
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
                <Input
                  label="Email Address"
                  type="email"
                  placeholder="rohan@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                />
              </div>

              <Input
                label="Subject / Order ID"
                placeholder="e.g. Order #D19-982411 or Sizing question"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                  Your Message
                </label>
                <textarea
                  rows={5}
                  required
                  placeholder="Describe your inquiry..."
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className="w-full bg-[#141414] border border-[#2a2a2a] p-3 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-white transition-colors"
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
            <div className="space-y-3 text-xs font-mono text-neutral-300">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-amber-400 mt-0.5" />
                <div>
                  <span className="text-neutral-500 block">Customer Care:</span>
                  <a href="mailto:support@district19.in" className="text-white hover:underline">
                    support@district19.in
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-amber-400 mt-0.5" />
                <div>
                  <span className="text-neutral-500 block">Phone Support:</span>
                  <span className="text-white">+91 (80) 4192-0019</span>
                  <p className="text-[10px] text-neutral-500">Mon–Sat, 10:00 AM – 7:00 PM IST</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-amber-400 mt-0.5" />
                <div>
                  <span className="text-neutral-500 block">HQ & Warehouse:</span>
                  <span className="text-white">District19 Apparel Labs</span>
                  <p className="text-neutral-400">19 District Avenue, Cyber City, Bengaluru, KA 560100</p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-6 bg-[#141414] border border-[#222] space-y-2">
            <h5 className="text-xs font-bold uppercase text-white">Press & Collaborations</h5>
            <p className="text-xs text-neutral-400">
              For lookbooks, stylists, retail inquiries and creator partnerships, email{" "}
              <strong className="text-white">press@district19.in</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
